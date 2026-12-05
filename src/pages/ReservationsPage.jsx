import { useMemo, useState } from 'react';
import { TODAY, childById, childrenOfFacility } from '../data/master.js';
import { RESERVATION_STATUS, isOpenDay, isSchoolHoliday } from '../data/records.js';
import {
  addMonths, calendarGrid, fmtDateTime, fmtMD, fmtMonth, monthDates, startOfMonth, WD,
} from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, Empty, Modal, Note, PageHead, Seg, Stat, Tabs,
} from '../components/ui.jsx';

export default function ReservationsPage() {
  const app = useApp();
  const [tab, setTab] = useState('calendar');
  const [month, setMonth] = useState(startOfMonth(TODAY));
  const [selectedDate, setSelectedDate] = useState(TODAY);
  const fid = app.facility.id;
  const capacity = app.facility.capacity;

  const monthAll = useMemo(() => {
    const first = startOfMonth(month);
    const last = monthDates(month).slice(-1)[0];
    return app.getReservationsInRange(fid, first, last);
  }, [app, fid, month]);

  const byDate = useMemo(() => {
    const m = {};
    monthAll.forEach((r) => {
      (m[r.date] ??= []).push(r);
    });
    return m;
  }, [monthAll]);

  const pending = monthAll.filter((r) => r.status === '申請中' || r.status === 'キャンセル待ち');

  return (
    <div>
      <PageHead
        title="予約管理"
        lead="契約曜日をもとにした利用予約と、追加利用の申請・キャンセル待ちを管理します。"
      >
        <button type="button" className="btn btn-primary" onClick={() => app.toast('予約登録フォームを開きます（デモ）')}>
          <Icon name="plus" size={15} />
          予約を追加
        </button>
      </PageHead>

      <div className="grid grid-4">
        <Stat
          label={`${fmtMonth(month)}の予約`}
          value={monthAll.filter((r) => r.status === '確定').length}
          unit="件"
          note="確定している利用予約"
        />
        <Stat
          label="承認待ちの申請"
          value={monthAll.filter((r) => r.status === '申請中').length}
          unit="件"
          tone="warn"
          note="保護者からの追加利用希望"
        />
        <Stat
          label="キャンセル待ち"
          value={monthAll.filter((r) => r.status === 'キャンセル待ち').length}
          unit="件"
          tone="info"
          note="定員に空きが出れば繰上げ"
        />
        <Stat
          label="定員超過日"
          value={
            Object.entries(byDate).filter(
              ([d, rs]) => isOpenDay(d) && rs.filter((r) => r.status === '確定').length > capacity,
            ).length
          }
          unit="日"
          tone="danger"
          note={`定員 ${capacity}名`}
        />
      </div>

      <div className="mt-16">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'calendar', label: '月間カレンダー', icon: 'calendar' },
            { key: 'requests', label: '申請・キャンセル待ち', icon: 'inbox', count: pending.length || undefined },
          ]}
        />
      </div>

      {tab === 'calendar' ? (
        <CalendarView
          month={month}
          setMonth={setMonth}
          byDate={byDate}
          capacity={capacity}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          fid={fid}
        />
      ) : (
        <RequestView list={pending} capacity={capacity} byDate={byDate} />
      )}
    </div>
  );
}

/* ============================================================
   月間カレンダー
   ============================================================ */
function CalendarView({ month, setMonth, byDate, capacity, selectedDate, setSelectedDate, fid }) {
  const app = useApp();
  const cells = useMemo(() => calendarGrid(month), [month]);
  const dayList = (byDate[selectedDate] ?? []).slice().sort((a, b) => {
    const order = { 確定: 0, 申請中: 1, キャンセル待ち: 2, 取消: 3 };
    return order[a.status] - order[b.status];
  });
  const confirmed = dayList.filter((r) => r.status === '確定');
  const canEdit = app.session.role !== 'hq';

  return (
    <div className="col gap-16">
      <div className="toolbar">
        <div className="datenav">
          <button type="button" className="btn btn-default btn-icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="前月">
            <Icon name="chevron_left" size={15} />
          </button>
          <span className="cur">{fmtMonth(month)}</span>
          <button type="button" className="btn btn-default btn-icon" onClick={() => setMonth(addMonths(month, 1))} aria-label="翌月">
            <Icon name="chevron_right" size={15} />
          </button>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMonth(startOfMonth(TODAY))}>
          今月
        </button>
        <span className="sep" />
        <span className="row gap-8 small muted">
          <span className="row gap-4">
            <span className="cal-pip on" />確定
          </span>
          <span className="row gap-4">
            <span className="cal-pip pend" />申請中
          </span>
          <span className="row gap-4">
            <span className="cal-pip" />空き
          </span>
        </span>
        <div className="grow" />
        <span className="small muted">定員 {capacity}名／日</span>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', alignItems: 'start' }}>
        <Card tight>
          <div className="cal">
            {WD.map((w, i) => (
              <div key={w} className={`cal-head${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}`}>
                {w}
              </div>
            ))}
            {cells.map(({ date, inMonth }) => {
              const rs = byDate[date] ?? [];
              const conf = rs.filter((r) => r.status === '確定').length;
              const pend = rs.filter((r) => r.status === '申請中').length;
              const closed = !isOpenDay(date);
              const w = new Date(`${date}T12:00:00`).getDay();
              const over = conf > capacity;
              return (
                <div
                  key={date}
                  className={[
                    'cal-cell',
                    !inMonth && 'out',
                    closed && inMonth && 'closed',
                    date === TODAY && 'today',
                    date === selectedDate && inMonth && !closed && 'on',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => inMonth && !closed && setSelectedDate(date)}
                >
                  <div className="row-between">
                    <span className={`cal-day${w === 0 ? ' sun' : w === 6 ? ' sat' : ''}`}>
                      {Number(date.slice(8))}
                    </span>
                    {inMonth && isSchoolHoliday(date) && !closed && (
                      <span className="tiny" style={{ color: 'var(--info)' }}>休</span>
                    )}
                  </div>
                  {inMonth && !closed && (
                    <>
                      <div className="cal-count">
                        {conf}/{capacity}
                        {pend > 0 && <span style={{ color: 'var(--warn)' }}> +{pend}</span>}
                      </div>
                      <div className="cal-fill">
                        {Array.from({ length: capacity }, (_, i) => (
                          <span key={i} className={`cal-pip${i < conf ? ' on' : ''}`} />
                        ))}
                        {Array.from({ length: pend }, (_, i) => (
                          <span key={`p${i}`} className="cal-pip pend" />
                        ))}
                      </div>
                      {over && (
                        <span className="cal-over">
                          <Icon name="alert" size={13} style={{ color: 'var(--danger)' }} />
                        </span>
                      )}
                    </>
                  )}
                  {inMonth && closed && <div className="tiny muted">休所</div>}
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          title={fmtMD(selectedDate)}
          sub={`確定 ${confirmed.length}名 ／ 定員 ${capacity}名`}
          tight
          actions={
            confirmed.length > capacity ? (
              <Badge tone="danger">定員超過</Badge>
            ) : confirmed.length === capacity ? (
              <Badge tone="warn">満員</Badge>
            ) : (
              <Badge tone="ok">残 {capacity - confirmed.length}名</Badge>
            )
          }
        >
          <div style={{ maxHeight: 560, overflowY: 'auto' }}>
            {dayList.map((r) => {
              const c = childById(r.childId);
              const st = RESERVATION_STATUS[r.status];
              return (
                <div key={r.id} className="list-row">
                  <Avatar text={c?.initials ?? '?'} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="small strong">{c?.name}</span>
                    {r.extra && <Badge tone="info">追加</Badge>}
                    <br />
                    <span className="tiny muted">
                      {c?.grade}
                      {r.transportGo && ' ・往'}
                      {r.transportBack && '・復'}
                      {r.note && ` ・${r.note}`}
                    </span>
                  </span>
                  <span className="col gap-4" style={{ alignItems: 'flex-end' }}>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {canEdit && r.status === '申請中' && (
                      <span className="row gap-4">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            app.editReservation(r.id, { status: '確定' });
                            app.toast(`${c?.name}さんの予約を承認しました`);
                          }}
                        >
                          承認
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => {
                            app.editReservation(r.id, { status: '取消' });
                            app.toast('申請を却下しました', 'warn');
                          }}
                        >
                          却下
                        </button>
                      </span>
                    )}
                    {canEdit && r.status === '確定' && r.date >= TODAY && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          app.editReservation(r.id, { status: '取消' });
                          app.toast('予約を取り消しました', 'warn');
                        }}
                      >
                        取消
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
            {dayList.length === 0 && <Empty icon="calendar" title="この日の予約はありません" />}
          </div>
        </Card>
      </div>

      <Card title="児童ごとの当月利用予定" tight sub={`${fmtMonth(month)}`}>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>児童</th>
                <th>契約曜日</th>
                <th className="num">契約日数</th>
                <th className="num">当月確定</th>
                <th className="num">追加申請</th>
                <th className="num">支給量</th>
                <th>送迎</th>
              </tr>
            </thead>
            <tbody>
              {childrenOfFacility(fid).map((c) => {
                const mine = Object.values(byDate)
                  .flat()
                  .filter((r) => r.childId === c.id);
                const conf = mine.filter((r) => r.status === '確定').length;
                const pend = mine.filter((r) => r.status === '申請中').length;
                return (
                  <tr key={c.id}>
                    <td>
                      <span className="row gap-8">
                        <Avatar text={c.initials} size="sm" />
                        <span className="strong">{c.name}</span>
                      </span>
                    </td>
                    <td className="small">{c.weekdays.map((w) => WD[w]).join('・')}</td>
                    <td className="num">{c.contractDays}</td>
                    <td className="num strong">{conf}</td>
                    <td className="num">{pend || '—'}</td>
                    <td className="num muted">{c.shikyuryo}</td>
                    <td className="small">
                      {[c.transport.go && '往', c.transport.back && '復'].filter(Boolean).join('・') || 'なし'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   申請・キャンセル待ち
   ============================================================ */
function RequestView({ list, capacity, byDate }) {
  const app = useApp();
  const [kind, setKind] = useState('all');
  const [detail, setDetail] = useState(null);
  const canEdit = app.session.role !== 'hq';

  const shown = list
    .filter((r) => kind === 'all' || r.status === kind)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="col gap-16">
      <div className="toolbar">
        <Seg
          value={kind}
          onChange={setKind}
          items={[
            { key: 'all', label: 'すべて' },
            { key: '申請中', label: '申請中' },
            { key: 'キャンセル待ち', label: 'キャンセル待ち' },
          ]}
        />
        <div className="grow" />
        <span className="small muted">{shown.length}件</span>
      </div>

      <Note icon="info">
        追加利用の申請は、その日の確定人数が定員に達していなければ承認できます。
        定員に達している場合はキャンセル待ちとして登録されます。
      </Note>

      <Card title="申請一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>希望日</th>
                <th>児童</th>
                <th>区分</th>
                <th>申請者</th>
                <th>申請日時</th>
                <th className="num">当日の空き</th>
                <th>備考</th>
                <th className="col-narrow">操作</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const c = childById(r.childId);
                const conf = (byDate[r.date] ?? []).filter((x) => x.status === '確定').length;
                const left = capacity - conf;
                return (
                  <tr key={r.id} className="clickable" onClick={() => setDetail(r)}>
                    <td className="strong nowrap">{fmtMD(r.date)}</td>
                    <td>
                      <span className="row gap-8">
                        <Avatar text={c?.initials ?? '?'} size="sm" />
                        <span>{c?.name}</span>
                      </span>
                    </td>
                    <td>
                      <Badge tone={RESERVATION_STATUS[r.status].tone}>{r.status}</Badge>
                    </td>
                    <td className="small">{r.requestedBy}</td>
                    <td className="small muted nowrap">{fmtDateTime(r.requestedAt)}</td>
                    <td className="num">
                      <span className={left <= 0 ? 'strong' : ''} style={left <= 0 ? { color: 'var(--danger)' } : undefined}>
                        {left}名
                      </span>
                    </td>
                    <td className="small muted truncate" style={{ maxWidth: 200 }}>
                      {r.note || '—'}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {canEdit ? (
                        <span className="row gap-4">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={left <= 0}
                            title={left <= 0 ? '定員に空きがありません' : ''}
                            onClick={() => {
                              app.editReservation(r.id, { status: '確定' });
                              app.toast(`${c?.name}さんの予約を確定しました`);
                            }}
                          >
                            承認
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              app.editReservation(r.id, { status: '取消' });
                              app.toast('申請を却下しました', 'warn');
                            }}
                          >
                            却下
                          </button>
                        </span>
                      ) : (
                        <span className="tiny muted">閲覧のみ</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length === 0 && <Empty icon="check" title="対応が必要な申請はありません" />}
        </div>
      </Card>

      {detail && (
        <Modal title="予約申請の詳細" size="narrow" onClose={() => setDetail(null)}>
          <div className="col gap-12">
            <div className="row gap-12">
              <Avatar text={childById(detail.childId)?.initials ?? '?'} size="lg" />
              <div>
                <div className="strong">{childById(detail.childId)?.name}</div>
                <div className="tiny muted">
                  {childById(detail.childId)?.grade} ／ {childById(detail.childId)?.school}
                </div>
              </div>
            </div>
            <dl className="dl">
              <dt>希望日</dt>
              <dd>{fmtMD(detail.date)}</dd>
              <dt>状態</dt>
              <dd>
                <Badge tone={RESERVATION_STATUS[detail.status].tone}>{detail.status}</Badge>
              </dd>
              <dt>申請者</dt>
              <dd>{detail.requestedBy}</dd>
              <dt>申請日時</dt>
              <dd>{fmtDateTime(detail.requestedAt)}</dd>
              <dt>送迎</dt>
              <dd>
                {[detail.transportGo && '行き', detail.transportBack && '帰り']
                  .filter(Boolean)
                  .join('・') || 'なし'}
              </dd>
              <dt>備考</dt>
              <dd>{detail.note || '—'}</dd>
            </dl>
          </div>
        </Modal>
      )}
    </div>
  );
}
