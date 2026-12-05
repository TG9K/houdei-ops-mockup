import { useMemo, useState } from 'react';
import { TODAY, staffById, staffOfFacility } from '../data/master.js';
import {
  SHIFT_PATTERNS, isOpenDay, shiftsOfMonth, staffingCheck, timeclockOfMonth,
} from '../data/records.js';
import {
  addMonths, fmtDuration, fmtMD, fmtMonth, monthDates, startOfMonth, toMin, WD,
} from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Bar, Card, Empty, Note, PageHead, Stat, Tabs,
} from '../components/ui.jsx';

export default function StaffingPage() {
  const app = useApp();
  const [tab, setTab] = useState('shift');
  const [month, setMonth] = useState(startOfMonth(TODAY));
  const fid = app.facility.id;

  const members = staffOfFacility(fid);
  const dates = useMemo(() => monthDates(month), [month]);
  const shifts = useMemo(() => shiftsOfMonth(fid, month), [fid, month]);
  const clocks = useMemo(() => timeclockOfMonth(fid, month), [fid, month]);

  return (
    <div>
      <PageHead
        title="体制管理"
        lead="出勤予定（シフト）と勤務記録、人員配置基準の充足状況を管理します。"
      >
        <button type="button" className="btn btn-default" onClick={() => app.toast('シフト表を書き出しました（デモ）')}>
          <Icon name="download" size={15} />
          シフト表を出力
        </button>
      </PageHead>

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
        <div className="grow" />
        <span className="small muted">
          {app.facility.name} ／ 在籍 {members.length}名
        </span>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'shift', label: '出勤予定（シフト）', icon: 'calendar' },
          { key: 'clock', label: '勤務記録', icon: 'clock' },
          { key: 'check', label: '人員配置基準', icon: 'users' },
        ]}
      />

      {tab === 'shift' && <ShiftView members={members} dates={dates} shifts={shifts} month={month} />}
      {tab === 'clock' && <ClockView members={members} clocks={clocks} month={month} />}
      {tab === 'check' && <CheckView dates={dates} fid={fid} />}
    </div>
  );
}

/* ============================================================
   シフト表
   ============================================================ */
function ShiftView({ members, dates, shifts, month }) {
  const map = useMemo(() => {
    const m = {};
    shifts.forEach((s) => {
      (m[s.staffId] ??= {})[s.date] = s.pattern;
    });
    return m;
  }, [shifts]);

  const workDays = (sid) =>
    dates.filter((d) => !['休', '有休'].includes(map[sid]?.[d])).length;

  const workMinutes = (sid) =>
    dates.reduce((n, d) => {
      const p = SHIFT_PATTERNS[map[sid]?.[d] ?? '休'];
      return n + (p.start ? toMin(p.end) - toMin(p.start) - p.break : 0);
    }, 0);

  // 常勤換算（40時間/週 = 173.3時間/月 とみなす簡易計算）
  const FTE_BASE = 173.3 * 60;
  const totalFte = members.reduce((n, m) => n + workMinutes(m.id) / FTE_BASE, 0);

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat
          label="常勤換算（当月）"
          value={totalFte.toFixed(1)}
          unit="人"
          note="1人＝週40時間として換算"
        />
        <Stat
          label="有給取得予定"
          value={shifts.filter((s) => s.pattern === '有休').length}
          unit="日"
          tone="info"
          note="当月のシフト上の有給"
        />
        <Stat
          label="研修予定"
          value={shifts.filter((s) => s.pattern === '研修').length}
          unit="日"
          note="外部・内部研修"
        />
        <Stat
          label="シフト希望 未提出"
          value={3}
          unit="名"
          tone="warn"
          note="田中・伊藤・山本（8/31期限）"
        />
      </div>

      <Note icon="info">
        シフトは決定論的に生成したサンプルです。セルをクリックすると勤務区分を切り替える想定です。
      </Note>

      <Card title={`出勤予定表 ${fmtMonth(month)}`} tight>
        <div className="table-wrap">
          <table className="tbl shift-tbl">
            <thead>
              <tr>
                <th className="sticky-col name-col">職員</th>
                {dates.map((d) => {
                  const w = new Date(`${d}T12:00:00`).getDay();
                  return (
                    <th
                      key={d}
                      style={{ width: 26, color: w === 0 ? 'var(--danger)' : w === 6 ? 'var(--info)' : undefined }}
                    >
                      {Number(d.slice(8))}
                      <br />
                      <span className="tiny">{WD[w]}</span>
                    </th>
                  );
                })}
                <th className="num">出勤</th>
                <th className="num">実働</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="sticky-col name-col">
                    <span className="row gap-8">
                      <Avatar text={m.initials} size="sm" />
                      <span>
                        <span className="strong small">{m.name}</span>
                        <br />
                        <span className="tiny muted">{m.employment}</span>
                      </span>
                    </span>
                  </td>
                  {dates.map((d) => {
                    const p = map[m.id]?.[d] ?? '休';
                    const tone = SHIFT_PATTERNS[p].tone;
                    return (
                      <td key={d} title={`${fmtMD(d)} ${p}`}>
                        <span className={`shift-cell ${tone}`}>
                          {p === '休' ? '' : p.slice(0, 2)}
                        </span>
                      </td>
                    );
                  })}
                  <td className="num strong">{workDays(m.id)}</td>
                  <td className="num small">{fmtDuration(workMinutes(m.id))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="sticky-col name-col">配置人数</td>
                {dates.map((d) => {
                  const n = members.filter((m) => !['休', '有休'].includes(map[m.id]?.[d])).length;
                  const short = isOpenDay(d) && n < 2;
                  return (
                    <td key={d} style={short ? { color: 'var(--danger)' } : undefined}>
                      {isOpenDay(d) ? n : '—'}
                    </td>
                  );
                })}
                <td />
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card title="勤務区分の凡例">
        <div className="row gap-16 wrap">
          {Object.entries(SHIFT_PATTERNS).map(([k, v]) => (
            <span key={k} className="row gap-8">
              <span className={`shift-cell ${v.tone}`} style={{ width: 34, textAlign: 'center' }}>
                {k.slice(0, 2)}
              </span>
              <span className="small">
                {k}
                {v.start && (
                  <span className="muted">
                    {' '}
                    {v.start}〜{v.end}（休憩{v.break}分）
                  </span>
                )}
              </span>
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   勤務記録（打刻）
   ============================================================ */
function ClockView({ members, clocks, month }) {
  const app = useApp();
  const [staffFilter, setStaffFilter] = useState('all');
  const canApprove = app.canApprove;

  const shown = clocks
    .filter((c) => staffFilter === 'all' || c.staffId === staffFilter)
    .sort((a, b) => (a.date === b.date ? a.staffId.localeCompare(b.staffId) : b.date.localeCompare(a.date)));

  const totalWorked = shown.reduce((n, c) => n + c.workedMin, 0);
  const totalOt = shown.reduce((n, c) => n + c.overtimeMin, 0);
  const unapproved = shown.filter((c) => !c.approved).length;

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="打刻件数" value={shown.length} unit="件" note={fmtMonth(month)} />
        <Stat label="実働合計" value={Math.round(totalWorked / 60)} unit="時間" note="休憩を除いた実働時間" />
        <Stat
          label="時間外"
          value={Math.round((totalOt / 60) * 10) / 10}
          unit="時間"
          tone={totalOt > 60 * 20 ? 'warn' : ''}
          note="所定時間を超えた分"
        />
        <Stat
          label="未承認"
          value={unapproved}
          unit="件"
          tone={unapproved ? 'warn' : ''}
          note="管理者の承認待ち"
        />
      </div>

      <div className="toolbar">
        <Icon name="filter" size={15} />
        <select
          className="input-sm w-auto"
          value={staffFilter}
          onChange={(e) => setStaffFilter(e.target.value)}
        >
          <option value="all">全職員</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <div className="grow" />
        {canApprove && unapproved > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => app.toast(`${unapproved}件の勤務記録を承認しました（デモ）`)}
          >
            <Icon name="check" size={14} />
            まとめて承認
          </button>
        )}
      </div>

      <Card title="勤務記録" sub={`${fmtMonth(month)} ／ ${shown.length}件`} tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>日付</th>
                <th>職員</th>
                <th>勤務区分</th>
                <th>出勤</th>
                <th>退勤</th>
                <th className="num">休憩</th>
                <th className="num">実働</th>
                <th className="num">時間外</th>
                <th className="col-narrow">承認</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 120).map((c) => {
                const s = staffById(c.staffId);
                return (
                  <tr key={c.id}>
                    <td className="nowrap strong">{fmtMD(c.date)}</td>
                    <td>
                      <span className="row gap-8">
                        <Avatar text={s.initials} size="sm" />
                        <span className="small">{s.name}</span>
                      </span>
                    </td>
                    <td>
                      <Badge tone={SHIFT_PATTERNS[c.pattern].tone}>{c.pattern}</Badge>
                    </td>
                    <td className="mono small">{c.clockIn}</td>
                    <td className="mono small">
                      {c.clockOut || <span className="muted">勤務中</span>}
                    </td>
                    <td className="num small muted">{c.breakMin}分</td>
                    <td className="num small">{c.workedMin ? fmtDuration(c.workedMin) : '—'}</td>
                    <td className="num small">
                      {c.overtimeMin ? (
                        <span style={{ color: 'var(--warn)' }}>{fmtDuration(c.overtimeMin)}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="center">
                      {c.approved ? <Badge tone="ok">承認済</Badge> : <Badge tone="warn">未承認</Badge>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length === 0 && <Empty icon="clock" title="この月の勤務記録はありません" />}
        </div>
      </Card>

      <Card title="職員別の集計" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>職員</th>
                <th>雇用形態</th>
                <th className="num">出勤日数</th>
                <th className="num">実働</th>
                <th className="num">時間外</th>
                <th className="num">有給残</th>
                <th style={{ width: 160 }}>所定に対する消化</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const mine = clocks.filter((c) => c.staffId === m.id);
                const worked = mine.reduce((n, c) => n + c.workedMin, 0);
                const ot = mine.reduce((n, c) => n + c.overtimeMin, 0);
                const planned = (m.weeklyHours * 60 * 52) / 12;
                const pct = Math.round((worked / planned) * 100);
                return (
                  <tr key={m.id}>
                    <td>
                      <span className="row gap-8">
                        <Avatar text={m.initials} size="sm" />
                        <span>
                          <span className="strong">{m.name}</span>
                          <br />
                          <span className="tiny muted">{m.jobTitle}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <Badge tone={m.employment === '常勤' ? 'brand' : 'muted'}>{m.employment}</Badge>
                    </td>
                    <td className="num">{mine.length}日</td>
                    <td className="num strong">{fmtDuration(worked)}</td>
                    <td className="num">{ot ? fmtDuration(ot) : '—'}</td>
                    <td className="num">{m.paidLeaveLeft}日</td>
                    <td>
                      <Bar value={Math.min(pct, 100)} tone={pct > 100 ? 'danger' : pct > 90 ? 'warn' : ''} />
                      <span className="tiny muted">{pct}%（所定 {m.weeklyHours}h/週）</span>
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
   人員配置基準
   ============================================================ */
function CheckView({ dates, fid }) {
  const app = useApp();
  const rows = dates
    .filter((d) => isOpenDay(d))
    .map((d) => {
      const att = app.getAttendance(fid, d);
      const present = att.filter((a) => a.status === '利用').length;
      return { date: d, present, check: staffingCheck(fid, d, present) };
    });

  const ng = rows.filter((r) => !r.check.ok);

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="開所日数" value={rows.length} unit="日" note="当月の開所予定" />
        <Stat
          label="基準を満たす日"
          value={rows.length - ng.length}
          unit="日"
          note="児童指導員等の配置が充足"
        />
        <Stat
          label="要確認の日"
          value={ng.length}
          unit="日"
          tone={ng.length ? 'danger' : ''}
          note="配置人数または常勤要件が不足"
        />
        <Stat
          label="平均配置人数"
          value={(rows.reduce((n, r) => n + r.check.onDuty, 0) / (rows.length || 1)).toFixed(1)}
          unit="名"
          note="1日あたりの勤務者数"
        />
      </div>

      <Note icon="info">
        定員10名以下の事業所では、児童指導員または保育士を <strong>2名以上</strong>（うち1名以上は常勤）
        配置する必要があります。利用児童数が10名を超える場合は5名ごとに1名を加算します。
      </Note>

      {ng.length > 0 && (
        <Note tone="danger" icon="alert">
          {ng.length}日分の配置が基準を下回っています：
          {ng.slice(0, 6).map((r) => fmtMD(r.date)).join('、')}
          {ng.length > 6 && ` ほか${ng.length - 6}日`}
        </Note>
      )}

      <Card title="日別の配置状況" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>日付</th>
                <th className="num">利用児童</th>
                <th className="num">必要人数</th>
                <th className="num">配置人数</th>
                <th className="num">うち常勤</th>
                <th>判定</th>
                <th>勤務者</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.date} className={r.date === TODAY ? 'on' : ''}>
                  <td className="nowrap strong">{fmtMD(r.date)}</td>
                  <td className="num">{r.present}名</td>
                  <td className="num muted">{r.check.need}名</td>
                  <td className="num strong">{r.check.onDuty}名</td>
                  <td className="num">{r.check.fulltime}名</td>
                  <td>
                    {r.check.ok ? <Badge tone="ok">充足</Badge> : <Badge tone="danger">要確認</Badge>}
                  </td>
                  <td>
                    <span className="row gap-4 wrap">
                      {r.check.members.map((m) => (
                        <span key={m.staffId} className="avatar sm" title={`${staffById(m.staffId)?.name}（${m.pattern}）`}>
                          {staffById(m.staffId)?.initials}
                        </span>
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
