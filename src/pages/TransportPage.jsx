import { useMemo, useState } from 'react';
import {
  TODAY, childById, staffById, staffOfFacility, vehicleById, vehicles,
} from '../data/master.js';
import { NOW, eventOf, legOf, tripLabel } from '../data/records.js';
import { addDays, fmtMD } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import { TripComposer } from '../components/TripComposer.jsx';
import { Badge, Card, Empty, Note, PageHead, Seg, Stat, Tabs } from '../components/ui.jsx';

export default function TransportPage() {
  const app = useApp();
  const [tab, setTab] = useState('table');
  const [date, setDate] = useState(TODAY);
  const fid = app.facility.id;

  const trips = useMemo(
    () =>
      app.trips
        .filter((t) => t.facilityId === fid && t.date === date)
        .sort((a, b) => {
          if (a.direction !== b.direction) return a.direction === 'go' ? -1 : 1;
          if (a.departAt !== b.departAt) return a.departAt.localeCompare(b.departAt);
          return (staffById(a.driverId)?.kana ?? '').localeCompare(staffById(b.driverId)?.kana ?? '');
        }),
    [app.trips, fid, date],
  );

  // その日に利用予定のある児童と、送迎が必要な児童（出欠の予定から算出）
  const attending = useMemo(
    () => app.getAttendance(fid, date).filter((a) => a.status !== '欠席' && a.status !== '欠席時対応'),
    [app, fid, date],
  );

  const dayChildren = useMemo(
    () => attending.map((a) => childById(a.childId)).filter(Boolean),
    [attending],
  );

  const expected = useMemo(
    () => ({
      go: attending.filter((a) => a.transportGo).map((a) => a.childId),
      back: attending.filter((a) => a.transportBack).map((a) => a.childId),
    }),
    [attending],
  );

  return (
    <div>
      <PageHead
        title="送迎管理"
        lead="一覧表で当日の乗降を記録し、便編成の画面で車両・運転者・乗車順を組み立てます。迎え便は乗車、送り便は降車を記録します。"
      />

      <div className="toolbar">
        <div className="datenav">
          <button type="button" className="btn btn-default btn-icon" onClick={() => setDate(addDays(date, -1))} aria-label="前日">
            <Icon name="chevron_left" size={15} />
          </button>
          <span className="cur">
            {fmtMD(date)}
            {date === TODAY && <span className="tag">本日</span>}
          </span>
          <button type="button" className="btn btn-default btn-icon" onClick={() => setDate(addDays(date, 1))} aria-label="翌日">
            <Icon name="chevron_right" size={15} />
          </button>
        </div>
        <input
          type="date"
          className="input-sm w-auto"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDate(TODAY)}>
          本日
        </button>
        <div className="grow" />
        <span className="small muted">{app.facility.name}</span>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'table', label: '一覧表・乗降記録', icon: 'check_square', count: trips.reduce((n, t) => n + t.stops.length, 0) },
          { key: 'compose', label: '便編成', icon: 'route', count: trips.length },
        ]}
      />

      {tab === 'table' ? (
        <TableView trips={trips} date={date} />
      ) : (
        <ComposeView
          fid={fid}
          date={date}
          trips={trips}
          dayChildren={dayChildren}
          expected={expected}
        />
      )}
    </div>
  );
}

/* ============================================================
   便編成
   迎え／送りでキャンバスを分け、上のタブで切り替える
   ============================================================ */
function ComposeView({ fid, date, trips, dayChildren, expected }) {
  const app = useApp();
  const [direction, setDirection] = useState('go');
  const readOnly = app.session.role === 'hq';

  const scoped = useMemo(
    () => trips.filter((t) => t.direction === direction),
    [trips, direction],
  );

  return (
    <div className="col gap-12">
      <Tabs
        value={direction}
        onChange={setDirection}
        items={[
          {
            key: 'go',
            label: '迎えのキャンバス',
            icon: 'car',
            count: trips.filter((t) => t.direction === 'go').length || undefined,
          },
          {
            key: 'back',
            label: '送りのキャンバス',
            icon: 'home',
            count: trips.filter((t) => t.direction === 'back').length || undefined,
          },
        ]}
      />

      <TripComposer
        key={`${fid}-${date}-${direction}`}
        facilityId={fid}
        date={date}
        direction={direction}
        trips={scoped}
        dayChildren={dayChildren}
        expected={expected}
        readOnly={readOnly}
        onApply={(composition) => {
          app.applyTripComposition(date, fid, direction, composition);
          app.toast(`${direction === 'go' ? '迎え' : '送り'}の編成を保存しました`);
        }}
      />
    </div>
  );
}

/* ============================================================
   一覧表・乗降記録
   迎え便は「乗車」、送り便は「降車」を記録する
   ============================================================ */
function TableView({ trips, date }) {
  const app = useApp();
  const [dir, setDir] = useState('all');
  const [editKey, setEditKey] = useState(null); // 編集中の行 `${tripId}|${childId}`
  const [draft, setDraft] = useState(null);
  const canRecord = app.session.role !== 'hq';

  const fid = app.facility.id;
  const members = useMemo(() => staffOfFacility(fid), [fid]);
  const drivers = useMemo(() => members.filter((m) => m.canDrive), [members]);
  const facilityVehicles = useMemo(() => vehicles.filter((v) => v.facilityId === fid), [fid]);

  const startEdit = (trip, stop) => {
    setEditKey(`${trip.id}|${stop.childId}`);
    setDraft({
      tripId: trip.id,
      childId: stop.childId,
      eta: stop.eta ?? '',
      place: stop.place ?? '',
      recordedAt: stop.recordedAt ?? '',
      driverId: trip.driverId,
      vehicleId: trip.vehicleId,
      escortId: trip.escortIds?.[0] ?? '',
    });
  };

  const saveEdit = () => {
    if (!draft) return;
    const trip = trips.find((t) => t.id === draft.tripId);
    const stop = trip?.stops.find((x) => x.childId === draft.childId);
    if (!trip || !stop) {
      setEditKey(null);
      return;
    }

    // 停留所（この行だけ）
    app.updateStop(trip.id, stop.childId, { eta: draft.eta, place: draft.place });
    if (draft.recordedAt !== stop.recordedAt) {
      app.recordStop(trip.id, stop.childId, draft.recordedAt);
    }

    // 便（同じ便の全行に効く）
    const escortIds = draft.escortId ? [draft.escortId] : [];
    const tripChanged =
      draft.driverId !== trip.driverId ||
      draft.vehicleId !== trip.vehicleId ||
      escortIds.join() !== (trip.escortIds ?? []).join();
    if (tripChanged) {
      app.updateTrip(trip.id, {
        driverId: draft.driverId,
        vehicleId: draft.vehicleId,
        escortIds,
      });
    }

    setEditKey(null);
    const name = childById(stop.childId)?.name ?? stop.childId;
    app.toast(
      tripChanged
        ? `${name}さんの行を保存しました（運転者・車両・同乗者はこの便の全員に反映されます）`
        : `${name}さんの行を保存しました`,
    );
  };

  const shown = trips.filter((t) => dir === 'all' || t.direction === dir);
  const rows = shown.flatMap((t) => t.stops.map((s, i) => ({ trip: t, stop: s, order: i + 1 })));

  const recorded = rows.filter((r) => r.stop.recordedAt).length;
  const goRows = trips.filter((t) => t.direction === 'go').flatMap((t) => t.stops);
  const backRows = trips.filter((t) => t.direction === 'back').flatMap((t) => t.stops);

  const recordAllOfTrip = (trip) => {
    trip.stops.forEach((s) => {
      if (!s.recordedAt) app.recordStop(trip.id, s.childId, NOW);
    });
    app.toast(`${tripLabel(trip)}の${eventOf(trip.direction)}をまとめて記録しました`);
  };

  if (!trips.length) {
    return (
      <Card>
        <Empty
          icon="car"
          title={`${fmtMD(date)}の送迎便は登録されていません`}
          body="「便編成」タブから便を作成してください。"
        />
      </Card>
    );
  }

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat
          label="記録済み"
          value={recorded}
          unit={`/ ${rows.length}名`}
          note="迎えは乗車、送りは降車を記録します"
        />
        <Stat
          label="迎え便"
          value={trips.filter((t) => t.direction === 'go').length}
          unit="便"
          tone="info"
          note={`対象 ${goRows.length}名 ／ 乗車済 ${goRows.filter((s) => s.recordedAt).length}名`}
        />
        <Stat
          label="送り便"
          value={trips.filter((t) => t.direction === 'back').length}
          unit="便"
          tone="warn"
          note={`対象 ${backRows.length}名 ／ 降車済 ${backRows.filter((s) => s.recordedAt).length}名`}
        />
        <Stat
          label="未記録"
          value={rows.length - recorded}
          unit="名"
          tone={rows.length - recorded ? 'danger' : ''}
          note={date === TODAY ? `${NOW} 現在` : ''}
        />
      </div>

      <Note icon="info">
        <strong>迎え便は乗車、送り便は降車</strong>を記録します。ボタンを押すとその時点の時刻が入ります。
        記録した時刻はそのままでは変更できません。行末の「編集」ボタンを押すと、その行の内容を直接
        書き換えられます（記録時刻の変更・削除もここから行います）。
      </Note>

      <Card
        title="乗降記録一覧"
        sub={`${fmtMD(date)} ／ ${rows.length}件（迎え＝乗車／送り＝降車）`}
        tight
        actions={
          <>
            <Seg
              value={dir}
              onChange={setDir}
              items={[
                { key: 'all', label: 'すべて' },
                { key: 'go', label: '迎え' },
                { key: 'back', label: '送り' },
              ]}
            />
            <button
              type="button"
              className="btn btn-default btn-sm"
              onClick={() => app.toast('乗車記録を印刷しました（デモ）')}
            >
              <Icon name="print" size={14} />
              印刷
            </button>
          </>
        }
      >
        <div className="table-wrap">
          <table className="tbl rec-tbl">
            <thead>
              <tr>
                <th className="col-dir">区分</th>
                <th className="col-child">児童</th>
                <th>予定</th>
                <th>乗降場所</th>
                <th style={{ width: 152 }}>乗車 / 降車</th>
                <th>運転者</th>
                <th>車両</th>
                <th className="col-narrow">順</th>
                <th>同乗者</th>
                <th className="col-narrow">編集</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ trip, stop, order }) => {
                const c = childById(stop.childId);
                const v = vehicleById(trip.vehicleId);
                const ev = eventOf(trip.direction);
                const leg = legOf(trip, trips);
                const key = `${trip.id}|${stop.childId}`;
                const editing = editKey === key;

                return (
                  <tr key={key} className={editing ? 'editing' : ''}>
                    <td className="col-dir">
                      <Badge tone={trip.direction === 'go' ? 'info' : 'warn'}>
                        {trip.direction === 'go' ? '迎' : '送'}
                      </Badge>
                    </td>

                    <td className="col-child">
                      <span className="strong">{c?.name ?? stop.childId}</span>
                      <br />
                      <span className="tiny muted">{c?.grade}</span>
                    </td>

                    <td>
                      {editing ? (
                        <input
                          type="time"
                          className="input-sm time-input"
                          value={draft.eta}
                          onChange={(e) => setDraft({ ...draft, eta: e.target.value })}
                        />
                      ) : (
                        <span className="mono small muted">{stop.eta || '—'}</span>
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <input
                          type="text"
                          className="input-sm"
                          style={{ minWidth: 190 }}
                          value={draft.place}
                          placeholder={trip.direction === 'go' ? '乗車場所' : '降車場所'}
                          onChange={(e) => setDraft({ ...draft, place: e.target.value })}
                        />
                      ) : (
                        <span className="small">{stop.place || '—'}</span>
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <span className="row gap-4">
                          <input
                            type="time"
                            className="input-sm time-input"
                            value={draft.recordedAt}
                            onChange={(e) => setDraft({ ...draft, recordedAt: e.target.value })}
                          />
                          {draft.recordedAt && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              title={`${ev}の記録を削除`}
                              onClick={() => setDraft({ ...draft, recordedAt: '' })}
                            >
                              <Icon name="trash" size={13} />
                            </button>
                          )}
                        </span>
                      ) : stop.recordedAt ? (
                        <span className="rec-time">{stop.recordedAt}</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!canRecord}
                          onClick={() => app.recordStop(trip.id, stop.childId, NOW)}
                        >
                          <Icon name="seat" size={13} />
                          {ev}を記録
                        </button>
                      )}
                    </td>

                    <td className="small nowrap">
                      {editing ? (
                        <select
                          className="input-sm"
                          value={draft.driverId}
                          onChange={(e) => setDraft({ ...draft, driverId: e.target.value })}
                        >
                          {drivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <>
                          {staffById(trip.driverId)?.name ?? '—'}
                          {leg > 0 && (
                            <>
                              <br />
                              <span className="tiny muted">{leg}台目</span>
                            </>
                          )}
                        </>
                      )}
                    </td>

                    <td className="small nowrap">
                      {editing ? (
                        <select
                          className="input-sm"
                          value={draft.vehicleId}
                          onChange={(e) => setDraft({ ...draft, vehicleId: e.target.value })}
                        >
                          {facilityVehicles.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}（{x.seats}人乗）
                            </option>
                          ))}
                        </select>
                      ) : (
                        <>
                          {v?.name}
                          <br />
                          <span className="tiny muted">出発 {trip.departAt}</span>
                        </>
                      )}
                    </td>

                    <td className="center">
                      <span className="stop-order">{order}</span>
                    </td>

                    <td className="small muted nowrap">
                      {editing ? (
                        <select
                          className="input-sm"
                          value={draft.escortId}
                          onChange={(e) => setDraft({ ...draft, escortId: e.target.value })}
                        >
                          <option value="">同乗者なし</option>
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        trip.escortIds.map((id) => staffById(id)?.name).join('・') || '—'
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <span className="row gap-4 nowrap">
                          <button type="button" className="btn btn-primary btn-sm" onClick={saveEdit}>
                            保存
                          </button>
                          <button
                            type="button"
                            className="btn btn-default btn-sm"
                            onClick={() => setEditKey(null)}
                          >
                            取消
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-default btn-sm"
                          disabled={!canRecord}
                          onClick={() => startEdit(trip, stop)}
                        >
                          <Icon name="edit" size={12} />
                          編集
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ---- 便ごとのカード ---- */}
      <div className="trip-grid">
        {shown.map((t) => {
          const v = vehicleById(t.vehicleId);
          const ev = eventOf(t.direction);
          const b = t.stops.filter((s) => s.recordedAt).length;
          return (
            <div key={t.id} className={`card trip-card${t.direction === 'back' ? ' back' : ''}`}>
              <div className="card-head">
                <div>
                  <h2>
                    {tripLabel(t)}{' '}
                    <Badge tone={t.direction === 'go' ? 'info' : 'warn'}>
                      {t.direction === 'go' ? '迎え' : '送り'}
                    </Badge>
                    {legOf(t, trips) > 0 && (
                      <>
                        {' '}
                        <Badge tone="muted">{legOf(t, trips)}台目</Badge>
                      </>
                    )}
                  </h2>
                  <div className="trip-head-meta mt-4">
                    <span>
                      <Icon name="car" size={12} /> {v?.plate}
                    </span>
                    <span>出発 {t.departAt}</span>
                    {t.escortIds.length > 0 && (
                      <span>同乗 {t.escortIds.map((id) => staffById(id)?.name).join('・')}</span>
                    )}
                  </div>
                </div>
                <div className="row gap-8">
                  <Badge tone={b === t.stops.length ? 'ok' : 'warn'}>
                    {b}/{t.stops.length}
                  </Badge>
                  {canRecord && b < t.stops.length && (
                    <button
                      type="button"
                      className="btn btn-default btn-sm"
                      onClick={() => recordAllOfTrip(t)}
                    >
                      全員{ev}
                    </button>
                  )}
                </div>
              </div>
              <ul className="list">
                {t.stops.map((s, i) => {
                  const c = childById(s.childId);
                  return (
                    <li
                      key={s.childId}
                      className={`stop-row${s.recordedAt ? ' recorded' : ''}`}
                    >
                      <span className="stop-order">{i + 1}</span>
                      <span className="grow">
                        <span className="small strong">{c?.name}</span>
                        <br />
                        <span className="tiny muted">{s.place}</span>
                      </span>
                      {s.recordedAt ? (
                        <span className="mono tiny" style={{ color: 'var(--ok)' }}>
                          {s.recordedAt} {ev}
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-default btn-sm"
                          disabled={!canRecord}
                          onClick={() => app.recordStop(t.id, s.childId, NOW)}
                        >
                          {ev}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

    </div>
  );
}
