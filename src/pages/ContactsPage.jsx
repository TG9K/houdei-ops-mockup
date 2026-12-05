import { useMemo, useState } from 'react';
import { childById, guardianById, staffById, staffOfFacility } from '../data/master.js';
import { fmtDateTime } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, Empty, Modal, Note, PageHead, SearchInput, Stat, Tabs,
} from '../components/ui.jsx';

export default function ContactsPage() {
  const app = useApp();
  const [tab, setTab] = useState('parent');
  const fid = app.facility.id;

  const threads = app.parentThreads.filter((t) => t.facilityId === fid);
  const posts = app.staffPosts.filter((p) => p.facilityId === fid || p.facilityId === 'all');
  const unread = threads.reduce((n, t) => n + t.unread, 0);
  const unreadPosts = posts.filter(
    (p) => p.mustRead && !p.readBy.includes(app.session.staffId),
  ).length;

  return (
    <div>
      <PageHead
        title="連絡管理"
        lead="保護者との連絡帳と、職員間の申し送り・掲示板をまとめて扱います。"
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { key: 'parent', label: '保護者連絡', icon: 'message', count: unread || undefined },
          { key: 'staff', label: '職員間連絡', icon: 'users', count: unreadPosts || undefined },
        ]}
      />

      {tab === 'parent' ? <ParentView threads={threads} /> : <StaffView posts={posts} />}
    </div>
  );
}

/* ============================================================
   保護者連絡
   ============================================================ */
function ParentView({ threads }) {
  const app = useApp();
  const [selectedId, setSelectedId] = useState(threads[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [composing, setComposing] = useState(false);

  const filtered = threads.filter((t) => {
    if (!query) return true;
    const c = childById(t.childId);
    return (
      c?.name.includes(query) ||
      c?.kana.includes(query) ||
      t.subject.includes(query) ||
      t.messages.some((m) => m.body.includes(query))
    );
  });

  const selected = threads.find((t) => t.id === selectedId) ?? filtered[0] ?? null;
  const child = selected ? childById(selected.childId) : null;
  const guardian = child ? guardianById(child.guardianId) : null;

  const send = () => {
    if (!draft.trim() || !selected) return;
    app.replyToParent(selected.id, draft.trim(), app.me.name);
    setDraft('');
    app.toast('保護者へ返信しました');
  };

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="スレッド" value={threads.length} unit="件" note="今月やり取りのあった連絡" />
        <Stat
          label="未読"
          value={threads.reduce((n, t) => n + t.unread, 0)}
          unit="件"
          tone="warn"
          note="保護者からの新着"
        />
        <Stat
          label="返信待ち"
          value={threads.filter((t) => t.status === '返信待ち').length}
          unit="件"
          tone="info"
          note="こちらの問い合わせに対する返答待ち"
        />
        <Stat
          label="本日の連絡帳送信"
          value={threads.filter((t) => t.messages.some((m) => m.from === 'staff')).length}
          unit="件"
          note="活動の様子を配信済み"
        />
      </div>

      <div className="thread-layout">
        <Card
          title="連絡スレッド"
          tight
          actions={
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setComposing(true)}
            >
              <Icon name="plus" size={14} />
              新規
            </button>
          }
        >
          <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--divider)' }}>
            <SearchInput value={query} onChange={setQuery} placeholder="児童名・本文で検索" width="100%" />
          </div>
          <div style={{ maxHeight: 520, overflowY: 'auto' }}>
            {filtered.map((t) => {
              const c = childById(t.childId);
              const last = t.messages[t.messages.length - 1];
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`thread-item${selected?.id === t.id ? ' on' : ''}`}
                  onClick={() => {
                    setSelectedId(t.id);
                    app.markThreadRead(t.id);
                  }}
                >
                  <Avatar text={c?.initials ?? '?'} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="row-between">
                      <span className="t-name">{c?.name}</span>
                      {t.unread > 0 && <span className="nav-badge">{t.unread}</span>}
                    </span>
                    <span className="t-prev truncate" style={{ display: 'block' }}>
                      {t.subject}
                    </span>
                    <span className="t-prev truncate" style={{ display: 'block' }}>
                      {last.from === 'staff' ? '（職員）' : ''}
                      {last.body}
                    </span>
                    <span className="tiny muted">{fmtDateTime(last.at)}</span>
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && <Empty icon="search" title="該当する連絡はありません" />}
          </div>
        </Card>

        {selected ? (
          <Card
            title={`${child?.name}さんの連絡帳`}
            sub={`${selected.subject} ／ ${guardian?.name}（${guardian?.relation}）`}
            tight
            actions={
              <>
                <Badge tone={selected.status === '返信済' ? 'ok' : selected.status === '未読' ? 'warn' : 'info'}>
                  {selected.status}
                </Badge>
                <a href={`tel:${guardian?.tel}`} className="btn btn-default btn-sm" onClick={(e) => e.preventDefault()}>
                  <Icon name="phone" size={14} />
                  {guardian?.tel}
                </a>
              </>
            }
          >
            {child && (child.allergy !== 'なし' || child.medication !== 'なし') && (
              <div style={{ padding: '12px 16px 0' }}>
                <Note tone="warn" icon="alert">
                  アレルギー：{child.allergy} ／ 服薬：{child.medication}
                  {child.notes && ` ／ ${child.notes}`}
                </Note>
              </div>
            )}

            <div className="msg-list">
              {selected.messages.map((m) => (
                <div key={m.id} className={`msg ${m.from}`}>
                  <Avatar text={m.author.slice(0, 1)} />
                  <div style={{ minWidth: 0 }}>
                    <div className="msg-meta">
                      {m.author} ／ {fmtDateTime(m.at)}
                    </div>
                    <div className="msg-bubble">{m.body}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--divider)' }}>
              <div className="row gap-8 mb-8" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
                {[
                  '本日は元気に過ごしました。',
                  'おやつは完食しています。',
                  '活動に最後まで参加できました。',
                  'お迎えの時刻を確認させてください。',
                ].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setDraft((d) => (d ? `${d}${s}` : s))}
                  >
                    ＋ {s}
                  </button>
                ))}
              </div>
              <textarea
                value={draft}
                placeholder="保護者への返信を入力…"
                onChange={(e) => setDraft(e.target.value)}
              />
              <div className="row-between mt-8">
                <span className="tiny muted">
                  送信すると保護者アプリに通知され、連絡帳に記録が残ります。
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={send}
                  disabled={!draft.trim() || app.session.role === 'hq'}
                >
                  <Icon name="mail" size={15} />
                  返信を送信
                </button>
              </div>
            </div>
          </Card>
        ) : (
          <Card>
            <Empty icon="message" title="連絡を選択してください" />
          </Card>
        )}
      </div>

      {composing && (
        <Modal
          title="連絡帳を新規作成"
          onClose={() => setComposing(false)}
          foot={
            <>
              <button type="button" className="btn btn-default" onClick={() => setComposing(false)}>
                キャンセル
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setComposing(false);
                  app.toast('連絡帳を送信しました（デモ）');
                }}
              >
                送信
              </button>
            </>
          }
        >
          <div className="col gap-12">
            <div className="field">
              <label htmlFor="nc-child">宛先（児童）</label>
              <select id="nc-child" defaultValue="">
                <option value="" disabled>
                  選択してください
                </option>
                {threads.map((t) => (
                  <option key={t.id} value={t.childId}>
                    {childById(t.childId)?.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="nc-subject">件名</label>
              <input id="nc-subject" type="text" placeholder="本日の様子" />
            </div>
            <div className="field">
              <label htmlFor="nc-body">本文</label>
              <textarea id="nc-body" rows={6} placeholder="本日の活動の様子をお伝えします。" />
            </div>
            <label className="check">
              <input type="checkbox" defaultChecked />
              <span className="small">保護者アプリにプッシュ通知を送る</span>
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================
   職員間連絡
   ============================================================ */
function StaffView({ posts }) {
  const app = useApp();
  const [filter, setFilter] = useState('all');
  const [composing, setComposing] = useState(false);
  const [form, setForm] = useState({ category: '申し送り', title: '', body: '', mustRead: false, pinned: false });

  const members = staffOfFacility(app.facility.id);
  const categories = useMemo(() => ['all', ...new Set(posts.map((p) => p.category))], [posts]);

  const shown = posts
    .filter((p) => filter === 'all' || p.category === filter)
    .sort((a, b) => (a.pinned === b.pinned ? b.at.localeCompare(a.at) : a.pinned ? -1 : 1));

  const submit = () => {
    if (!form.title.trim()) return;
    app.addStaffPost({
      facilityId: app.facility.id,
      category: form.category,
      title: form.title,
      body: form.body,
      authorId: app.session.staffId,
      at: `${new Date().toISOString().slice(0, 10)}T13:25`,
      pinned: form.pinned,
      mustRead: form.mustRead,
    });
    setComposing(false);
    setForm({ category: '申し送り', title: '', body: '', mustRead: false, pinned: false });
    app.toast('申し送りを投稿しました');
  };

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="投稿" value={posts.length} unit="件" note="直近の申し送り・連絡" />
        <Stat
          label="必読で未読"
          value={posts.filter((p) => p.mustRead && !p.readBy.includes(app.session.staffId)).length}
          unit="件"
          tone="danger"
          note="あなたが確認していない必読事項"
        />
        <Stat label="固定表示" value={posts.filter((p) => p.pinned).length} unit="件" note="常に上部に表示" />
        <Stat label="職員数" value={members.length} unit="名" note={app.facility.short} />
      </div>

      <div className="toolbar">
        <Icon name="filter" size={15} />
        <div className="seg">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={filter === c ? 'on' : ''}
              onClick={() => setFilter(c)}
            >
              {c === 'all' ? 'すべて' : c}
            </button>
          ))}
        </div>
        <div className="grow" />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setComposing(true)}>
          <Icon name="plus" size={14} />
          申し送りを投稿
        </button>
      </div>

      <Card title="申し送り・掲示板" tight>
        <div>
          {shown.map((p) => {
            const author = staffById(p.authorId);
            const read = p.readBy.includes(app.session.staffId);
            return (
              <article key={p.id} className={`post-item${p.pinned ? ' pinned' : ''}`}>
                <div className="row-between">
                  <div className="row gap-8 wrap">
                    {p.pinned && (
                      <Badge tone="warn">
                        <Icon name="pin" size={11} />
                        固定
                      </Badge>
                    )}
                    {p.mustRead && <Badge tone="danger">必読</Badge>}
                    <Badge tone="muted">{p.category}</Badge>
                    <span className="strong">{p.title}</span>
                  </div>
                  <span className="tiny muted nowrap">{fmtDateTime(p.at)}</span>
                </div>

                <div className="post-body">{p.body}</div>

                <div className="row-between mt-12">
                  <span className="row gap-8">
                    <Avatar text={author?.initials ?? '?'} size="sm" />
                    <span className="tiny muted">
                      {author?.name} ／ {author?.jobTitle}
                    </span>
                  </span>
                  <span className="row gap-8">
                    <span className="tiny muted">
                      既読 {p.readBy.length}/{members.length}
                    </span>
                    <span className="read-chips">
                      {members.slice(0, 8).map((m) => (
                        <span
                          key={m.id}
                          className="avatar sm"
                          title={`${m.name}：${p.readBy.includes(m.id) ? '既読' : '未読'}`}
                          style={
                            p.readBy.includes(m.id)
                              ? undefined
                              : { background: 'var(--surface-3)', color: 'var(--text-muted)', opacity: 0.6 }
                          }
                        >
                          {m.initials}
                        </span>
                      ))}
                    </span>
                    {!read ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          app.markPostRead(p.id, app.session.staffId);
                          app.toast('既読にしました');
                        }}
                      >
                        <Icon name="check" size={13} />
                        既読にする
                      </button>
                    ) : (
                      <Badge tone="ok">確認済</Badge>
                    )}
                  </span>
                </div>
              </article>
            );
          })}
          {shown.length === 0 && <Empty icon="users" title="該当する投稿はありません" />}
        </div>
      </Card>

      {composing && (
        <Modal
          title="申し送りを投稿"
          onClose={() => setComposing(false)}
          foot={
            <>
              <button type="button" className="btn btn-default" onClick={() => setComposing(false)}>
                キャンセル
              </button>
              <button type="button" className="btn btn-primary" onClick={submit} disabled={!form.title.trim()}>
                投稿する
              </button>
            </>
          }
        >
          <div className="col gap-12">
            <div className="field">
              <label htmlFor="sp-cat">区分</label>
              <select
                id="sp-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {['申し送り', '連絡', 'ヒヤリハット共有', '研修'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="sp-title">
                件名 <span className="req">必須</span>
              </label>
              <input
                id="sp-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="【本日】〇〇さんの体調観察のお願い"
              />
            </div>
            <div className="field">
              <label htmlFor="sp-body">本文</label>
              <textarea
                id="sp-body"
                rows={6}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </div>
            <div className="row gap-16">
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.mustRead}
                  onChange={(e) => setForm({ ...form, mustRead: e.target.checked })}
                />
                <span className="small">必読にする（未読者に通知）</span>
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.pinned}
                  onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                />
                <span className="small">上部に固定</span>
              </label>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
