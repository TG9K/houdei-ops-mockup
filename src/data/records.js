/* ============================================================
   業務レコード（モックアップ用ダミー）
   一部は TODAY を基準に決定論的に自動生成しています
   ============================================================ */
import {
  TODAY, facilities, children, staff,
  childById, childrenOfFacility, guardianById, staffById, staffOfFacility, vehicleById,
} from './master.js';
import { addDays, addMonths, dow, monthDates, seeded, startOfMonth, toMin } from '../lib/date.js';

/** 画面上の「現在時刻」。TODAY は夏季休業中の木曜なので朝から開所している想定 */
export const NOW = '13:20';

/* ---------- 学校休業日（夏季休業） ---------- */
const SUMMER_BREAK_UNTIL = '2026-08-31';
export function isSchoolHoliday(date) {
  return date <= SUMMER_BREAK_UNTIL;
}
export function openHoursOf(facility, date) {
  return isSchoolHoliday(date) ? facility.openHoliday : facility.openWeekday;
}

/** 事業所の開所日か（日曜・祝日は休所とする簡易判定） */
const CLOSED_DAYS = ['2026-08-11', '2026-09-21', '2026-09-22', '2026-08-16'];
export function isOpenDay(date) {
  return dow(date) !== 0 && !CLOSED_DAYS.includes(date);
}

/* ---------- 文字列シード ---------- */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const rnd = (key) => seeded(hash(key))();

/* ============================================================
   予約（利用予約）
   契約曜日をベースに、追加申請・キャンセル待ち・取消を混ぜる
   ============================================================ */
export const RESERVATION_STATUS = {
  確定: { label: '確定', tone: 'ok' },
  申請中: { label: '申請中', tone: 'warn' },
  キャンセル待ち: { label: 'キャンセル待ち', tone: 'info' },
  取消: { label: '取消', tone: 'muted' },
};

function buildReservations() {
  const out = [];
  const months = [addMonths(TODAY, -1), TODAY, addMonths(TODAY, 1)].map(startOfMonth);
  let seq = 0;

  months.forEach((m) => {
    monthDates(m).forEach((date) => {
      if (!isOpenDay(date)) return;
      const w = dow(date);
      children.forEach((c) => {
        const contracted = c.weekdays.includes(w);
        const r = rnd(`res-${c.id}-${date}`);
        let status = null;

        if (contracted) {
          status = '確定';
          if (date > TODAY && r < 0.06) status = '取消';
        } else if (isSchoolHoliday(date) && w !== 0 && r < 0.18) {
          // 学校休業日は契約曜日以外の追加利用が発生しやすい
          status = date > TODAY ? '申請中' : '確定';
        } else if (date > TODAY && r > 0.975) {
          status = 'キャンセル待ち';
        }
        if (!status) return;

        seq += 1;
        out.push({
          id: `r${String(seq).padStart(4, '0')}`,
          childId: c.id,
          facilityId: c.facilityId,
          date,
          status,
          extra: !contracted,
          transportGo: c.transport.go,
          transportBack: c.transport.back,
          requestedBy: rnd(`by-${c.id}-${date}`) < 0.7 ? '保護者' : '事業所',
          requestedAt: `${addDays(date, -7)}T19:${String(10 + Math.floor(rnd(`t-${c.id}-${date}`) * 45)).padStart(2, '0')}`,
          note: !contracted ? '夏季休業中の追加利用希望' : '',
        });
      });
    });
  });
  return out;
}

export const reservations = buildReservations();

export const reservationsOn = (facilityId, date) =>
  reservations.filter((r) => r.facilityId === facilityId && r.date === date);

export const confirmedOn = (facilityId, date) =>
  reservationsOn(facilityId, date).filter((r) => r.status === '確定');

/* ============================================================
   出欠
   ============================================================ */
export const ATTEND_STATUS = {
  利用: { label: '利用', tone: 'ok' },
  欠席時対応: { label: '欠席（加算）', tone: 'warn' },
  欠席: { label: '欠席', tone: 'muted' },
  未入力: { label: '未入力', tone: 'muted' },
};

/** その日その事業所の出欠行を返す（予約から導出） */
export function attendanceOn(facilityId, date) {
  const fac = facilities.find((f) => f.id === facilityId);
  const hours = openHoursOf(fac, date);
  return confirmedOn(facilityId, date).map((r) => {
    const c = childById(r.childId);
    const key = `att-${r.childId}-${date}`;
    const p = rnd(key);
    const future = date > TODAY;

    let status = '利用';
    if (!future) {
      if (p < 0.055) status = '欠席時対応';
      else if (p < 0.075) status = '欠席';
    } else {
      status = '未入力';
    }

    const arriveShift = Math.floor(rnd(`ar-${key}`) * 4) * 5;
    const leaveShift = Math.floor(rnd(`lv-${key}`) * 4) * 5;
    const isToday = date === TODAY;
    const attended = status === '利用';

    const arriveAt = attended ? shiftTime(hours.start, arriveShift) : '';
    const leaveAt = attended && !isToday ? shiftTime(hours.end, -leaveShift) : '';

    const absenceReason =
      status === '欠席時対応'
        ? ['発熱のため欠席（前日夕方に連絡）', '通院のため欠席', '家庭の都合により欠席'][
            Math.floor(rnd(`n-${key}`) * 3)
          ]
        : '';

    // 欠席時対応の記録者は、その日に出勤している職員から選ぶ
    let recorderId = '';
    if (absenceReason) {
      const onDuty = shiftsOfMonth(facilityId, startOfMonth(date))
        .filter((sh) => sh.date === date && !['休', '有休'].includes(sh.pattern))
        .map((sh) => sh.staffId);
      recorderId = onDuty[Math.floor(rnd(`rc-${key}`) * onDuty.length)] ?? '';
    }

    const extRoll = rnd(`ex-${key}`);

    return {
      id: `a-${r.childId}-${date}`,
      date,
      facilityId,
      childId: r.childId,
      status,
      arriveAt,
      leaveAt,
      minutes: arriveAt && leaveAt ? toMin(leaveAt) - toMin(arriveAt) : 0,
      /** 体温（℃）。来所した児童のみ */
      temperature: attended ? (36.1 + Math.floor(rnd(`tp-${key}`) * 9) / 10).toFixed(1) : '',
      /** 提供形態：放課後 / 学休日 */
      serviceType: attended ? (isSchoolHoliday(date) ? '学休日' : '放課後') : '',
      /** 実費：延長時間（2時間まで） / 延長時間（1時間まで） / なし */
      extension:
        attended && !isToday && extRoll < 0.08
          ? extRoll < 0.03
            ? '延長時間（2時間まで）'
            : '延長時間（1時間まで）'
          : '',
      /** 国保連への請求の際に出力される備考（自由記述）と記録者 */
      addReason: '',
      recorderId: '',
      /** 欠席時対応の記録（欠席（加算あり）のときだけ） */
      absence: absenceReason
        ? {
            recorderId,
            contactDate: absenceReason.includes('前日') ? addDays(date, -1) : date,
            caller: (() => {
              const g = guardianById(c.guardianId);
              return g ? `${g.name}（${g.relation}）` : '';
            })(),
            handlerId: recorderId,
            reason: absenceReason,
            condition: '',
            support: '',
            nextDate: '',
          }
        : null,
      transportGo: c.transport.go && attended,
      transportBack: c.transport.back && attended,
      lunch: isSchoolHoliday(date) && attended,
      note: absenceReason,
      recordedBy: staffOfFacility(facilityId)[0]?.id ?? '',
      confirmed: !future && rnd(`cf-${key}`) > 0.12,
    };
  });
}

function shiftTime(hhmm, deltaMin) {
  const m = toMin(hhmm) + deltaMin;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** 月間の実績（実績記録票プレビュー用） */
export function monthlyAttendance(facilityId, monthIso) {
  const rows = {};
  childrenOfFacility(facilityId).forEach((c) => {
    rows[c.id] = {};
  });
  monthDates(monthIso).forEach((date) => {
    if (!isOpenDay(date)) return;
    attendanceOn(facilityId, date).forEach((a) => {
      if (rows[a.childId]) rows[a.childId][date] = a;
    });
  });
  return rows;
}

/* ============================================================
   送迎
   便（トリップ）と、その便で記録する乗降。
   迎え便は「乗車」、送り便は「降車」を1回だけ記録する運用。
   ============================================================ */
export const TRIP_DIRECTION = { go: '迎え', back: '送り' };

/** 便の方向ごとに記録する事象 */
export const TRIP_EVENT = { go: '乗車', back: '降車' };
export const eventOf = (direction) => TRIP_EVENT[direction] ?? '記録';

/**
 * 便の初期編成。
 * 1件＝「運転者がある車両で行う1回の運行」（＝1レグ）。
 * 同じ運転者が事業所に戻って別の車両に乗り換える場合は、同じ driverId で複数件になる。
 * 例）渡辺 修：朝はハイエースで迎え → 夕方はシエンタで送り
 */
export const initialTrips = [
  {
    id: 't1', facilityId: 'f1', date: TODAY, direction: 'go',
    vehicleId: 'v1', driverId: 's06', escortIds: ['s03'], departAt: '08:30',
    stops: [
      { childId: 'c07', place: '品川特別支援学校 昇降口', eta: '08:45', recordedAt: '08:47' },
      { childId: 'c01', place: '大井第一小学校 正門', eta: '09:00', recordedAt: '09:02' },
      { childId: 'c06', place: '大井第一小学校 正門', eta: '09:00', recordedAt: '09:02' },
      { childId: 'c03', place: '浜川小学校 東門', eta: '09:12', recordedAt: '' },
    ],
  },
  {
    id: 't2', facilityId: 'f1', date: TODAY, direction: 'go',
    vehicleId: 'v2', driverId: 's04', escortIds: [], departAt: '08:40',
    stops: [
      { childId: 'c04', place: '大井第三小学校 正門', eta: '08:55', recordedAt: '08:56' },
      { childId: 'c12', place: '大井第三小学校 正門', eta: '08:55', recordedAt: '08:56' },
      { childId: 'c13', place: '浜川小学校 東門', eta: '09:10', recordedAt: '09:11' },
    ],
  },
  {
    // 渡辺 修 の送り1台目
    id: 't3', facilityId: 'f1', date: TODAY, direction: 'back',
    vehicleId: 'v2', driverId: 's06', escortIds: [], departAt: '16:05',
    stops: [
      { childId: 'c12', place: '自宅（大井1-30-4）', eta: '16:20', recordedAt: '' },
      { childId: 'c13', place: '自宅（西大井4-2-17）', eta: '16:30', recordedAt: '' },
      { childId: 'c03', place: '自宅（南大井5-1-8）', eta: '16:38', recordedAt: '' },
    ],
  },
  {
    // 渡辺 修 の送り2台目。事業所に戻ってN-BOXに乗り換え、延長利用の1名を送る
    id: 't9', facilityId: 'f1', date: TODAY, direction: 'back',
    vehicleId: 'v3', driverId: 's06', escortIds: [], departAt: '16:50',
    stops: [
      { childId: 'c09', place: '自宅（東大井5-14-1）', eta: '17:05', recordedAt: '' },
    ],
  },
  {
    id: 't4', facilityId: 'f1', date: TODAY, direction: 'back',
    vehicleId: 'v1', driverId: 's02', escortIds: ['s05'], departAt: '16:00',
    stops: [
      { childId: 'c07', place: '自宅（二葉3-7-11）', eta: '16:15', recordedAt: '' },
      { childId: 'c01', place: '自宅（大井3-4-5）', eta: '16:25', recordedAt: '' },
      { childId: 'c06', place: '自宅（大井4-18-2）', eta: '16:32', recordedAt: '' },
    ],
  },
  {
    id: 't5', facilityId: 'f2', date: TODAY, direction: 'go',
    vehicleId: 'v4', driverId: 's10', escortIds: ['s11'], departAt: '08:35',
    stops: [
      { childId: 'c22', place: '西蒲田小学校 正門', eta: '08:50', recordedAt: '08:51' },
      { childId: 'c27', place: '西蒲田小学校 正門', eta: '08:50', recordedAt: '08:51' },
      { childId: 'c23', place: '東蒲田小学校 正門', eta: '09:00', recordedAt: '09:01' },
      { childId: 'c24', place: '蒲田小学校 正門', eta: '09:10', recordedAt: '09:12' },
    ],
  },
  {
    id: 't6', facilityId: 'f2', date: TODAY, direction: 'back',
    vehicleId: 'v4', driverId: 's10', escortIds: [], departAt: '16:00',
    stops: [
      { childId: 'c22', place: '自宅（西蒲田7-4-2）', eta: '16:18', recordedAt: '' },
      { childId: 'c27', place: '自宅（西蒲田3-9-1）', eta: '16:22', recordedAt: '' },
      { childId: 'c23', place: '自宅（東蒲田1-6-9）', eta: '16:30', recordedAt: '' },
      { childId: 'c25', place: '自宅（東蒲田2-3-4）', eta: '16:34', recordedAt: '' },
      { childId: 'c24', place: '自宅（蒲田5-2-1）', eta: '16:42', recordedAt: '' },
    ],
  },
  {
    id: 't7', facilityId: 'f3', date: TODAY, direction: 'go',
    vehicleId: 'v6', driverId: 's13', escortIds: ['s14'], departAt: '08:30',
    stops: [
      { childId: 'c32', place: '日進町小学校 正門', eta: '08:50', recordedAt: '08:52' },
      { childId: 'c34', place: '日進町小学校 正門', eta: '08:50', recordedAt: '08:52' },
      { childId: 'c36', place: '日進町小学校 正門', eta: '08:50', recordedAt: '08:53' },
      { childId: 'c33', place: '川崎小学校 正門', eta: '09:05', recordedAt: '09:06' },
    ],
  },
  {
    id: 't8', facilityId: 'f3', date: TODAY, direction: 'back',
    vehicleId: 'v6', driverId: 's13', escortIds: ['s14'], departAt: '16:00',
    stops: [
      { childId: 'c33', place: '自宅（砂子2-4-6）', eta: '16:12', recordedAt: '' },
      { childId: 'c35', place: '自宅（砂子3-1-2）', eta: '16:18', recordedAt: '' },
      { childId: 'c36', place: '自宅（本町1-5-9）', eta: '16:26', recordedAt: '' },
      { childId: 'c34', place: '自宅（日進町2-7）', eta: '16:34', recordedAt: '' },
      { childId: 'c32', place: '自宅（日進町5-5）', eta: '16:38', recordedAt: '' },
    ],
  },
];

/** 便の呼び名。便名は持たず「運転者／車両」で表す */
export function tripLabel(trip) {
  const d = staffById(trip.driverId)?.name ?? '—';
  const v = vehicleById(trip.vehicleId)?.name ?? '—';
  return `${d}／${v}`;
}

/** 同じ運転者が複数の車両を担当している場合の何レグ目か（1始まり。単独なら 0） */
export function legOf(trip, trips) {
  const mine = trips
    .filter((t) => t.driverId === trip.driverId && t.date === trip.date && t.facilityId === trip.facilityId)
    .sort((a, b) => (a.departAt || '').localeCompare(b.departAt || ''));
  return mine.length > 1 ? mine.findIndex((t) => t.id === trip.id) + 1 : 0;
}

/* ============================================================
   連絡（保護者連絡帳 / 職員間連絡）
   ============================================================ */
export const initialParentThreads = [
  {
    id: 'pt1', childId: 'c01', facilityId: 'f1', subject: '本日の様子', unread: 0, status: '返信済',
    messages: [
      { id: 'm1', from: 'staff', author: '鈴木 由紀', at: '2026-08-26T17:10', body: '本日は工作活動で紙飛行機を作りました。集中して取り組み、完成した飛行機を何度も飛ばして楽しんでいました。おやつも完食しています。' },
      { id: 'm2', from: 'guardian', author: '阿部 麻里', at: '2026-08-26T20:32', body: '帰宅後も紙飛行機の話をしていました。ありがとうございます。8/28（金）は少し早めのお迎えをお願いできますか。15時半頃を予定しています。' },
      { id: 'm3', from: 'staff', author: '佐藤 美咲', at: '2026-08-27T08:45', body: '承知しました。8/28（金）は15:30に事業所でお引き渡しといたします。当日の送りの便からは外しておきますね。' },
    ],
  },
  {
    id: 'pt2', childId: 'c07', facilityId: 'f1', subject: '服薬と体調について', unread: 2, status: '未読',
    messages: [
      { id: 'm1', from: 'guardian', author: '北村 智子', at: '2026-08-27T07:52', body: '昨夜少し寝つきが悪く、今朝は眠そうにしています。発作はありませんが、日中に様子の変化があればご連絡ください。' },
      { id: 'm2', from: 'guardian', author: '北村 智子', at: '2026-08-27T07:55', body: '連絡帳に主治医からの指示書のコピーを入れています。ご確認をお願いします。' },
    ],
  },
  {
    id: 'pt3', childId: 'c04', facilityId: 'f1', subject: '進学に向けた面談日程', unread: 0, status: '返信待ち',
    messages: [
      { id: 'm1', from: 'staff', author: '佐藤 美咲', at: '2026-08-25T16:20', body: '中学進学に向けた移行支援の面談について、9月中旬で日程を調整させてください。9/14(月)・9/16(水)・9/18(金) の16時以降でご都合はいかがでしょうか。' },
    ],
  },
  {
    id: 'pt4', childId: 'c12', facilityId: 'f1', subject: '欠席のご連絡（8/28）', unread: 1, status: '未読',
    messages: [
      { id: 'm1', from: 'guardian', author: '杉本 明日香', at: '2026-08-27T08:05', body: '8/28（金）は通院のためお休みします。週明けの月曜からは通常どおり利用します。' },
    ],
  },
  {
    id: 'pt5', childId: 'c13', facilityId: 'f1', subject: '個別支援計画の同意について', unread: 0, status: '返信済',
    messages: [
      { id: 'm1', from: 'staff', author: '佐藤 美咲', at: '2026-08-20T15:00', body: '個別支援計画（第2期）の案をお送りしました。ご確認のうえ、来所時に同意欄へのご署名をお願いいたします。' },
      { id: 'm2', from: 'guardian', author: '関 直美', at: '2026-08-21T21:14', body: '拝見しました。内容に異存ありません。次回8/28に署名いたします。' },
    ],
  },
  {
    id: 'pt6', childId: 'c11', facilityId: 'f1', subject: '送迎場所の変更希望', unread: 1, status: '未読',
    messages: [
      { id: 'm1', from: 'guardian', author: '清水 望', at: '2026-08-26T21:40', body: '9月から祖母宅（南大井2-8-1）へ送っていただくことは可能でしょうか。週のうち火曜のみの予定です。' },
    ],
  },
];

export const initialStaffPosts = [
  {
    id: 'sp1', facilityId: 'f1', category: '申し送り', title: '【本日】c07 北村さん 体調観察のお願い',
    authorId: 's01', at: '2026-08-27T09:10', pinned: true, mustRead: true,
    body: '保護者より、昨夜寝つきが悪く今朝は眠そうとの連絡がありました。発作の報告はありませんが、午後の活動は負荷を下げ、休憩を挟んでください。変化があれば即時に管理者へ報告をお願いします。',
    readBy: ['s02', 's03', 's05'],
  },
  {
    id: 'sp2', facilityId: 'f1', category: '連絡', title: '9月シフト希望の提出期限は 8/31 です',
    authorId: 's01', at: '2026-08-26T18:00', pinned: true, mustRead: true,
    body: '体制管理ページの「シフト希望」から入力してください。未提出の方は 田中／伊藤／山本 の3名です。期限を過ぎると本部への提出に間に合わないため、必ず期限内にお願いします。',
    readBy: ['s03', 's04', 's08'],
  },
  {
    id: 'sp3', facilityId: 'f1', category: '申し送り', title: 'B便の車両を 8/28 のみシエンタ→N-BOXへ変更',
    authorId: 's04', at: '2026-08-27T11:25', pinned: false, mustRead: false,
    body: 'シエンタが8/28午前に12か月点検のため入庫します。B便は乗車3名なのでN-BOXで対応可能です。送迎管理の便編成も変更済みです。',
    readBy: ['s02', 's06'],
  },
  {
    id: 'sp4', facilityId: 'f1', category: 'ヒヤリハット共有', title: '玄関マットのめくれによるつまずき（8/25）',
    authorId: 's03', at: '2026-08-25T17:40', pinned: false, mustRead: true,
    body: '玄関マットの端がめくれており、児童がつまずきかけました。転倒はありません。滑り止めテープで固定済みですが、開所時に毎回確認をお願いします。報告書は各種申請・報告ページに登録しています。',
    readBy: ['s01', 's02', 's04', 's05', 's08'],
  },
  {
    id: 'sp5', facilityId: 'f1', category: '研修', title: '9/9 虐待防止研修（オンライン）の受講について',
    authorId: 's90', at: '2026-08-24T10:00', pinned: false, mustRead: true,
    body: '年1回の必須研修です。9/9 19:00-20:30 のオンライン開催に全職員が参加してください。当日勤務の方は業務時間内受講として扱います。欠席する場合は録画視聴＋レポート提出が必要です。',
    readBy: ['s01', 's09', 's12'],
  },
  {
    id: 'sp6', facilityId: 'f1', category: '連絡', title: '夏季休業中の昼食提供は 8/31 まで',
    authorId: 's01', at: '2026-08-20T13:15', pinned: false, mustRead: false,
    body: '9/1以降は通常の放課後利用に戻るため、昼食の提供はありません。発注数の変更は8/28までに本部へ連絡します。',
    readBy: ['s02', 's03', 's04', 's05', 's06', 's08'],
  },
];

/* ============================================================
   活動計画・活動報告
   ============================================================ */
export const initialActivities = [
  {
    id: 'ac1', facilityId: 'f1', date: TODAY, title: '夏の思い出すごろく作り',
    location: '教室（プレイルーム）', responsibleId: 's03',
    purpose: '夏休みの体験を振り返り、言葉やイラストで表現する。順番を守るルール遊びを通じて、待つ経験を積む。',
    plannedChildren: 11, plannedStaff: 5,
    schedule: [
      { id: 'q1', time: '09:00', content: '登所・健康観察・自由遊び' },
      { id: 'q2', time: '10:00', content: '朝の会（今日の予定確認）' },
      { id: 'q3', time: '10:20', content: 'すごろく作り（マス目に夏の思い出を書く）' },
      { id: 'q4', time: '11:30', content: '片付け・手洗い' },
      { id: 'q5', time: '12:00', content: '昼食' },
      { id: 'q6', time: '13:00', content: '休憩・静かな遊び' },
      { id: 'q7', time: '14:00', content: 'みんなですごろく大会' },
      { id: 'q8', time: '15:00', content: 'おやつ・帰りの会' },
      { id: 'q9', time: '16:00', content: '送迎出発' },
    ],
    childItems: [
      { id: 'i1', text: '水筒' },
      { id: 'i2', text: 'タオル' },
      { id: 'i3', text: '着替え一式' },
      { id: 'i4', text: '連絡帳' },
    ],
    staffItems: [
      { id: 'j1', text: '模造紙 4枚', done: true },
      { id: 'j2', text: 'サイコロ（大）2個', done: true },
      { id: 'j3', text: 'カラーペン セット', done: true },
      { id: 'j4', text: 'コマ用の丸シール', done: false },
    ],
    todos: [
      { id: 'k1', text: '模造紙にマス目を下書きしておく', done: true, assigneeId: 's03' },
      { id: 'k2', text: 'イヤーマフをプレイルームに用意（c01用）', done: true, assigneeId: 's05' },
      { id: 'k3', text: '静かなコーナーのパーティション設置（c12用）', done: false, assigneeId: 's02' },
    ],
    notes: '感覚過敏のある児童がいるため、歓声が大きくなりすぎないよう声かけを行う。',
    planApproved: true, planApprovedBy: '佐藤 美咲', planApprovedAt: '2026-08-25T14:20',
    report: null,
    createdAt: '2026-08-22T10:05', updatedAt: '2026-08-26T16:40',
  },
  {
    id: 'ac2', facilityId: 'f1', date: '2026-08-26', title: '紙飛行機を飛ばそう',
    location: '教室（プレイルーム）・屋上', responsibleId: 's02',
    purpose: '折る・調整するという工程を通じて手先の巧緻性を高める。うまく飛ばない時の試行錯誤を経験する。',
    plannedChildren: 10, plannedStaff: 5,
    schedule: [
      { id: 'q1', time: '09:00', content: '登所・健康観察' },
      { id: 'q2', time: '10:00', content: '朝の会' },
      { id: 'q3', time: '10:15', content: '紙飛行機づくり' },
      { id: 'q4', time: '11:15', content: '屋上で飛距離チャレンジ' },
      { id: 'q5', time: '12:00', content: '昼食' },
      { id: 'q6', time: '14:00', content: '自由遊び・宿題タイム' },
      { id: 'q7', time: '15:00', content: 'おやつ・帰りの会' },
    ],
    childItems: [
      { id: 'i1', text: '水筒' },
      { id: 'i2', text: '帽子' },
      { id: 'i3', text: 'タオル' },
    ],
    staffItems: [
      { id: 'j1', text: 'A4色紙 50枚', done: true },
      { id: 'j2', text: 'メジャー', done: true },
      { id: 'j3', text: '熱中症計', done: true },
    ],
    todos: [
      { id: 'k1', text: '屋上の暑さ指数を10時に確認', done: true, assigneeId: 's02' },
      { id: 'k2', text: '日陰用テントの設営', done: true, assigneeId: 's08' },
    ],
    notes: 'WBGT 31以上の場合は屋上での活動を中止し、室内での飛距離チャレンジに切り替える。',
    planApproved: true, planApprovedBy: '佐藤 美咲', planApprovedAt: '2026-08-21T11:00',
    report: {
      childCount: 10, staffCount: 5,
      remarks: '全員が最後まで参加できた。飛距離チャレンジでは、うまく飛ばなかった児童も職員と一緒に折り方を調整し、2回目で記録を伸ばして喜ぶ姿が見られた。WBGTは10時時点で28だったため予定どおり屋上で実施し、15分ごとに水分補給の声かけを行った。',
      notes: '屋上は日陰が少なく、次回はテントを2張りに増やしたい。',
      approved: true, approvedBy: '佐藤 美咲', approvedAt: '2026-08-26T18:05',
      createdAt: '2026-08-26T17:20',
    },
    createdAt: '2026-08-18T09:40', updatedAt: '2026-08-26T18:05',
  },
  {
    id: 'ac3', facilityId: 'f1', date: '2026-08-25', title: 'クッキング（フルーツポンチ）',
    location: '教室（キッチン）', responsibleId: 's05',
    purpose: '包丁を使わない調理工程を分担し、みんなで1つのものを作り上げる達成感を味わう。',
    plannedChildren: 12, plannedStaff: 5,
    schedule: [
      { id: 'q1', time: '10:00', content: '朝の会・手順の確認' },
      { id: 'q2', time: '10:30', content: '材料の計量・盛り付け' },
      { id: 'q3', time: '11:30', content: '試食・片付け' },
      { id: 'q4', time: '12:00', content: '昼食' },
      { id: 'q5', time: '14:00', content: '室内レク' },
    ],
    childItems: [
      { id: 'i1', text: 'エプロン' },
      { id: 'i2', text: '三角巾' },
      { id: 'i3', text: '手拭きタオル' },
    ],
    staffItems: [
      { id: 'j1', text: 'カットフルーツ（缶）5缶', done: true },
      { id: 'j2', text: 'サイダー 3本', done: true },
      { id: 'j3', text: '使い捨て手袋', done: true },
    ],
    todos: [
      { id: 'k1', text: 'アレルギー確認（c01卵・c03乳・c12甲殻類）', done: true, assigneeId: 's05' },
      { id: 'k2', text: '代替メニュー（c03用）の準備', done: true, assigneeId: 's03' },
    ],
    notes: '乳アレルギーの児童には別皿で提供。調理台を分ける。',
    planApproved: true, planApprovedBy: '佐藤 美咲', planApprovedAt: '2026-08-20T10:30',
    report: {
      childCount: 11, staffCount: 5,
      remarks: '苦手意識のあった児童も、計量係として役割を持つことで最後まで参加できた。アレルギー対応は調理台を分けて実施し、誤食はなかった。',
      notes: '',
      approved: false, approvedBy: '', approvedAt: '',
      createdAt: '2026-08-25T17:35',
    },
    createdAt: '2026-08-17T14:00', updatedAt: '2026-08-25T17:35',
  },
  {
    id: 'ac4', facilityId: 'f1', date: '2026-08-28', title: '近隣公園での虫さがし',
    location: '大井公園', responsibleId: 's08',
    purpose: '屋外での探索活動を通じて、季節の変化に気づく。集団での移動ルールを守る練習をする。',
    plannedChildren: 9, plannedStaff: 5,
    schedule: [
      { id: 'q1', time: '09:30', content: '朝の会・移動時の約束の確認' },
      { id: 'q2', time: '10:00', content: '徒歩で大井公園へ移動' },
      { id: 'q3', time: '10:20', content: '虫さがし・観察' },
      { id: 'q4', time: '11:20', content: '教室へ戻る' },
      { id: 'q5', time: '12:00', content: '昼食' },
      { id: 'q6', time: '14:00', content: '観察カードづくり' },
    ],
    childItems: [
      { id: 'i1', text: '水筒' },
      { id: 'i2', text: '帽子' },
      { id: 'i3', text: '虫よけ（各自）' },
    ],
    staffItems: [
      { id: 'j1', text: '虫かご 4個', done: true },
      { id: 'j2', text: '虫あみ 4本', done: false },
      { id: 'j3', text: '救急セット', done: true },
      { id: 'j4', text: '熱中症計', done: false },
    ],
    todos: [
      { id: 'k1', text: '公園までの経路の危険箇所を再確認', done: false, assigneeId: 's08' },
      { id: 'k2', text: '前日にWBGT予報を確認し、中止判断を管理者へ相談', done: false, assigneeId: 's08' },
      { id: 'k3', text: '保護者へ虫よけ持参のお知らせを配信', done: true, assigneeId: 's01' },
    ],
    notes: '猛暑日の場合は中止し、室内活動（観察動画＋カードづくり）に振り替える。',
    planApproved: false, planApprovedBy: '', planApprovedAt: '',
    report: null,
    createdAt: '2026-08-24T15:10', updatedAt: '2026-08-26T09:05',
  },
  {
    id: 'ac5', facilityId: 'f1', date: '2026-08-24', title: 'そうじ大会とルール確認',
    location: '教室全体', responsibleId: 's03',
    purpose: '身の回りを整える習慣づくり。役割分担と協力の経験を積む。',
    plannedChildren: 8, plannedStaff: 4,
    schedule: [
      { id: 'q1', time: '10:00', content: '朝の会・掃除場所の分担' },
      { id: 'q2', time: '10:30', content: 'そうじ大会' },
      { id: 'q3', time: '11:30', content: '振り返り' },
    ],
    childItems: [{ id: 'i1', text: '水筒' }],
    staffItems: [
      { id: 'j1', text: '雑巾 12枚', done: true },
      { id: 'j2', text: 'ごほうびシール', done: true },
    ],
    todos: [{ id: 'k1', text: '分担表を掲示', done: true, assigneeId: 's03' }],
    notes: '',
    planApproved: true, planApprovedBy: '佐藤 美咲', planApprovedAt: '2026-08-19T09:00',
    report: {
      childCount: 8, staffCount: 4,
      remarks: '分担表を視覚的に示したことで、指示待ちにならず自分から動く姿が多く見られた。',
      notes: '', approved: true, approvedBy: '佐藤 美咲', approvedAt: '2026-08-24T18:00',
      createdAt: '2026-08-24T17:10',
    },
    createdAt: '2026-08-14T11:00', updatedAt: '2026-08-24T18:00',
  },
  {
    id: 'ac6', facilityId: 'f1', date: '2026-08-31', title: '2学期に向けての準備の会',
    location: '教室（学習コーナー）', responsibleId: 's02',
    purpose: '長期休業から学校生活への切り替えを支援する。持ち物や時間の見通しを一緒に確認する。',
    plannedChildren: 10, plannedStaff: 5,
    schedule: [
      { id: 'q1', time: '10:00', content: '朝の会' },
      { id: 'q2', time: '10:30', content: '2学期の予定をカレンダーで確認' },
      { id: 'q3', time: '11:00', content: '持ち物チェックリストづくり' },
      { id: 'q4', time: '14:00', content: '宿題の残りを仕上げる時間' },
    ],
    childItems: [
      { id: 'i1', text: '夏休みの宿題' },
      { id: 'i2', text: '筆記用具' },
      { id: 'i3', text: '水筒' },
    ],
    staffItems: [
      { id: 'j1', text: '大判カレンダー', done: false },
      { id: 'j2', text: 'チェックリスト用紙', done: false },
    ],
    todos: [{ id: 'k1', text: '各校の始業式日程を一覧化', done: false, assigneeId: 's02' }],
    notes: '',
    planApproved: false, planApprovedBy: '', planApprovedAt: '',
    report: null,
    createdAt: '2026-08-26T13:30', updatedAt: '2026-08-26T13:30',
  },
  {
    id: 'ac7', facilityId: 'f2', date: TODAY, title: 'ボッチャ大会',
    location: '教室（多目的室）', responsibleId: 's10',
    purpose: 'ルールのある競技を通じて、勝敗の受け止め方を練習する。',
    plannedChildren: 6, plannedStaff: 3,
    schedule: [
      { id: 'q1', time: '10:00', content: '朝の会・ルール説明' },
      { id: 'q2', time: '10:30', content: '練習ラウンド' },
      { id: 'q3', time: '14:00', content: 'トーナメント' },
    ],
    childItems: [{ id: 'i1', text: '水筒' }, { id: 'i2', text: '室内履き' }],
    staffItems: [{ id: 'j1', text: 'ボッチャセット', done: true }, { id: 'j2', text: '得点表', done: true }],
    todos: [{ id: 'k1', text: '負けたときの声かけ方針を職員間で共有', done: true, assigneeId: 's09' }],
    notes: '',
    planApproved: true, planApprovedBy: '小林 恵', planApprovedAt: '2026-08-24T10:00',
    report: null,
    createdAt: '2026-08-21T09:00', updatedAt: '2026-08-24T10:00',
  },
];

/* ============================================================
   体制（シフト・勤務記録）
   ============================================================ */
export const SHIFT_PATTERNS = {
  早番: { start: '08:30', end: '17:30', break: 60, tone: 'info' },
  日勤: { start: '09:00', end: '18:00', break: 60, tone: 'brand' },
  遅番: { start: '10:00', end: '19:00', break: 60, tone: 'warn' },
  短時間: { start: '13:00', end: '18:00', break: 0, tone: 'muted' },
  休: { start: '', end: '', break: 0, tone: 'muted' },
  有休: { start: '', end: '', break: 0, tone: 'ok' },
  研修: { start: '10:00', end: '16:00', break: 60, tone: 'info' },
};

const PATTERN_POOL = {
  常勤: ['早番', '日勤', '日勤', '遅番', '早番', '日勤', '休'],
  非常勤: ['短時間', '休', '短時間', '短時間', '休', '短時間', '休'],
};

/** その月のシフト（決定論的に生成） */
export function shiftsOfMonth(facilityId, monthIso) {
  const members = staffOfFacility(facilityId);
  const rows = [];
  members.forEach((s, si) => {
    monthDates(monthIso).forEach((date, di) => {
      if (!isOpenDay(date)) {
        rows.push({ staffId: s.id, date, pattern: '休' });
        return;
      }
      const pool = PATTERN_POOL[s.employment];
      let pattern = pool[(di + si * 2) % pool.length];
      const r = rnd(`sh-${s.id}-${date}`);
      if (r < 0.035) pattern = '有休';
      else if (r > 0.985) pattern = '研修';
      rows.push({ staffId: s.id, date, pattern });
    });
  });
  return rows;
}

/** 勤務記録（打刻）。過去日のみ実績を持つ */
export function timeclockOfMonth(facilityId, monthIso) {
  return shiftsOfMonth(facilityId, monthIso)
    .filter((s) => s.date <= TODAY && !['休', '有休'].includes(s.pattern))
    .map((s) => {
      const p = SHIFT_PATTERNS[s.pattern];
      const inShift = Math.floor(rnd(`ci-${s.staffId}-${s.date}`) * 3) * 5 - 5;
      const outShift = Math.floor(rnd(`co-${s.staffId}-${s.date}`) * 5) * 5;
      const clockIn = shiftTime(p.start, inShift);
      const clockOut = s.date === TODAY ? '' : shiftTime(p.end, outShift);
      const worked = clockOut ? toMin(clockOut) - toMin(clockIn) - p.break : 0;
      const scheduled = toMin(p.end) - toMin(p.start) - p.break;
      return {
        id: `tc-${s.staffId}-${s.date}`,
        staffId: s.staffId,
        date: s.date,
        pattern: s.pattern,
        clockIn,
        clockOut,
        breakMin: p.break,
        workedMin: worked,
        overtimeMin: Math.max(0, worked - scheduled),
        approved: s.date < addDays(TODAY, -2) ? true : rnd(`ap-${s.staffId}-${s.date}`) > 0.4,
      };
    });
}

/** 人員配置基準の判定（10名以下＝児童指導員等2名以上、うち1名は常勤） */
export function staffingCheck(facilityId, date, presentChildren) {
  const need = 2 + Math.max(0, Math.ceil((presentChildren - 10) / 5));
  const monthIso = startOfMonth(date);
  const todays = shiftsOfMonth(facilityId, monthIso).filter(
    (s) => s.date === date && !['休', '有休'].includes(s.pattern),
  );
  const onDuty = todays.length;
  const fulltime = todays.filter((t) => staff.find((s) => s.id === t.staffId)?.employment === '常勤').length;
  return { need, onDuty, fulltime, ok: onDuty >= need && fulltime >= 1, members: todays };
}

/* ============================================================
   各種書類
   ============================================================ */
export const DOC_CATEGORIES = [
  '個別支援計画',
  'アセスメント',
  'モニタリング記録',
  'サービス提供実績記録票',
  '契約書・重要事項説明書',
  '事故・ヒヤリハット報告',
  '避難訓練記録',
  '自己評価・保護者評価',
];

export const DOC_STATUS = {
  作成中: { tone: 'muted' },
  確認待ち: { tone: 'warn' },
  承認済: { tone: 'ok' },
  要更新: { tone: 'danger' },
  保護者同意待ち: { tone: 'info' },
};

export const initialDocuments = [
  { id: 'd01', category: '個別支援計画', title: '個別支援計画（第3期）', childId: 'c08', facilityId: 'f1', status: '要更新', version: 3, createdAt: '2026-02-28', due: '2026-08-31', ownerId: 's01', note: '計画期間満了まで4日。モニタリングは実施済み。' },
  { id: 'd02', category: '個別支援計画', title: '個別支援計画（第4期）', childId: 'c07', facilityId: 'f1', status: '保護者同意待ち', version: 4, createdAt: '2026-08-18', due: '2026-09-05', ownerId: 's01', note: '8/28来所時に署名予定。' },
  { id: 'd03', category: '個別支援計画', title: '個別支援計画（第2期）', childId: 'c13', facilityId: 'f1', status: '保護者同意待ち', version: 2, createdAt: '2026-08-20', due: '2026-10-05', ownerId: 's01', note: '保護者より内容同意の連絡あり。' },
  { id: 'd04', category: '個別支援計画', title: '個別支援計画（第6期）', childId: 'c04', facilityId: 'f1', status: '確認待ち', version: 6, createdAt: '2026-08-24', due: '2026-09-10', ownerId: 's01', note: '中学進学に伴う移行支援の項目を追加。' },
  { id: 'd05', category: 'モニタリング記録', title: 'モニタリング記録 2026年8月', childId: 'c14', facilityId: 'f1', status: '確認待ち', version: 1, createdAt: '2026-08-26', due: '2026-08-28', ownerId: 's02', note: '' },
  { id: 'd06', category: 'モニタリング記録', title: 'モニタリング記録 2026年8月', childId: 'c02', facilityId: 'f1', status: '作成中', version: 1, createdAt: '2026-08-26', due: '2026-08-31', ownerId: 's03', note: '' },
  { id: 'd07', category: 'モニタリング記録', title: 'モニタリング記録 2026年8月', childId: 'c12', facilityId: 'f1', status: '作成中', version: 1, createdAt: '2026-08-27', due: '2026-08-31', ownerId: 's08', note: '' },
  { id: 'd08', category: 'アセスメント', title: '初回アセスメントシート', childId: 'c06', facilityId: 'f1', status: '承認済', version: 1, createdAt: '2026-04-08', due: '', ownerId: 's01', note: '' },
  { id: 'd09', category: 'アセスメント', title: '再アセスメント（就学移行）', childId: 'c04', facilityId: 'f1', status: '承認済', version: 2, createdAt: '2026-08-10', due: '', ownerId: 's01', note: '' },
  { id: 'd10', category: 'サービス提供実績記録票', title: '実績記録票 2026年7月分', childId: null, facilityId: 'f1', status: '承認済', version: 1, createdAt: '2026-08-03', due: '2026-08-10', ownerId: 's01', note: '国保連請求済み（7月分・14名）。' },
  { id: 'd11', category: 'サービス提供実績記録票', title: '実績記録票 2026年8月分', childId: null, facilityId: 'f1', status: '作成中', version: 1, createdAt: '2026-08-27', due: '2026-09-10', ownerId: 's01', note: '8/31締め。出欠の未確定が3件あります。' },
  { id: 'd12', category: '契約書・重要事項説明書', title: '利用契約書・重要事項説明書', childId: 'c06', facilityId: 'f1', status: '承認済', version: 1, createdAt: '2026-04-06', due: '', ownerId: 's01', note: '' },
  { id: 'd13', category: '契約書・重要事項説明書', title: '利用契約書（更新）', childId: 'c05', facilityId: 'f1', status: '要更新', version: 2, createdAt: '2025-04-14', due: '2026-09-13', ownerId: 's01', note: '受給者証の更新に合わせて再契約が必要。' },
  { id: 'd14', category: '事故・ヒヤリハット報告', title: '玄関マットのめくれによるつまずき', childId: 'c11', facilityId: 'f1', status: '承認済', version: 1, createdAt: '2026-08-25', due: '', ownerId: 's03', note: '再発防止策：滑り止めテープ施工済み。' },
  { id: 'd15', category: '避難訓練記録', title: '避難訓練記録（火災想定）2026年度第2回', childId: null, facilityId: 'f1', status: '確認待ち', version: 1, createdAt: '2026-08-19', due: '2026-08-31', ownerId: 's02', note: '' },
  { id: 'd16', category: '自己評価・保護者評価', title: '2026年度 保護者向けアンケート集計', childId: null, facilityId: 'f1', status: '作成中', version: 1, createdAt: '2026-08-12', due: '2026-09-30', ownerId: 's01', note: '回収率 11/14。未回収の3世帯に再依頼中。' },
  { id: 'd17', category: '個別支援計画', title: '個別支援計画（第3期）', childId: 'c21', facilityId: 'f2', status: '確認待ち', version: 3, createdAt: '2026-08-22', due: '2026-10-02', ownerId: 's09', note: '' },
  { id: 'd18', category: 'サービス提供実績記録票', title: '実績記録票 2026年8月分', childId: null, facilityId: 'f2', status: '作成中', version: 1, createdAt: '2026-08-27', due: '2026-09-10', ownerId: 's09', note: '' },
  { id: 'd19', category: '避難訓練記録', title: '避難訓練記録（地震想定）2026年度第2回', childId: null, facilityId: 'f3', status: '承認済', version: 1, createdAt: '2026-08-07', due: '', ownerId: 's12', note: '' },
  { id: 'd20', category: 'モニタリング記録', title: 'モニタリング記録 2026年8月', childId: 'c32', facilityId: 'f3', status: '確認待ち', version: 1, createdAt: '2026-08-25', due: '2026-08-31', ownerId: 's12', note: '' },
];

/* ============================================================
   各種申請・報告
   ============================================================ */
export const REQUEST_TYPES = {
  有給申請: { label: '有給申請', icon: 'leave', tone: 'info' },
  立替精算: { label: '立替精算', icon: 'cash', tone: 'brand' },
  小口現金: { label: '小口現金報告', icon: 'cash', tone: 'brand' },
  ヒヤリハット: { label: 'ヒヤリハット', icon: 'alert', tone: 'danger' },
  備品購入申請: { label: '備品購入申請', icon: 'box', tone: 'warn' },
};

export const REQ_STATUS = {
  下書き: { tone: 'muted' },
  申請中: { tone: 'warn' },
  差戻し: { tone: 'danger' },
  承認済: { tone: 'ok' },
  却下: { tone: 'muted' },
};

export const initialRequests = [
  {
    id: 'q01', type: '備品購入申請', title: '感覚統合用バランスクッション 6個',
    applicantId: 's03', facilityId: 'f1', submittedAt: '2026-08-26T17:45',
    amount: 23800, status: '申請中',
    detail: {
      品目: 'バランスクッション（直径33cm）',
      数量: '6個',
      単価: '3,480円',
      希望納期: '2026-09-10',
      理由: '感覚過敏・多動傾向のある児童の着席保持のため。現在2個を共用しており、順番待ちで活動が中断することが増えています。',
      購入先: 'ケア用品オンライン',
    },
    flow: [
      { role: '申請者', name: '鈴木 由紀', state: 'done', at: '2026-08-26T17:45', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-27T09:20', comment: '必要性を確認しました。本部決裁をお願いします。' },
      { role: '本部', name: '大野 康弘', state: 'now', at: '', comment: '' },
    ],
  },
  {
    id: 'q02', type: '有給申請', title: '有給休暇 2026/09/07（月）',
    applicantId: 's02', facilityId: 'f1', submittedAt: '2026-08-25T20:10',
    amount: null, status: '申請中',
    detail: { 取得日: '2026-09-07（月）', 日数: '1.0日', 区分: '年次有給休暇', 残日数: '8.5日 → 7.5日', 理由: '私用のため', 代替要員: '高橋 亮（シフト調整済み）' },
    flow: [
      { role: '申請者', name: '田中 健一', state: 'done', at: '2026-08-25T20:10', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'now', at: '', comment: '' },
    ],
  },
  {
    id: 'q03', type: 'ヒヤリハット', title: '玄関マットのめくれによるつまずき',
    applicantId: 's03', facilityId: 'f1', submittedAt: '2026-08-25T17:30',
    amount: null, status: '承認済',
    detail: {
      発生日時: '2026-08-25 16:40',
      発生場所: '玄関',
      対象児童: '清水 柚希（c11）',
      発生状況: '送りの便に向かう際、玄関マットの端がめくれており、つまずきかけました。職員が手を添えていたため転倒には至っていません。',
      要因: 'マットの固定が不十分。開所前点検の項目に含まれていなかった。',
      対応: '直後にマットを平らに戻し、当日中に滑り止めテープを施工。',
      再発防止: '開所前点検チェックリストに「玄関マットの固定確認」を追加。全職員へ申し送りで共有済み。',
      けがの有無: 'なし',
    },
    flow: [
      { role: '申請者', name: '鈴木 由紀', state: 'done', at: '2026-08-25T17:30', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-25T18:15', comment: 'チェックリストへの追加を確認しました。' },
      { role: '本部', name: '大野 康弘', state: 'done', at: '2026-08-26T10:00', comment: '全事業所へ横展開します。' },
    ],
  },
  {
    id: 'q04', type: '立替精算', title: '活動材料費（模造紙・カラーペン）立替',
    applicantId: 's03', facilityId: 'f1', submittedAt: '2026-08-24T18:20',
    amount: 4260, status: '承認済',
    detail: { 立替日: '2026-08-22', 内訳: '模造紙4枚 1,120円 / カラーペン3セット 2,340円 / 丸シール 800円', 購入先: '大井文具店', 領収書: '添付あり（2枚）', 支払方法: '現金', 精算希望: '9月給与に合算' },
    flow: [
      { role: '申請者', name: '鈴木 由紀', state: 'done', at: '2026-08-24T18:20', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-25T09:10', comment: '' },
      { role: '本部経理', name: '森下 尚美', state: 'done', at: '2026-08-26T14:30', comment: '9月給与にて精算します。' },
    ],
  },
  {
    id: 'q05', type: '小口現金', title: '小口現金 出納報告 2026年8月（第4週）',
    applicantId: 's01', facilityId: 'f1', submittedAt: '2026-08-24T19:00',
    amount: 18540, status: '申請中',
    detail: { 期間: '2026/08/17 - 2026/08/23', 前週繰越: '31,460円', 支出合計: '18,540円', 残高: '12,920円', 主な支出: 'おやつ代 8,900円 / 消耗品 5,240円 / 送迎ガソリン代 4,400円', 補充希望: '30,000円' },
    flow: [
      { role: '申請者', name: '佐藤 美咲', state: 'done', at: '2026-08-24T19:00', comment: '' },
      { role: '本部経理', name: '森下 尚美', state: 'now', at: '', comment: '' },
    ],
  },
  {
    id: 'q06', type: '備品購入申請', title: '送迎車用チャイルドシート 2台',
    applicantId: 's04', facilityId: 'f1', submittedAt: '2026-08-20T16:05',
    amount: 31600, status: '差戻し',
    detail: { 品目: 'ジュニアシート（学童用）', 数量: '2台', 単価: '15,800円', 希望納期: '2026-09-01', 理由: '新規契約児童の送迎に対応するため。', 購入先: 'カー用品センター大井' },
    flow: [
      { role: '申請者', name: '高橋 亮', state: 'done', at: '2026-08-20T16:05', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'rejected', at: '2026-08-21T10:40', comment: '相見積り（2社以上）の添付が必要です。カタログ抜粋も併せて再申請してください。' },
      { role: '本部', name: '大野 康弘', state: 'todo', at: '', comment: '' },
    ],
  },
  {
    id: 'q07', type: '有給申請', title: '有給休暇 2026/09/14（月）〜09/15（火）',
    applicantId: 's08', facilityId: 'f1', submittedAt: '2026-08-27T08:30',
    amount: null, status: '申請中',
    detail: { 取得日: '2026-09-14（月）〜 09-15（火）', 日数: '2.0日', 区分: '年次有給休暇', 残日数: '11.0日 → 9.0日', 理由: '家族の通院付き添い', 代替要員: '未調整（管理者へ相談中）' },
    flow: [
      { role: '申請者', name: '中村 大輔', state: 'done', at: '2026-08-27T08:30', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'now', at: '', comment: '' },
    ],
  },
  {
    id: 'q08', type: 'ヒヤリハット', title: '送迎車内でのシートベルト未装着',
    applicantId: 's06', facilityId: 'f1', submittedAt: '2026-08-19T17:10',
    amount: null, status: '承認済',
    detail: {
      発生日時: '2026-08-19 16:10',
      発生場所: '送迎車（ハイエース）車内',
      対象児童: '遠藤 陸（c04）',
      発生状況: '発車直後、後部座席の児童がシートベルトを外していることに同乗職員が気づき、直ちに停車して装着し直しました。',
      要因: '発車前の全席確認を運転者のみで行っていた。',
      対応: '停車のうえ装着を確認してから再発車。',
      再発防止: '発車前の指差し確認を「運転者＋同乗職員のダブルチェック」に変更。同乗職員がいない便は運転者が後部座席まで移動して確認する。',
      けがの有無: 'なし',
    },
    flow: [
      { role: '申請者', name: '渡辺 修', state: 'done', at: '2026-08-19T17:10', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-19T18:00', comment: '' },
      { role: '本部', name: '大野 康弘', state: 'done', at: '2026-08-20T11:20', comment: '運行マニュアルを改訂しました。' },
    ],
  },
  {
    id: 'q09', type: '備品購入申請', title: 'タブレット端末（学習支援用）3台',
    applicantId: 's09', facilityId: 'f2', submittedAt: '2026-08-22T15:00',
    amount: 147000, status: '申請中',
    detail: { 品目: 'タブレット端末 10インチ', 数量: '3台', 単価: '49,000円', 希望納期: '2026-09-20', 理由: '読み書きに困難のある児童の学習支援（読み上げ・音声入力）に使用するため。', 購入先: '法人向けIT商社' },
    flow: [
      { role: '申請者', name: '小林 恵', state: 'done', at: '2026-08-22T15:00', comment: '' },
      { role: '事業所管理者', name: '小林 恵', state: 'done', at: '2026-08-22T15:01', comment: '管理者兼務のため自動承認。' },
      { role: '本部', name: '大野 康弘', state: 'now', at: '', comment: '10万円超のため役員決裁が必要です。稟議書を準備中。' },
    ],
  },
  {
    id: 'q10', type: '立替精算', title: '研修会場までの交通費',
    applicantId: 's12', facilityId: 'f3', submittedAt: '2026-08-18T20:00',
    amount: 1840, status: '承認済',
    detail: { 立替日: '2026-08-18', 内訳: '川崎→新宿 往復 1,840円', 購入先: 'JR東日本', 領収書: 'IC利用明細を添付', 支払方法: '交通系IC', 精算希望: '9月給与に合算' },
    flow: [
      { role: '申請者', name: '松本 純子', state: 'done', at: '2026-08-18T20:00', comment: '' },
      { role: '本部経理', name: '森下 尚美', state: 'done', at: '2026-08-19T13:00', comment: '' },
    ],
  },
  {
    id: 'q11', type: '有給申請', title: '有給休暇 2026/08/31（月）',
    applicantId: 's05', facilityId: 'f1', submittedAt: '2026-08-21T09:15',
    amount: null, status: '承認済',
    detail: { 取得日: '2026-08-31（月）', 日数: '1.0日', 区分: '年次有給休暇', 残日数: '7.0日 → 6.0日', 理由: '私用のため', 代替要員: '伊藤 沙織の枠を鈴木 由紀がカバー' },
    flow: [
      { role: '申請者', name: '伊藤 沙織', state: 'done', at: '2026-08-21T09:15', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-21T11:00', comment: '' },
    ],
  },
  {
    id: 'q12', type: '小口現金', title: '小口現金 出納報告 2026年8月（第3週）',
    applicantId: 's01', facilityId: 'f1', submittedAt: '2026-08-17T18:40',
    amount: 22110, status: '承認済',
    detail: { 期間: '2026/08/10 - 2026/08/16', 前週繰越: '53,570円', 支出合計: '22,110円', 残高: '31,460円', 主な支出: 'おやつ代 9,600円 / 活動材料費 7,110円 / 送迎ガソリン代 5,400円', 補充希望: 'なし' },
    flow: [
      { role: '申請者', name: '佐藤 美咲', state: 'done', at: '2026-08-17T18:40', comment: '' },
      { role: '本部経理', name: '森下 尚美', state: 'done', at: '2026-08-18T10:20', comment: '' },
    ],
  },
  {
    id: 'q13', type: 'ヒヤリハット', title: 'おやつのアレルギー表示の確認漏れ',
    applicantId: 's05', facilityId: 'f1', submittedAt: '2026-08-13T17:00',
    amount: null, status: '承認済',
    detail: {
      発生日時: '2026-08-13 15:05',
      発生場所: '教室（おやつ時）',
      対象児童: '内田 澪（c03）',
      発生状況: '乳成分を含むおやつを配ろうとした際、別の職員が気づいて配膳前に止めました。誤食はありません。',
      要因: '新しく購入したおやつの原材料確認が配膳担当に共有されていなかった。',
      対応: '該当児童には代替おやつを提供。',
      再発防止: 'おやつのパッケージにアレルゲン表示シールを貼付し、配膳前に読み上げ確認を行う運用に変更。',
      けがの有無: 'なし',
    },
    flow: [
      { role: '申請者', name: '伊藤 沙織', state: 'done', at: '2026-08-13T17:00', comment: '' },
      { role: '事業所管理者', name: '佐藤 美咲', state: 'done', at: '2026-08-13T18:30', comment: '' },
      { role: '本部', name: '大野 康弘', state: 'done', at: '2026-08-14T09:40', comment: '全事業所へ横展開しました。' },
    ],
  },
  {
    id: 'q14', type: '備品購入申請', title: '空調服（送迎スタッフ用）4着',
    applicantId: 's06', facilityId: 'f1', submittedAt: '2026-08-27T10:15',
    amount: 39200, status: '下書き',
    detail: { 品目: '空調服（ファン・バッテリー付）', 数量: '4着', 単価: '9,800円', 希望納期: '2026-09-05', 理由: '夏季の送迎業務における熱中症対策。', 購入先: 'ワークウェア専門店' },
    flow: [{ role: '申請者', name: '渡辺 修', state: 'todo', at: '', comment: '' }],
  },
];

/* ============================================================
   通知（ダッシュボード用）
   ============================================================ */
export const notifications = [
  { id: 'n1', tone: 'danger', icon: 'alert', title: '個別支援計画の期限が近づいています', body: '工藤 蓮さんの計画期間が 8/31 で満了します（残り4日）。', to: '/documents', at: '2026-08-27T08:00' },
  { id: 'n2', tone: 'warn', icon: 'mail', title: '未読の保護者連絡が4件あります', body: '北村さん（2件）・杉本さん・清水さんからの連絡が未読です。', to: '/contacts', at: '2026-08-27T08:10' },
  { id: 'n3', tone: 'warn', icon: 'check', title: '承認待ちの申請が3件あります', body: '有給申請2件・備品購入申請1件が承認待ちです。', to: '/requests', at: '2026-08-27T09:25' },
  { id: 'n4', tone: 'info', icon: 'car', title: '車検期限が近い車両があります', body: 'シエンタ（品川501 か 56-78）の車検は 2026/11/08 です。', to: '/master', at: '2026-08-26T09:00' },
  { id: 'n5', tone: 'info', icon: 'doc', title: '実績記録票 8月分の締切は 9/10 です', body: '出欠の未確定が3件あります。月末までに確定してください。', to: '/attendance', at: '2026-08-25T17:00' },
];

/* ---------- 集計ヘルパー ---------- */
export function facilitySummary(facilityId, date) {
  const att = attendanceOn(facilityId, date);
  const present = att.filter((a) => a.status === '利用').length;
  const absent = att.filter((a) => a.status !== '利用' && a.status !== '未入力').length;
  const fac = facilities.find((f) => f.id === facilityId);
  const trips = initialTrips.filter((t) => t.facilityId === facilityId && t.date === date);
  const recorded = trips.reduce((n, t) => n + t.stops.filter((s) => s.recordedAt).length, 0);
  const totalStops = trips.reduce((n, t) => n + t.stops.length, 0);
  return {
    facility: fac,
    planned: att.length,
    present,
    absent,
    capacity: fac.capacity,
    usage: fac.capacity ? Math.round((present / fac.capacity) * 100) : 0,
    trips: trips.length,
    recorded,
    totalStops,
    staffing: staffingCheck(facilityId, date, present),
  };
}

export const allFacilityIds = facilities.map((f) => f.id);
