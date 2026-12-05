import { useMemo, useState } from 'react';
import {
  TODAY, childById, childrenOfFacility, guardianById, staffById, staffOfFacility,
} from '../data/master.js';
import { NOW, isOpenDay, isSchoolHoliday, openHoursOf, staffingCheck } from '../data/records.js';
import {
  addDays, addMonths, fmtDuration, fmtFull, fmtMD, fmtMonth, monthDates, startOfMonth, toMin, WD,
} from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import { Badge, Card, Empty, Modal, Note, PageHead, Stat, Tabs } from '../components/ui.jsx';

/** 入室時間の列に出す3つのボタン。key は他画面と共通の内部ステータス */
const ENTRY_BUTTONS = [
  { key: '利用', label: '出席', tone: 'ok' },
  { key: '欠席時対応', label: '欠席（加算あり）', tone: 'warn' },
  { key: '欠席', label: '欠席（加算無し）', tone: 'muted' },
];
const ENTRY_LABEL = Object.fromEntries(ENTRY_BUTTONS.map((b) => [b.key, b.label]));

const SERVICE_TYPES = ['放課後', '学休日'];
const EXTENSIONS = ['延長時間（2時間まで）', '延長時間（1時間まで）'];

/** データなしの表示 */
const NONE = '－';

/** 発熱の目安（これ以上は色で注意を促す） */
const FEVER = 37.5;

/** 体温のプルダウン：小数点の前（整数部）と後ろ（小数第1位） */
const TEMP_INT = ['34', '35', '36', '37', '38', '39', '40', '41', '42'];
const TEMP_DEC = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** '36.5' → ['36', '5']（未入力は ['', ''] ） */
function splitTemp(t) {
  if (t === '' || t == null) return ['', ''];
  const [i, d = '0'] = String(t).split('.');
  return [i, d.slice(0, 1)];
}

export default function AttendancePage() {
  const app = useApp();
  const [tab, setTab] = useState('daily');
  const [date, setDate] = useState(TODAY);
  const [month, setMonth] = useState(startOfMonth(TODAY));
  const fid = app.facility.id;
  const canEdit = app.session.role !== 'hq';

  return (
    <div>
      <PageHead
        title="出欠管理"
        lead="日々の出欠を記録し、月末に実績記録票としてまとめます。"
      >
        <button type="button" className="btn btn-default" onClick={() => app.toast('CSVを書き出しました（デモ）')}>
          <Icon name="download" size={15} />
          CSV出力
        </button>
      </PageHead>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'daily', label: '日次入力', icon: 'check_square' },
          { key: 'monthly', label: '月間一覧・実績記録票', icon: 'file_text' },
        ]}
      />

      {tab === 'daily' ? (
        <DailyView date={date} setDate={setDate} fid={fid} canEdit={canEdit} />
      ) : (
        <MonthlyView month={month} setMonth={setMonth} fid={fid} />
      )}
    </div>
  );
}

/* ============================================================
   日次入力
   ============================================================ */
function DailyView({ date, setDate, fid, canEdit }) {
  const app = useApp();
  const rows = app.getAttendance(fid, date);
  const hours = openHoursOf(app.facility, date);
  const open = isOpenDay(date);

  const present = rows.filter((r) => r.status === '利用' && r.arriveAt).length;
  const kasan = rows.filter((r) => r.status === '欠席時対応').length;
  const absent = rows.filter((r) => r.status === '欠席').length;
  const unconfirmed = rows.filter((r) => !r.confirmed).length;

  // 記録者のプルダウン＝その日の出勤者
  const onDuty = useMemo(
    () =>
      staffingCheck(fid, date, present)
        .members.map((m) => staffById(m.staffId))
        .filter(Boolean),
    // 出勤者は日付と事業所で決まる（人数は判定にだけ使うので依存に含めない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fid, date],
  );
  const onDutyIds = onDuty.map((s) => s.id);

  // 備考＝保護者からの連絡（連絡帳のうち、その日と前日に保護者が送ったもの）
  const guardianNotesOf = (childId) =>
    app.parentThreads
      .filter((t) => t.childId === childId)
      .flatMap((t) => t.messages.filter((m) => m.from === 'guardian'))
      .filter((m) => {
        const d = m.at.slice(0, 10);
        return d === date || d === addDays(date, -1);
      })
      .sort((a, b) => b.at.localeCompare(a.at));

  const edit = (childId, patch) => app.editAttendance(childId, date, patch);

  /* ---------- 行の編集（入室・退室の記録の修正） ---------- */
  const [editKey, setEditKey] = useState(null); // 編集中の児童ID
  const [draft, setDraft] = useState(null);

  const startEdit = (r) => {
    const entered = r.status === '利用' && !!r.arriveAt;
    const isAbsent = r.status === '欠席時対応' || r.status === '欠席';
    setEditKey(r.childId);
    setDraft({
      entry: entered ? '利用' : isAbsent ? r.status : '未入力',
      arriveAt: r.arriveAt ?? '',
      leaveAt: r.leaveAt ?? '',
      serviceType: r.serviceType ?? '',
      extension: r.extension ?? '',
    });
  };

  /** 下書きの入力エラー（あれば保存できない） */
  const draftError = (d) => {
    if (!d) return '';
    if (d.entry !== '利用') return '';
    if (!d.arriveAt) return '入室時間を入力してください';
    if (d.leaveAt && toMin(d.leaveAt) < toMin(d.arriveAt)) return '退室時間が入室時間より前です';
    return '';
  };

  const saveEdit = (r) => {
    if (!draft || draftError(draft)) return;
    let patch;
    if (draft.entry === '利用') {
      patch = {
        status: '利用',
        arriveAt: draft.arriveAt,
        leaveAt: draft.leaveAt,
        serviceType: draft.serviceType,
        extension: draft.extension,
      };
    } else if (draft.entry === '未入力') {
      // 入室の記録を消して、入室ボタンが出る状態に戻す
      patch = {
        status: '未入力',
        arriveAt: '',
        leaveAt: '',
        serviceType: draft.serviceType,
        extension: draft.extension,
      };
    } else {
      patch = {
        status: draft.entry,
        arriveAt: '',
        leaveAt: '',
        temperature: '',
        serviceType: '',
        extension: '',
      };
    }

    const changed =
      patch.status !== r.status ||
      patch.arriveAt !== (r.arriveAt ?? '') ||
      patch.leaveAt !== (r.leaveAt ?? '') ||
      patch.serviceType !== (r.serviceType ?? '') ||
      patch.extension !== (r.extension ?? '');

    // 確定後に記録を直した場合は、確定し直してもらう
    if (changed && r.confirmed) patch.confirmed = false;

    edit(r.childId, patch);
    setEditKey(null);
    setDraft(null);

    const name = childById(r.childId)?.name ?? r.childId;
    app.toast(
      !changed
        ? `${name}さんの記録は変更されていません`
        : r.confirmed
          ? `${name}さんの記録を修正しました（確定を解除したので、もう一度確定してください）`
          : `${name}さんの記録を修正しました`,
      changed && r.confirmed ? 'warn' : 'ok',
    );
  };

  /* ---------- 欠席理由（欠席時対応）の記録 ---------- */
  const [absenceFor, setAbsenceFor] = useState(null); // 対象の児童ID

  /** 次回の来所予定日（確定している予約のうち、この日より後で最も早いもの） */
  const nextVisitOf = (childId) =>
    app
      .getReservationsInRange(fid, addDays(date, 1), addDays(date, 90))
      .filter((x) => x.childId === childId && x.status === '確定')
      .map((x) => x.date)
      .sort()[0] ?? '';

  const cancelEdit = () => {
    setEditKey(null);
    setDraft(null);
  };

  const pressEntry = (r, key) => {
    if (key === '利用') {
      edit(r.childId, { status: '利用', arriveAt: NOW, leaveAt: '' });
    } else {
      // 欠席は来所していないので、来所前提の記録は空にする
      edit(r.childId, {
        status: key,
        arriveAt: '',
        leaveAt: '',
        temperature: '',
        serviceType: '',
        extension: '',
      });
    }
  };

  const confirmAll = () => {
    rows.forEach((r) => edit(r.childId, { confirmed: true }));
    app.toast(`${fmtMD(date)}の出欠を確定しました`);
  };

  return (
    <div className="col gap-16">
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
        <span className="sep" />
        <span className="small muted">
          開所 {hours.start}〜{hours.end}
        </span>
        {isSchoolHoliday(date) && <Badge tone="info">学校休業日</Badge>}
        <div className="grow" />
        {canEdit && open && (
          <button type="button" className="btn btn-primary btn-sm" onClick={confirmAll}>
            <Icon name="check" size={14} />
            この日を確定
          </button>
        )}
      </div>

      {!open ? (
        <Card>
          <Empty icon="calendar" title="休所日です" body="この日は開所していないため、出欠の記録はありません。" />
        </Card>
      ) : (
        <>
          <div className="grid grid-4">
            <Stat label="出席" value={present} unit={`/ ${rows.length}名`} note={`定員 ${app.facility.capacity}名`} />
            <Stat label="欠席（加算あり）" value={kasan} unit="名" tone="warn" note="欠席時対応加算の算定対象" />
            <Stat label="欠席（加算無し）" value={absent} unit="名" note="加算の対象外" />
            <Stat
              label="未確定"
              value={unconfirmed}
              unit="件"
              tone={unconfirmed ? 'danger' : ''}
              note={unconfirmed ? '確定しないと実績記録票に反映されません' : 'すべて確定済み'}
            />
          </div>

          {unconfirmed > 0 && (
            <Note tone="warn" icon="alert">
              未確定の出欠が {unconfirmed} 件あります。月次の実績記録票の締切は翌月10日です。
            </Note>
          )}

          <Card title={`${fmtMD(date)}の出欠`} sub={`${rows.length}名の予約`} tight>
            <div className="table-wrap">
              <table className="tbl att-tbl">
                <thead>
                  <tr>
                    <th className="sticky-col">児童</th>
                    <th>入室時間</th>
                    <th>体温</th>
                    <th>退室時間</th>
                    <th className="num">提供時間</th>
                    <th>提供形態</th>
                    <th>実費</th>
                    <th>国保連への請求の際に出力される備考</th>
                    <th>備考</th>
                    <th className="col-narrow">確定</th>
                    <th className="col-narrow">編集</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const c = childById(r.childId);
                    const entered = r.status === '利用' && !!r.arriveAt;
                    const isAbsent = r.status === '欠席時対応' || r.status === '欠席';
                    const notes = guardianNotesOf(r.childId);
                    const temp = Number(r.temperature);
                    const fever = r.temperature !== '' && !Number.isNaN(temp) && temp >= FEVER;
                    const editing = editKey === r.childId;
                    const err = editing ? draftError(draft) : '';

                    return (
                      <tr key={r.id} className={editing ? 'editing' : ''}>
                        {/* 児童 */}
                        <td className="sticky-col">
                          <span className="strong">{c.name}</span>
                          <br />
                          <span className="tiny muted">{c.grade}</span>
                        </td>

                        {/* 入室時間：未入力なら3ボタン。出席は時刻、欠席はラベルだけ表示 */}
                        <td>
                          {editing ? (
                            <div className="col gap-4">
                              <select
                                className="input-sm"
                                value={draft.entry}
                                onChange={(e) => setDraft({ ...draft, entry: e.target.value })}
                              >
                                <option value="未入力">未入力（ボタンに戻す）</option>
                                {ENTRY_BUTTONS.map((b) => (
                                  <option key={b.key} value={b.key}>
                                    {b.label}
                                  </option>
                                ))}
                              </select>
                              {draft.entry === '利用' && (
                                <input
                                  type="time"
                                  className="input-sm time-input"
                                  value={draft.arriveAt}
                                  onChange={(e) => setDraft({ ...draft, arriveAt: e.target.value })}
                                />
                              )}
                              {err && <span className="tiny" style={{ color: 'var(--danger)' }}>{err}</span>}
                            </div>
                          ) : entered ? (
                            <span className="rec-time">{r.arriveAt}</span>
                          ) : isAbsent ? (
                            <span className={`att-label ${r.status === '欠席時対応' ? 'warn' : 'muted'}`}>
                              {ENTRY_LABEL[r.status]}
                            </span>
                          ) : (
                            <div className="att-status-group stack">
                              {ENTRY_BUTTONS.map((b) => (
                                <button
                                  key={b.key}
                                  type="button"
                                  data-tone={b.tone}
                                  disabled={!canEdit}
                                  onClick={() => pressEntry(r, b.key)}
                                >
                                  {b.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* 体温：整数部と小数第1位をそれぞれプルダウンで。欠席（加算あり）は欠席理由の入力 */}
                        <td>
                          {r.status === '欠席時対応' ? (
                            <button
                              type="button"
                              className={`btn btn-sm ${r.absence ? 'btn-default' : 'btn-primary'}`}
                              disabled={!canEdit && !r.absence}
                              onClick={() => setAbsenceFor(r.childId)}
                            >
                              <Icon name="edit" size={12} />
                              {r.absence ? '欠席理由を編集する' : '欠席理由を入力'}
                            </button>
                          ) : isAbsent ? (
                            <span className="muted">{NONE}</span>
                          ) : (
                            (() => {
                              const [ti, td] = splitTemp(r.temperature);
                              const setTemp = (i, d) =>
                                edit(r.childId, { temperature: i ? `${i}.${d || '0'}` : '' });
                              return (
                                <span className={`temp-pick nowrap${fever ? ' fever' : ''}`}>
                                  <select
                                    className="input-sm"
                                    value={ti}
                                    disabled={!canEdit}
                                    aria-label="体温（整数部）"
                                    onChange={(e) => setTemp(e.target.value, td)}
                                  >
                                    <option value="">--</option>
                                    {TEMP_INT.map((v) => (
                                      <option key={v} value={v}>
                                        {v}
                                      </option>
                                    ))}
                                  </select>
                                  <span className="temp-dot">.</span>
                                  <select
                                    className="input-sm"
                                    value={ti ? td : ''}
                                    disabled={!canEdit || !ti}
                                    aria-label="体温（小数第1位）"
                                    onChange={(e) => setTemp(ti, e.target.value)}
                                  >
                                    {!ti && <option value="">-</option>}
                                    {TEMP_DEC.map((v) => (
                                      <option key={v} value={v}>
                                        {v}
                                      </option>
                                    ))}
                                  </select>
                                  <span className="tiny muted">℃</span>
                                </span>
                              );
                            })()
                          )}
                        </td>

                        {/* 退室時間：入室の記録がなければ「－」、あれば退室ボタン → 押すと時刻 */}
                        <td>
                          {editing ? (
                            draft.entry === '利用' ? (
                              <input
                                type="time"
                                className="input-sm time-input"
                                value={draft.leaveAt}
                                title="空欄にすると退室ボタンに戻ります"
                                onChange={(e) => setDraft({ ...draft, leaveAt: e.target.value })}
                              />
                            ) : (
                              <span className="muted">{NONE}</span>
                            )
                          ) : !entered ? (
                            <span className="muted">{NONE}</span>
                          ) : r.leaveAt ? (
                            <span className="rec-time">{r.leaveAt}</span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={!canEdit}
                              onClick={() => edit(r.childId, { leaveAt: NOW })}
                            >
                              退室
                            </button>
                          )}
                        </td>

                        {/* 提供時間 */}
                        <td className="num small muted">
                          {r.arriveAt && r.leaveAt
                            ? fmtDuration(toMin(r.leaveAt) - toMin(r.arriveAt))
                            : NONE}
                        </td>

                        {/* 提供形態：選ぶと保存され、選んだものだけを表示。直すときは編集から */}
                        <td>
                          {editing ? (
                            ['欠席時対応', '欠席'].includes(draft.entry) ? (
                              <span className="muted">{NONE}</span>
                            ) : (
                              <select
                                className="input-sm"
                                value={draft.serviceType}
                                onChange={(e) => setDraft({ ...draft, serviceType: e.target.value })}
                              >
                                <option value="">未選択</option>
                                {SERVICE_TYPES.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            )
                          ) : isAbsent ? (
                            <span className="muted">{NONE}</span>
                          ) : r.serviceType ? (
                            <span className="att-label brand">{r.serviceType}</span>
                          ) : (
                            <div className="att-status-group">
                              {SERVICE_TYPES.map((k) => (
                                <button
                                  key={k}
                                  type="button"
                                  data-tone="brand"
                                  disabled={!canEdit}
                                  onClick={() => edit(r.childId, { serviceType: k })}
                                >
                                  {k}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* 実費：選ぶと保存され、選んだものだけを表示。直すときは編集から */}
                        <td>
                          {editing ? (
                            ['欠席時対応', '欠席'].includes(draft.entry) ? (
                              <span className="muted">{NONE}</span>
                            ) : (
                              <select
                                className="input-sm"
                                value={draft.extension}
                                onChange={(e) => setDraft({ ...draft, extension: e.target.value })}
                              >
                                <option value="">なし</option>
                                {EXTENSIONS.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            )
                          ) : isAbsent ? (
                            <span className="muted">{NONE}</span>
                          ) : r.extension ? (
                            <span className="att-label info">{r.extension}</span>
                          ) : (
                            <div className="att-status-group stack">
                              {EXTENSIONS.map((k) => (
                                <button
                                  key={k}
                                  type="button"
                                  data-tone="info"
                                  disabled={!canEdit}
                                  onClick={() => edit(r.childId, { extension: k })}
                                >
                                  {k}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* 国保連への請求の際に出力される備考：記録者（その日の出勤者）＋自由記述 */}
                        <td>
                          <div className="col gap-4" style={{ minWidth: 210 }}>
                            <select
                              className="input-sm"
                              value={r.recorderId ?? ''}
                              disabled={!canEdit}
                              onChange={(e) => edit(r.childId, { recorderId: e.target.value })}
                            >
                              <option value="">記録者を選択</option>
                              {onDuty.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                              {r.recorderId && !onDutyIds.includes(r.recorderId) && (
                                <option value={r.recorderId}>
                                  {staffById(r.recorderId)?.name ?? r.recorderId}（勤務外）
                                </option>
                              )}
                            </select>
                            <input
                              type="text"
                              className="input-sm"
                              value={r.addReason ?? ''}
                              placeholder="請求時に出力する備考"
                              disabled={!canEdit}
                              onChange={(e) => edit(r.childId, { addReason: e.target.value })}
                            />
                          </div>
                        </td>

                        {/* 備考：保護者からの連絡 */}
                        <td>
                          {notes.length ? (
                            <div className="guardian-note">
                              {notes
                                .slice()
                                .reverse()
                                .map((m) => (
                                  <p key={m.at} className="small">
                                    {m.body}
                                  </p>
                                ))}
                            </div>
                          ) : (
                            <span className="muted">{NONE}</span>
                          )}
                        </td>

                        {/* 確定 */}
                        <td className="center">
                          {r.confirmed ? (
                            <Badge tone="ok">確定</Badge>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-default btn-sm"
                              disabled={!canEdit}
                              onClick={() => edit(r.childId, { confirmed: true })}
                            >
                              確定
                            </button>
                          )}
                        </td>

                        {/* 編集：入室・退室の記録を修正する */}
                        <td>
                          {editing ? (
                            <span className="row gap-4 nowrap">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={!!err}
                                onClick={() => saveEdit(r)}
                              >
                                保存
                              </button>
                              <button type="button" className="btn btn-default btn-sm" onClick={cancelEdit}>
                                取消
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-default btn-sm"
                              disabled={!canEdit}
                              onClick={() => startEdit(r)}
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

          {absenceFor && (
            <AbsenceModal
              row={rows.find((x) => x.childId === absenceFor)}
              date={date}
              onDuty={onDuty}
              members={staffOfFacility(fid)}
              defaultNextDate={nextVisitOf(absenceFor)}
              readOnly={!canEdit}
              onClose={() => setAbsenceFor(null)}
              onSave={(absence) => {
                edit(absenceFor, { absence });
                const name = childById(absenceFor)?.name ?? absenceFor;
                setAbsenceFor(null);
                app.toast(`${name}さんの欠席理由を保存しました`);
              }}
            />
          )}

          <div className="tiny muted">
            「出席」「退室」ボタンで記録される時刻は、画面上の現在時刻（{NOW}）です。
            押し間違えたときは行末の「編集」から入室・退室の記録を修正できます。
            備考には、連絡帳でその日と前日に保護者から届いた連絡を表示しています。
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================
   欠席理由（欠席時対応加算の記録）の入力フォーム
   ============================================================ */
function AbsenceModal({ row, date, onDuty, members, defaultNextDate, readOnly, onClose, onSave }) {
  const c = childById(row.childId);
  const g = guardianById(c?.guardianId);
  const saved = row.absence;

  const [form, setForm] = useState(() => ({
    recorderId: saved?.recorderId ?? row.recorderId ?? '',
    contactDate: saved?.contactDate ?? '',
    caller: saved?.caller ?? '',
    handlerId: saved?.handlerId ?? '',
    reason: saved?.reason ?? '',
    condition: saved?.condition ?? '',
    support: saved?.support ?? '',
    // 次回通所予定日は、未入力なら次の来所予定日を自動で入れる
    nextDate: saved?.nextDate || defaultNextDate || '',
  }));
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onDutyIds = onDuty.map((s) => s.id);
  const missing = [
    !form.recorderId && '記録者',
    !form.reason.trim() && '欠席の理由',
  ].filter(Boolean);

  // 電話をかけてきた人の候補（保護者・緊急連絡先）
  const callerOptions = [
    g && `${g.name}（${g.relation}）`,
    g?.emergency && g.emergency.replace(/\s*[0-9-]+$/, ''),
  ].filter(Boolean);

  return (
    <Modal
      title={`欠席理由の記録：${c?.name ?? row.childId}さん`}
      onClose={onClose}
      foot={
        <>
          {missing.length > 0 && !readOnly && (
            <span className="tiny" style={{ color: 'var(--danger)', marginRight: 'auto' }}>
              {missing.join('・')}を入力してください
            </span>
          )}
          <button type="button" className="btn btn-default" onClick={onClose}>
            {readOnly ? '閉じる' : 'キャンセル'}
          </button>
          {!readOnly && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={missing.length > 0}
              onClick={() => onSave({ ...form, reason: form.reason.trim() })}
            >
              <Icon name="save" size={14} />
              保存
            </button>
          )}
        </>
      }
    >
      <div className="col gap-12">
        <div className="tiny muted">
          {fmtFull(date)} ／ 欠席（加算あり）／ 欠席時対応加算の算定に必要な記録です
        </div>

        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="ab-recorder">
              記録者 <span className="req">必須</span>
            </label>
            <select id="ab-recorder" value={form.recorderId} onChange={set('recorderId')} disabled={readOnly}>
              <option value="">その日の出勤者から選択</option>
              {onDuty.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              {form.recorderId && !onDutyIds.includes(form.recorderId) && (
                <option value={form.recorderId}>
                  {staffById(form.recorderId)?.name ?? form.recorderId}（勤務外）
                </option>
              )}
            </select>
          </div>

          <div className="field">
            <label htmlFor="ab-contact">欠席の連絡のあった日</label>
            <input
              id="ab-contact"
              type="date"
              value={form.contactDate}
              max={date}
              onChange={set('contactDate')}
              disabled={readOnly}
            />
          </div>

          <div className="field">
            <label htmlFor="ab-caller">誰が電話してきたか</label>
            <input
              id="ab-caller"
              type="text"
              list="ab-caller-list"
              value={form.caller}
              placeholder="例：母（阿部 麻里）"
              onChange={set('caller')}
              disabled={readOnly}
            />
            <datalist id="ab-caller-list">
              {callerOptions.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </div>

          <div className="field">
            <label htmlFor="ab-handler">連絡を受けた対応者</label>
            <select id="ab-handler" value={form.handlerId} onChange={set('handlerId')} disabled={readOnly}>
              <option value="">職員を選択</option>
              {members.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ab-reason">
            欠席の理由 <span className="req">必須</span>
          </label>
          <textarea id="ab-reason" rows={2} value={form.reason} onChange={set('reason')} disabled={readOnly} />
        </div>

        <div className="field">
          <label htmlFor="ab-condition">当日のご本人の様子</label>
          <textarea
            id="ab-condition"
            rows={2}
            value={form.condition}
            placeholder="例：朝から37.8℃の発熱。食欲はあり、水分は取れている。"
            onChange={set('condition')}
            disabled={readOnly}
          />
        </div>

        <div className="field">
          <label htmlFor="ab-support">相談援助内容</label>
          <textarea
            id="ab-support"
            rows={3}
            value={form.support}
            placeholder="例：受診の目安を伝え、解熱後24時間は様子を見てからの来所をお願いした。"
            onChange={set('support')}
            disabled={readOnly}
          />
        </div>

        <div className="field" style={{ maxWidth: 260 }}>
          <label htmlFor="ab-next">次回通所予定日</label>
          <input id="ab-next" type="date" value={form.nextDate} min={date} onChange={set('nextDate')} disabled={readOnly} />
          <span className="tiny muted">
            {defaultNextDate
              ? `予約上の次回来所予定日：${fmtMD(defaultNextDate)}`
              : '90日以内に確定している予約はありません'}
          </span>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================================
   月間一覧（実績記録票プレビュー）
   ============================================================ */
function MonthlyView({ month, setMonth, fid }) {
  const app = useApp();
  const dates = useMemo(() => monthDates(month), [month]);
  const kids = childrenOfFacility(fid);

  const grid = useMemo(() => {
    const m = {};
    kids.forEach((c) => { m[c.id] = {}; });
    dates.forEach((d) => {
      if (!isOpenDay(d)) return;
      app.getAttendance(fid, d).forEach((a) => {
        if (m[a.childId]) m[a.childId][d] = a;
      });
    });
    return m;
  }, [dates, fid, kids, app]);

  const totals = kids.map((c) => {
    const cells = Object.values(grid[c.id] ?? {});
    return {
      child: c,
      used: cells.filter((a) => a.status === '利用').length,
      kasan: cells.filter((a) => a.status === '欠席時対応').length,
      absent: cells.filter((a) => a.status === '欠席').length,
      go: cells.filter((a) => a.transportGo).length,
      back: cells.filter((a) => a.transportBack).length,
    };
  });

  const grandUsed = totals.reduce((n, t) => n + t.used, 0);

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
        <span className="sep" />
        <span className="small muted">○＝利用 ／ △＝欠席（加算） ／ 空欄＝予約なし</span>
        <div className="grow" />
        <button type="button" className="btn btn-default btn-sm" onClick={() => app.toast('実績記録票（PDF）を作成しました（デモ）')}>
          <Icon name="print" size={14} />
          実績記録票を印刷
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => app.toast('国保連請求用CSVを書き出しました（デモ）')}>
          <Icon name="download" size={14} />
          請求用CSV
        </button>
      </div>

      <Note icon="info">
        国保連への請求データそのものはこのモックアップでは生成しません。出欠の確定状況から
        「サービス提供実績記録票」に載る形を確認するための画面です。
      </Note>

      <Card
        title={`サービス提供実績記録票（${fmtMonth(month)}）`}
        sub={`${app.facility.name} ／ 延べ利用 ${grandUsed}人日`}
        tight
      >
        <div className="table-wrap">
          <table className="tbl jisseki">
            <thead>
              <tr>
                <th className="sticky-col name-col">児童</th>
                {dates.map((d) => {
                  const w = new Date(`${d}T12:00:00`).getDay();
                  return (
                    <th key={d} className={w === 0 ? 'wknd' : ''} style={{ width: 22 }}>
                      {Number(d.slice(8))}
                      <br />
                      <span className="tiny">{WD[w]}</span>
                    </th>
                  );
                })}
                <th className="num">利用</th>
                <th className="num">加算</th>
                <th className="num">送迎</th>
                <th className="num">支給量</th>
              </tr>
            </thead>
            <tbody>
              {totals.map((t) => (
                <tr key={t.child.id}>
                  <td className="sticky-col name-col">
                    <span className="strong">{t.child.name}</span>
                    <br />
                    <span className="tiny muted">{t.child.jukyushaNo}</span>
                  </td>
                  {dates.map((d) => {
                    const a = grid[t.child.id]?.[d];
                    if (!isOpenDay(d)) return <td key={d} className="cell-closed" />;
                    if (!a) return <td key={d} />;
                    if (a.status === '利用') return <td key={d} className="cell-o">○</td>;
                    if (a.status === '欠席時対応') return <td key={d} className="cell-a">△</td>;
                    return <td key={d} className="muted">×</td>;
                  })}
                  <td className="num strong">{t.used}</td>
                  <td className="num">{t.kasan || '—'}</td>
                  <td className="num">{t.go + t.back}</td>
                  <td className="num muted">{t.child.shikyuryo}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="sticky-col name-col">合計</td>
                {dates.map((d) => {
                  const n = isOpenDay(d)
                    ? Object.values(grid).filter((row) => row[d]?.status === '利用').length
                    : 0;
                  return (
                    <td key={d} className={!isOpenDay(d) ? 'cell-closed' : ''}>
                      {n || ''}
                    </td>
                  );
                })}
                <td className="num">{grandUsed}</td>
                <td className="num">{totals.reduce((n, t) => n + t.kasan, 0)}</td>
                <td className="num">{totals.reduce((n, t) => n + t.go + t.back, 0)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card title="上限管理・支給量の消化状況" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>児童</th>
                <th>受給者証番号</th>
                <th>上限額区分</th>
                <th className="num">支給量</th>
                <th className="num">当月利用</th>
                <th className="num">残</th>
                <th style={{ width: 160 }}>消化率</th>
              </tr>
            </thead>
            <tbody>
              {totals.map((t) => {
                const left = t.child.shikyuryo - t.used;
                const pct = Math.round((t.used / t.child.shikyuryo) * 100);
                return (
                  <tr key={t.child.id}>
                    <td className="strong">{t.child.name}</td>
                    <td className="mono small">{t.child.jukyushaNo}</td>
                    <td>
                      <Badge tone={t.child.jogenKubun === '0円' ? 'muted' : 'info'}>
                        {t.child.jogenKubun}
                      </Badge>
                    </td>
                    <td className="num">{t.child.shikyuryo}日</td>
                    <td className="num strong">{t.used}日</td>
                    <td className="num">
                      <span className={left < 0 ? 'strong' : ''} style={left < 0 ? { color: 'var(--danger)' } : undefined}>
                        {left}日
                      </span>
                    </td>
                    <td>
                      <div className="bar">
                        <span
                          className={pct > 100 ? 'danger' : pct > 85 ? 'warn' : ''}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <span className="tiny muted">{pct}%</span>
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
