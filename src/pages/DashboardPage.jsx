import { Link } from 'react-router-dom';
import { TODAY, childById, facilities, staffById, vehicleById } from '../data/master.js';
import {
  NOW, facilitySummary, isSchoolHoliday, notifications, openHoursOf, staffingCheck,
} from '../data/records.js';
import { daysUntil, fmtFull, fmtMD, toMin } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import { Avatar, Badge, Bar, Card, Dot, Empty, Note, Stat } from '../components/ui.jsx';

export default function DashboardPage() {
  const app = useApp();
  const { role } = app.session;
  const fid = app.facility.id;
  const att = app.getAttendance(fid, TODAY);
  const present = att.filter((a) => a.status === '利用').length;
  const absent = att.filter((a) => a.status === '欠席' || a.status === '欠席時対応').length;
  const hours = openHoursOf(app.facility, TODAY);
  const check = staffingCheck(fid, TODAY, present);

  const todaysTrips = app.trips.filter((t) => t.facilityId === fid && t.date === TODAY);
  const goTrips = todaysTrips.filter((t) => t.direction === 'go');
  const backTrips = todaysTrips.filter((t) => t.direction === 'back');
  const boardedGo = goTrips.reduce((n, t) => n + t.stops.filter((s) => s.recordedAt).length, 0);
  const totalGo = goTrips.reduce((n, t) => n + t.stops.length, 0);

  const todaysActivity = app.activities.find((a) => a.facilityId === fid && a.date === TODAY);
  const unread = app.parentThreads.filter((t) => t.facilityId === fid).reduce((n, t) => n + t.unread, 0);

  const myPending = app.requests.filter((r) => {
    const now = r.flow.find((f) => f.state === 'now');
    if (!now || r.status !== '申請中') return false;
    if (role === 'hq') return now.role.startsWith('本部');
    if (role === 'manager') return now.role === '事業所管理者' && r.facilityId === fid;
    return false;
  });

  const myRequests = app.requests.filter((r) => r.applicantId === app.session.staffId);

  const dueDocs = app.documents
    .filter((d) => (role === 'hq' ? true : d.facilityId === fid))
    .filter((d) => d.due && d.status !== '承認済')
    .map((d) => ({ ...d, left: daysUntil(d.due, TODAY) }))
    .sort((a, b) => a.left - b.left)
    .slice(0, 6);

  const mustRead = app.staffPosts.filter(
    (p) => p.mustRead && !p.readBy.includes(app.session.staffId),
  );

  return (
    <div className="col gap-16">
      {/* ---- ヒーロー ---- */}
      <div className="dash-hero">
        <div>
          <h1>
            おはようございます、{app.me.name.split(' ')[0]}さん
          </h1>
          <div className="sub">
            {fmtFull(TODAY)} {NOW} 現在 ／ {app.facility.name}
            {isSchoolHoliday(TODAY) && ' ／ 学校休業日（夏季休業）'}
            {` ／ 開所 ${hours.start}〜${hours.end}`}
          </div>
        </div>
        <div className="dash-hero-metrics">
          <div className="dash-hero-metric">
            <div className="k">本日の在籍</div>
            <div className="v">
              {present}
              <small>/ {app.facility.capacity}名</small>
            </div>
          </div>
          <div className="dash-hero-metric">
            <div className="k">迎え便の乗車</div>
            <div className="v">
              {boardedGo}
              <small>/ {totalGo}名</small>
            </div>
          </div>
          <div className="dash-hero-metric">
            <div className="k">配置職員</div>
            <div className="v">
              {check.onDuty}
              <small>/ 必要{check.need}名</small>
            </div>
          </div>
        </div>
      </div>

      {mustRead.length > 0 && role !== 'hq' && (
        <Note tone="warn" icon="alert">
          <strong>未読の必読申し送りが {mustRead.length} 件あります。</strong>{' '}
          {mustRead.map((p) => p.title).join(' / ')}
          <Link to="/contacts">連絡管理で確認する</Link>
        </Note>
      )}

      {!check.ok && (
        <Note tone="danger" icon="alert">
          本日の人員配置が基準を満たしていない可能性があります（配置 {check.onDuty}名／必要{' '}
          {check.need}名・常勤 {check.fulltime}名）。<Link to="/staffing">体制管理で確認する</Link>
        </Note>
      )}

      {/* ---- 本部向け：全事業所サマリ ---- */}
      {role === 'hq' && (
        <Card
          title="全事業所の本日の状況"
          sub={fmtMD(TODAY)}
          tight
          actions={<Badge tone="brand">本部ビュー</Badge>}
        >
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>事業所</th>
                  <th className="num">利用</th>
                  <th className="num">定員</th>
                  <th style={{ width: 150 }}>稼働率</th>
                  <th className="num">欠席</th>
                  <th className="num">便数</th>
                  <th>人員配置</th>
                  <th className="num">承認待ち</th>
                </tr>
              </thead>
              <tbody>
                {facilities.map((f) => {
                  const s = facilitySummary(f.id, TODAY);
                  const pend = app.requests.filter(
                    (r) => r.facilityId === f.id && r.status === '申請中',
                  ).length;
                  return (
                    <tr
                      key={f.id}
                      className="clickable"
                      onClick={() => app.setFacility(f.id)}
                      title="クリックでこの事業所に切り替え"
                    >
                      <td>
                        <span className="row gap-8">
                          <span className="dot" style={{ background: f.color }} />
                          <span className="strong">{f.short}</span>
                          <span className="tiny muted hidden-sm">{f.jigyoshoNo}</span>
                        </span>
                      </td>
                      <td className="num strong">{s.present}</td>
                      <td className="num muted">{s.capacity}</td>
                      <td>
                        <Bar
                          value={s.usage}
                          tone={s.usage >= 100 ? 'danger' : s.usage >= 80 ? '' : 'warn'}
                        />
                        <span className="tiny muted">{s.usage}%</span>
                      </td>
                      <td className="num">{s.absent || '—'}</td>
                      <td className="num">{s.trips}</td>
                      <td>
                        {s.staffing.ok ? (
                          <Badge tone="ok">充足 {s.staffing.onDuty}名</Badge>
                        ) : (
                          <Badge tone="danger">不足 {s.staffing.onDuty}/{s.staffing.need}名</Badge>
                        )}
                      </td>
                      <td className="num">{pend ? <Badge tone="warn">{pend}</Badge> : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ---- 指標タイル ---- */}
      <div className="grid grid-4">
        <Stat
          label="本日の利用"
          value={present}
          unit={`/ ${att.length}名`}
          note={`欠席 ${absent}名・定員充足率 ${Math.round((present / app.facility.capacity) * 100)}%`}
        />
        <Stat
          label="未読の保護者連絡"
          value={unread}
          unit="件"
          tone={unread ? 'warn' : ''}
          note={unread ? '返信が必要な連絡があります' : 'すべて確認済みです'}
        />
        <Stat
          label="承認待ちの申請"
          value={role === 'staff' ? myRequests.filter((r) => r.status === '申請中').length : myPending.length}
          unit="件"
          tone={(role === 'staff' ? myRequests.filter((r) => r.status === '申請中').length : myPending.length) ? 'warn' : ''}
          note={role === 'staff' ? '自分が提出中の申請' : 'あなたの承認待ち'}
        />
        <Stat
          label="期限が近い書類"
          value={dueDocs.filter((d) => d.left <= 7).length}
          unit="件"
          tone={dueDocs.some((d) => d.left <= 3) ? 'danger' : 'info'}
          note="7日以内に期限を迎える書類"
        />
      </div>

      <div className="grid grid-main-side">
        <div className="col gap-16">
          {/* ---- 本日の活動 ---- */}
          {todaysActivity ? (
            <Card
              title={`本日の活動：${todaysActivity.title}`}
              sub={`担当 ${staffById(todaysActivity.responsibleId)?.name ?? '—'} ／ ${todaysActivity.location}`}
              actions={
                <>
                  {todaysActivity.planApproved ? (
                    <Badge tone="ok">計画承認済</Badge>
                  ) : (
                    <Badge tone="warn">計画未承認</Badge>
                  )}
                  <Link to="/activities" className="btn btn-default btn-sm">
                    詳細
                  </Link>
                </>
              }
            >
              <div className="timeline">
                {todaysActivity.schedule.map((q) => {
                  const done = toMin(q.time) <= toMin(NOW);
                  return (
                    <div key={q.id} className={`tl-item${done ? ' done' : ''}`}>
                      <span className="tl-time">{q.time}</span>
                      <span className={done ? ' muted' : ' strong'} style={{ marginLeft: 10 }}>
                        {q.content}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : (
            <Card title="本日の活動">
              <Empty icon="palette" title="本日の活動計画は登録されていません" />
            </Card>
          )}

          {/* ---- 送迎の進捗 ---- */}
          <Card
            title="本日の送迎"
            sub={`迎え ${goTrips.length}便（乗車を記録） ／ 送り ${backTrips.length}便（降車を記録）`}
            tight
            actions={
              <Link to="/transport" className="btn btn-default btn-sm">
                送迎管理へ
              </Link>
            }
          >
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>区分</th>
                    <th>運転者</th>
                    <th>車両</th>
                    <th>出発</th>
                    <th>記録</th>
                    <th style={{ width: 120 }}>進捗</th>
                  </tr>
                </thead>
                <tbody>
                  {todaysTrips.map((t) => {
                    const b = t.stops.filter((s) => s.recordedAt).length;
                    return (
                      <tr key={t.id}>
                        <td>
                          <Badge tone={t.direction === 'go' ? 'info' : 'warn'}>
                            {t.direction === 'go' ? '迎え' : '送り'}
                          </Badge>
                        </td>
                        <td className="strong">{staffById(t.driverId)?.name}</td>
                        <td className="small">{vehicleById(t.vehicleId)?.name}</td>
                        <td className="mono">{t.departAt}</td>
                        <td className="num">
                          {b} / {t.stops.length}
                        </td>
                        <td>
                          <Bar
                            value={b}
                            max={t.stops.length}
                            tone={b === t.stops.length ? '' : 'warn'}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* ---- 本日の出欠 ---- */}
          <Card
            title="本日の出欠"
            sub={`予定 ${att.length}名`}
            tight
            actions={
              <Link to="/attendance" className="btn btn-default btn-sm">
                出欠管理へ
              </Link>
            }
          >
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>児童</th>
                    <th>学年</th>
                    <th>状態</th>
                    <th>到着</th>
                    <th>退所</th>
                    <th>送迎</th>
                    <th>備考</th>
                  </tr>
                </thead>
                <tbody>
                  {att.map((a) => {
                    const c = childById(a.childId);
                    return (
                      <tr key={a.id}>
                        <td>
                          <span className="row gap-8">
                            <Avatar text={c.initials} size="sm" />
                            <span className="strong">{c.name}</span>
                          </span>
                        </td>
                        <td className="small muted">{c.grade}</td>
                        <td>
                          <Badge
                            tone={
                              a.status === '利用' ? 'ok' : a.status === '欠席時対応' ? 'warn' : 'muted'
                            }
                          >
                            {a.status === '欠席時対応' ? '欠席（加算）' : a.status}
                          </Badge>
                        </td>
                        <td className="mono small">{a.arriveAt || '—'}</td>
                        <td className="mono small">{a.leaveAt || '—'}</td>
                        <td className="small">
                          {[a.transportGo && '往', a.transportBack && '復']
                            .filter(Boolean)
                            .join('・') || '—'}
                        </td>
                        <td className="small muted truncate" style={{ maxWidth: 200 }}>
                          {a.note || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* ---- サイド ---- */}
        <div className="col gap-16">
          <Card title="お知らせ" tight>
            <div className="list">
              {notifications.map((n) => (
                <Link key={n.id} to={n.to} className="notif-row">
                  <span className={`notif-ico ${n.tone}`}>
                    <Icon name={n.icon} size={15} />
                  </span>
                  <span className="grow">
                    <span className="strong small">{n.title}</span>
                    <br />
                    <span className="tiny muted">{n.body}</span>
                  </span>
                </Link>
              ))}
            </div>
          </Card>

          <Card
            title={role === 'staff' ? '自分の申請' : '承認待ちの申請'}
            tight
            actions={
              <Link to="/requests" className="btn btn-ghost btn-sm">
                すべて
              </Link>
            }
          >
            <div className="list">
              {(role === 'staff' ? myRequests : myPending).slice(0, 5).map((r) => (
                <Link key={r.id} to="/requests" className="list-row">
                  <span className="lead-ico">
                    <Icon name="inbox" size={15} />
                  </span>
                  <span className="grow">
                    <span className="small strong truncate">{r.title}</span>
                    <br />
                    <span className="tiny muted">
                      {r.type} ／ {staffById(r.applicantId)?.name}
                    </span>
                  </span>
                  <Badge
                    tone={
                      r.status === '承認済' ? 'ok' : r.status === '差戻し' ? 'danger' : 'warn'
                    }
                  >
                    {r.status}
                  </Badge>
                </Link>
              ))}
              {(role === 'staff' ? myRequests : myPending).length === 0 && (
                <Empty icon="check" title="対応が必要な申請はありません" />
              )}
            </div>
          </Card>

          <Card
            title="期限が近い書類"
            tight
            actions={
              <Link to="/documents" className="btn btn-ghost btn-sm">
                すべて
              </Link>
            }
          >
            <div className="list">
              {dueDocs.map((d) => (
                <Link key={d.id} to="/documents" className="list-row">
                  <span className="grow">
                    <span className="small strong truncate">{d.title}</span>
                    <br />
                    <span className="tiny muted">
                      {d.childId ? `${childById(d.childId)?.name} ／ ` : ''}
                      期限 {fmtMD(d.due)}
                    </span>
                  </span>
                  <Badge tone={d.left <= 3 ? 'danger' : d.left <= 7 ? 'warn' : 'muted'}>
                    {d.left < 0 ? `${-d.left}日超過` : `残${d.left}日`}
                  </Badge>
                </Link>
              ))}
              {dueDocs.length === 0 && <Empty icon="check" title="期限の近い書類はありません" />}
            </div>
          </Card>

          <Card title="本日の勤務者" tight>
            <div className="list">
              {check.members.map((m) => {
                const s = staffById(m.staffId);
                return (
                  <div key={m.staffId} className="list-row">
                    <Avatar text={s.initials} />
                    <span className="grow">
                      <span className="small strong">{s.name}</span>
                      <br />
                      <span className="tiny muted">{s.jobTitle}</span>
                    </span>
                    <span className="row gap-4">
                      <Dot tone={s.employment === '常勤' ? 'brand' : 'muted'} />
                      <span className="tiny">{m.pattern}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
