import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { HQ_ID, TODAY, facilities, staffById } from './data/master.js';
import {
  attendanceOn,
  initialActivities,
  initialDocuments,
  initialParentThreads,
  initialRequests,
  initialStaffPosts,
  initialTrips,
  reservations as baseReservations,
} from './data/records.js';
import { compositionToTrips } from './lib/tripBlocks.js';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

let toastSeq = 0;

/** リロードしてもログイン状態が続くようにセッションだけ保存する */
const SESSION_KEY = 'hagumos.session';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return staffById(s?.staffId) ? s : null;
  } catch {
    return null;
  }
}

function saveSession(s) {
  try {
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* プライベートモードなどで保存できない場合は何もしない */
  }
}

export function AppProvider({ children }) {
  /* ---------- セッション ---------- */
  const [session, setSessionState] = useState(loadSession); // { staffId, role, facilityId }

  const setSession = useCallback((next) => {
    setSessionState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      saveSession(value);
      return value;
    });
  }, []);

  /* ---------- 可変データ ---------- */
  const [trips, setTrips] = useState(initialTrips);
  const [parentThreads, setParentThreads] = useState(initialParentThreads);
  const [staffPosts, setStaffPosts] = useState(initialStaffPosts);
  const [activities, setActivities] = useState(initialActivities);
  const [documents, setDocuments] = useState(initialDocuments);
  const [requests, setRequests] = useState(initialRequests);
  const [attendanceEdits, setAttendanceEdits] = useState({}); // `${childId}|${date}` -> partial
  const [reservationEdits, setReservationEdits] = useState({}); // id -> partial
  const [toasts, setToasts] = useState([]);

  /* ---------- トースト ---------- */
  const toast = useCallback((message, tone = 'ok') => {
    toastSeq += 1;
    const id = toastSeq;
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  /* ---------- セッション操作 ---------- */
  const login = useCallback((staffId) => {
    const s = staffById(staffId);
    if (!s) return;
    setSession({
      staffId,
      role: s.authRole,
      facilityId: s.facilityId === HQ_ID ? facilities[0].id : s.facilityId,
    });
  }, [setSession]);

  const logout = useCallback(() => setSession(null), [setSession]);

  /** デモ用：ロールを切り替える（そのロールの代表ユーザーに切り替わる） */
  const switchRole = useCallback(
    (role) => {
      const map = { hq: 's90', manager: 's01', staff: 's02' };
      const staffId = map[role];
      const s = staffById(staffId);
      setSession((prev) => ({
        staffId,
        role,
        facilityId: s.facilityId === HQ_ID ? prev?.facilityId ?? facilities[0].id : s.facilityId,
      }));
    },
    [setSession],
  );

  const setFacility = useCallback((facilityId) => {
    setSession((prev) => (prev ? { ...prev, facilityId } : prev));
  }, [setSession]);

  /* ---------- 出欠 ---------- */
  const getAttendance = useCallback(
    (facilityId, date) =>
      attendanceOn(facilityId, date).map((a) => ({
        ...a,
        ...(attendanceEdits[`${a.childId}|${date}`] ?? {}),
      })),
    [attendanceEdits],
  );

  const editAttendance = useCallback((childId, date, patch) => {
    setAttendanceEdits((m) => ({
      ...m,
      [`${childId}|${date}`]: { ...(m[`${childId}|${date}`] ?? {}), ...patch },
    }));
  }, []);

  /* ---------- 予約 ---------- */
  const getReservations = useCallback(
    (facilityId, date) =>
      baseReservations
        .filter((r) => r.facilityId === facilityId && r.date === date)
        .map((r) => ({ ...r, ...(reservationEdits[r.id] ?? {}) })),
    [reservationEdits],
  );

  const getReservationsInRange = useCallback(
    (facilityId, from, to) =>
      baseReservations
        .filter((r) => r.facilityId === facilityId && r.date >= from && r.date <= to)
        .map((r) => ({ ...r, ...(reservationEdits[r.id] ?? {}) })),
    [reservationEdits],
  );

  const editReservation = useCallback((id, patch) => {
    setReservationEdits((m) => ({ ...m, [id]: { ...(m[id] ?? {}), ...patch } }));
  }, []);

  /* ---------- 送迎 ---------- */
  /** 迎え便は乗車、送り便は降車の時刻を記録する */
  const recordStop = useCallback(
    (tripId, childId, timeHHMM) => {
      setTrips((ts) =>
        ts.map((t) =>
          t.id !== tripId
            ? t
            : {
                ...t,
                stops: t.stops.map((s) =>
                  s.childId === childId ? { ...s, recordedAt: timeHHMM } : s,
                ),
              },
        ),
      );
    },
    [],
  );

  /** 停留所（1児童ぶん）の内容を更新する。乗降場所・予定時刻など */
  const updateStop = useCallback((tripId, childId, patch) => {
    setTrips((ts) =>
      ts.map((t) =>
        t.id !== tripId
          ? t
          : {
              ...t,
              stops: t.stops.map((s) => (s.childId === childId ? { ...s, ...patch } : s)),
            },
      ),
    );
  }, []);

  /** 便そのものを更新する。運転者・車両・同乗者など、その便の全児童に効く */
  const updateTrip = useCallback((tripId, patch) => {
    setTrips((ts) => ts.map((t) => (t.id === tripId ? { ...t, ...patch } : t)));
  }, []);

  /**
   * Blockly の編成結果を反映する。
   * キャンバスは迎え／送りで分かれているので、編集した区分だけを差し替える。
   */
  const applyTripComposition = useCallback((date, facilityId, direction, composition) => {
    setTrips((ts) => [
      ...ts.filter((t) => !(t.date === date && t.facilityId === facilityId && t.direction === direction)),
      ...compositionToTrips(date, facilityId, composition, ts),
    ]);
  }, []);

  /* ---------- 連絡 ---------- */
  const replyToParent = useCallback((threadId, body, authorName) => {
    setParentThreads((ts) =>
      ts.map((t) =>
        t.id !== threadId
          ? t
          : {
              ...t,
              unread: 0,
              status: '返信済',
              messages: [
                ...t.messages,
                {
                  id: `m${t.messages.length + 1}`,
                  from: 'staff',
                  author: authorName,
                  at: `${TODAY}T13:25`,
                  body,
                },
              ],
            },
      ),
    );
  }, []);

  const markThreadRead = useCallback((threadId) => {
    setParentThreads((ts) => ts.map((t) => (t.id === threadId ? { ...t, unread: 0 } : t)));
  }, []);

  const markPostRead = useCallback((postId, staffId) => {
    setStaffPosts((ps) =>
      ps.map((p) =>
        p.id === postId && !p.readBy.includes(staffId)
          ? { ...p, readBy: [...p.readBy, staffId] }
          : p,
      ),
    );
  }, []);

  const addStaffPost = useCallback((post) => {
    setStaffPosts((ps) => [{ ...post, id: `sp${ps.length + 1}`, readBy: [] }, ...ps]);
  }, []);

  /* ---------- 活動 ---------- */
  const updateActivity = useCallback((id, patch) => {
    setActivities((as) => as.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: `${TODAY}T${'13:25'}` } : a)));
  }, []);

  /* ---------- 書類 ---------- */
  const updateDocument = useCallback((id, patch) => {
    setDocuments((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  /* ---------- 申請 ---------- */
  const decideRequest = useCallback((id, decision, comment, actorName) => {
    setRequests((rs) =>
      rs.map((r) => {
        if (r.id !== id) return r;
        const flow = [...r.flow];
        const idx = flow.findIndex((f) => f.state === 'now');
        if (idx < 0) return r;
        flow[idx] = {
          ...flow[idx],
          name: flow[idx].name || actorName,
          state: decision === 'approve' ? 'done' : 'rejected',
          at: `${TODAY}T13:25`,
          comment,
        };
        let status = r.status;
        if (decision === 'approve') {
          if (idx + 1 < flow.length) {
            flow[idx + 1] = { ...flow[idx + 1], state: 'now' };
            status = '申請中';
          } else {
            status = '承認済';
          }
        } else {
          status = '差戻し';
        }
        return { ...r, flow, status };
      }),
    );
  }, []);

  const submitRequest = useCallback((req) => {
    setRequests((rs) => [{ ...req, id: `q${String(rs.length + 1).padStart(2, '0')}` }, ...rs]);
  }, []);

  /* ---------- 派生値 ---------- */
  const me = session ? staffById(session.staffId) : null;
  const facility = session ? facilities.find((f) => f.id === session.facilityId) : null;
  const isHQ = session?.role === 'hq';
  const canApprove = session?.role === 'hq' || session?.role === 'manager';

  const value = useMemo(
    () => ({
      session, me, facility, isHQ, canApprove,
      login, logout, switchRole, setFacility,
      trips, recordStop, updateStop, updateTrip, applyTripComposition,
      getAttendance, editAttendance,
      getReservations, getReservationsInRange, editReservation,
      parentThreads, replyToParent, markThreadRead,
      staffPosts, markPostRead, addStaffPost,
      activities, updateActivity,
      documents, updateDocument,
      requests, decideRequest, submitRequest,
      toast, toasts,
    }),
    [
      session, me, facility, isHQ, canApprove,
      login, logout, switchRole, setFacility,
      trips, recordStop, updateStop, updateTrip, applyTripComposition,
      getAttendance, editAttendance,
      getReservations, getReservationsInRange, editReservation,
      parentThreads, replyToParent, markThreadRead,
      staffPosts, markPostRead, addStaffPost,
      activities, updateActivity,
      documents, updateDocument,
      requests, decideRequest, submitRequest,
      toast, toasts,
    ],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
