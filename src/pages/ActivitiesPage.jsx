import { useState } from 'react';
import { TODAY, staffById, staffOfFacility } from '../data/master.js';
import { fmtDateTime, fmtFull, WD, toDate } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, DL, Empty, Modal, Note, PageHead, Seg, Stat,
} from '../components/ui.jsx';

export default function ActivitiesPage() {
  const app = useApp();
  const fid = app.facility.id;
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [reporting, setReporting] = useState(false);

  const list = app.activities
    .filter((a) => a.facilityId === fid)
    .sort((a, b) => b.date.localeCompare(a.date));

  const filtered = list.filter((a) => {
    if (filter === 'unreported') return !a.report && a.date <= TODAY;
    if (filter === 'unapproved') return !a.planApproved || (a.report && !a.report.approved);
    if (filter === 'upcoming') return a.date >= TODAY;
    return true;
  });

  const selected = list.find((a) => a.id === selectedId) ?? filtered[0] ?? null;
  const canApprove = app.canApprove;
  const canEdit = app.session.role !== 'hq';

  const approvePlan = () => {
    app.updateActivity(selected.id, {
      planApproved: true,
      planApprovedBy: app.me.name,
      planApprovedAt: `${TODAY}T13:25`,
    });
    app.toast('活動計画を承認しました');
  };

  const unapprovePlan = () => {
    app.updateActivity(selected.id, { planApproved: false, planApprovedBy: '', planApprovedAt: '' });
    app.toast('計画の承認を取り消しました', 'warn');
  };

  const approveReport = () => {
    app.updateActivity(selected.id, {
      report: { ...selected.report, approved: true, approvedBy: app.me.name, approvedAt: `${TODAY}T13:25` },
    });
    app.toast('活動報告を承認しました');
  };

  const toggleStaffItem = (itemId) => {
    app.updateActivity(selected.id, {
      staffItems: selected.staffItems.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)),
    });
  };

  const toggleTodo = (todoId) => {
    app.updateActivity(selected.id, {
      todos: selected.todos.map((t) => (t.id === todoId ? { ...t, done: !t.done } : t)),
    });
  };

  return (
    <div>
      <PageHead
        title="活動管理"
        lead="活動計画の作成から当日の準備チェック、実施後の報告と承認までを扱います。"
      >
        <button type="button" className="btn btn-primary" onClick={() => app.toast('新規計画フォームを開きます（デモ）')}>
          <Icon name="plus" size={15} />
          新規計画
        </button>
      </PageHead>

      <div className="grid grid-4">
        <Stat label="登録済みの計画" value={list.length} unit="件" note="直近の活動計画" />
        <Stat
          label="未報告"
          value={list.filter((a) => !a.report && a.date <= TODAY).length}
          unit="件"
          tone="warn"
          note="実施済みで報告が未作成"
        />
        <Stat
          label="計画未承認"
          value={list.filter((a) => !a.planApproved).length}
          unit="件"
          tone="info"
          note="管理者の承認待ち"
        />
        <Stat
          label="準備ToDo未完了"
          value={list
            .filter((a) => a.date >= TODAY)
            .reduce((n, a) => n + a.todos.filter((t) => !t.done).length, 0)}
          unit="件"
          note="今後の活動の準備タスク"
        />
      </div>

      <div className="toolbar mt-16">
        <Seg
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: 'すべて' },
            { key: 'upcoming', label: '今後の予定' },
            { key: 'unreported', label: '未報告' },
            { key: 'unapproved', label: '未承認' },
          ]}
        />
        <div className="grow" />
        <span className="small muted">{filtered.length}件</span>
      </div>

      <div className="thread-layout">
        {/* ---- 一覧 ---- */}
        <Card title="活動一覧" tight>
          <div style={{ maxHeight: 620, overflowY: 'auto' }}>
            {filtered.map((a) => {
              const d = toDate(a.date);
              return (
                <div
                  key={a.id}
                  className={`activity-row${selected?.id === a.id ? ' on' : ''}`}
                  onClick={() => setSelectedId(a.id)}
                >
                  <div className="activity-date">
                    <div className="d">{d.getDate()}</div>
                    <div className="m">
                      {d.getMonth() + 1}月({WD[d.getDay()]})
                    </div>
                  </div>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="strong truncate">{a.title}</div>
                    <div className="tiny muted truncate">
                      {a.location} ／ 担当 {staffById(a.responsibleId)?.name}
                    </div>
                    <div className="row gap-4 mt-4 wrap">
                      <Badge tone={a.report ? 'ok' : 'warn'}>{a.report ? '報告済' : '未報告'}</Badge>
                      <Badge tone={a.planApproved ? 'info' : 'muted'}>
                        計画{a.planApproved ? '承認済' : '未承認'}
                      </Badge>
                      {a.report && (
                        <Badge tone={a.report.approved ? 'info' : 'muted'}>
                          報告{a.report.approved ? '承認済' : '未承認'}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && <Empty icon="palette" title="該当する活動はありません" />}
          </div>
        </Card>

        {/* ---- 詳細 ---- */}
        {selected ? (
          <div className="col gap-16">
            <Card
              title={selected.title}
              sub={`${fmtFull(selected.date)} ／ ${selected.location}`}
              actions={
                <>
                  {canEdit && (
                    <button type="button" className="btn btn-default btn-sm" onClick={() => app.toast('編集フォームを開きます（デモ）')}>
                      <Icon name="edit" size={14} />
                      編集
                    </button>
                  )}
                  {canApprove &&
                    (selected.planApproved ? (
                      <button type="button" className="btn btn-danger btn-sm" onClick={unapprovePlan}>
                        承認を取消
                      </button>
                    ) : (
                      <button type="button" className="btn btn-primary btn-sm" onClick={approvePlan}>
                        <Icon name="check" size={14} />
                        計画を承認
                      </button>
                    ))}
                </>
              }
            >
              {selected.planApproved ? (
                <Note tone="ok" icon="check">
                  計画承認済み：{selected.planApprovedBy}（{fmtDateTime(selected.planApprovedAt)}）
                </Note>
              ) : (
                <Note tone="warn" icon="alert">
                  この計画はまだ承認されていません。実施前に管理者の承認を受けてください。
                </Note>
              )}

              <div className="mt-16">
                <DL
                  rows={[
                    ['担当責任者', staffById(selected.responsibleId)?.name],
                    ['活動目的', selected.purpose],
                    ['参加予定', `児童 ${selected.plannedChildren}名 ／ 職員 ${selected.plannedStaff}名`],
                    ['備考', selected.notes || '—'],
                    ['作成 / 更新', `${fmtDateTime(selected.createdAt)} / ${fmtDateTime(selected.updatedAt)}`],
                  ]}
                />
              </div>
            </Card>

            <div className="grid grid-2">
              <Card title="当日のスケジュール">
                <div className="timeline">
                  {selected.schedule.map((q) => (
                    <div key={q.id} className="tl-item">
                      <span className="tl-time">{q.time}</span>
                      <span style={{ marginLeft: 10 }}>{q.content}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="col gap-16">
                <Card title="子供の持ち物">
                  <ul className="chk-list">
                    {selected.childItems.map((i) => (
                      <li key={i.id}>
                        <Icon name="check" size={13} style={{ color: 'var(--brand)' }} />
                        <span>{i.text}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card
                  title="職員の持ち物"
                  sub={`${selected.staffItems.filter((i) => i.done).length}/${selected.staffItems.length} 準備済み`}
                >
                  <ul className="chk-list">
                    {selected.staffItems.map((i) => (
                      <li key={i.id}>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={i.done}
                            disabled={!canEdit}
                            onChange={() => toggleStaffItem(i.id)}
                          />
                          <span className={i.done ? 'done-text' : ''}>{i.text}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>

            <Card
              title="当日までのToDo"
              sub={`${selected.todos.filter((t) => t.done).length}/${selected.todos.length} 完了`}
            >
              <ul className="chk-list">
                {selected.todos.map((t) => (
                  <li key={t.id}>
                    <label className="check grow">
                      <input
                        type="checkbox"
                        checked={t.done}
                        disabled={!canEdit}
                        onChange={() => toggleTodo(t.id)}
                      />
                      <span className={t.done ? 'done-text' : ''}>{t.text}</span>
                    </label>
                    {t.assigneeId && (
                      <span className="row gap-4">
                        <Avatar text={staffById(t.assigneeId)?.initials ?? '?'} size="sm" />
                        <span className="tiny muted">{staffById(t.assigneeId)?.name}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            {/* ---- 活動報告 ---- */}
            <Card
              title="活動報告"
              actions={
                selected.report ? (
                  canApprove && !selected.report.approved ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={approveReport}>
                      <Icon name="check" size={14} />
                      報告を承認
                    </button>
                  ) : null
                ) : (
                  canEdit && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => setReporting(true)}>
                      <Icon name="edit" size={14} />
                      報告を作成
                    </button>
                  )
                )
              }
            >
              {selected.report ? (
                <>
                  {selected.report.approved ? (
                    <Note tone="ok" icon="check">
                      報告承認済み：{selected.report.approvedBy}（{fmtDateTime(selected.report.approvedAt)}）
                    </Note>
                  ) : (
                    <Note tone="warn" icon="alert">この報告はまだ承認されていません。</Note>
                  )}
                  <div className="mt-16">
                    <DL
                      rows={[
                        ['参加人数', `児童 ${selected.report.childCount}名 ／ 職員 ${selected.report.staffCount}名`],
                        ['所感', <span style={{ lineHeight: 1.9 }}>{selected.report.remarks}</span>],
                        ['備考', selected.report.notes || '—'],
                        ['作成日時', fmtDateTime(selected.report.createdAt)],
                      ]}
                    />
                  </div>
                </>
              ) : (
                <Empty
                  icon="edit"
                  title="活動報告はまだ作成されていません"
                  body={selected.date > TODAY ? '実施後に作成してください。' : '実施済みです。報告の作成をお願いします。'}
                />
              )}
            </Card>
          </div>
        ) : (
          <Card>
            <Empty icon="palette" title="活動を選択してください" />
          </Card>
        )}
      </div>

      {reporting && selected && (
        <ReportModal
          activity={selected}
          onClose={() => setReporting(false)}
          onSave={(report) => {
            app.updateActivity(selected.id, {
              report: { ...report, approved: false, approvedBy: '', approvedAt: '', createdAt: `${TODAY}T13:25` },
            });
            setReporting(false);
            app.toast('活動報告を保存しました');
          }}
        />
      )}
    </div>
  );
}

function ReportModal({ activity, onClose, onSave }) {
  const [form, setForm] = useState({
    childCount: activity.plannedChildren,
    staffCount: activity.plannedStaff,
    remarks: '',
    notes: '',
  });
  const members = staffOfFacility(activity.facilityId);

  return (
    <Modal
      title={`活動報告：${activity.title}`}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="btn btn-default" onClick={onClose}>
            キャンセル
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onSave(form)}
            disabled={!form.remarks.trim()}
          >
            保存する
          </button>
        </>
      }
    >
      <div className="col gap-12">
        <Note icon="info">
          {fmtFull(activity.date)}の活動です。予定は児童{activity.plannedChildren}名・職員
          {activity.plannedStaff}名（在籍職員 {members.length}名）でした。
        </Note>
        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="rp-c">参加した児童の人数</label>
            <input
              id="rp-c"
              type="number"
              min="0"
              value={form.childCount}
              onChange={(e) => setForm({ ...form, childCount: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <label htmlFor="rp-s">参加した職員の人数</label>
            <input
              id="rp-s"
              type="number"
              min="0"
              value={form.staffCount}
              onChange={(e) => setForm({ ...form, staffCount: Number(e.target.value) })}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="rp-r">
            所感 <span className="req">必須</span>
          </label>
          <textarea
            id="rp-r"
            rows={6}
            value={form.remarks}
            placeholder="児童の様子、支援の手応え、想定と違った点などを記録します。"
            onChange={(e) => setForm({ ...form, remarks: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="rp-n">備考</label>
          <textarea
            id="rp-n"
            rows={3}
            value={form.notes}
            placeholder="次回への申し送りなど"
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </div>
    </Modal>
  );
}
