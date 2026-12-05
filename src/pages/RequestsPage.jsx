import { useMemo, useState } from 'react';
import { TODAY, facilityById, staffById } from '../data/master.js';
import { REQUEST_TYPES, REQ_STATUS } from '../data/records.js';
import { fmtDateTime, fmtMD, yen } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, Empty, FlowSteps, Modal, Note, PageHead, SearchInput, Seg, Stat, Tabs,
} from '../components/ui.jsx';

const TYPE_ORDER = ['有給申請', '立替精算', '小口現金', 'ヒヤリハット', '備品購入申請'];

export default function RequestsPage() {
  const app = useApp();
  const [tab, setTab] = useState('all');
  const [scopeFilter, setScopeFilter] = useState('todo');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [composing, setComposing] = useState(null);
  const { role } = app.session;

  const visible = app.requests.filter((r) =>
    role === 'hq' ? true : r.facilityId === app.facility.id,
  );

  const needsMe = (r) => {
    const now = r.flow.find((f) => f.state === 'now');
    if (!now || r.status !== '申請中') return false;
    if (role === 'hq') return now.role.startsWith('本部');
    if (role === 'manager') return now.role === '事業所管理者';
    return false;
  };

  const rows = useMemo(() => {
    let out = visible;
    if (tab !== 'all') out = out.filter((r) => r.type === tab);
    if (scopeFilter === 'todo') {
      out = role === 'staff' ? out.filter((r) => r.applicantId === app.session.staffId) : out.filter(needsMe);
    } else if (scopeFilter === 'mine') {
      out = out.filter((r) => r.applicantId === app.session.staffId);
    } else if (scopeFilter === 'open') {
      out = out.filter((r) => r.status === '申請中' || r.status === '差戻し');
    }
    if (query) {
      out = out.filter(
        (r) => r.title.includes(query) || staffById(r.applicantId)?.name.includes(query),
      );
    }
    return out.slice().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, tab, scopeFilter, query, role, app.session.staffId]);

  const selected = visible.find((r) => r.id === selectedId) ?? rows[0] ?? null;

  const pendingCount = visible.filter(needsMe).length;
  const myOpen = visible.filter(
    (r) => r.applicantId === app.session.staffId && (r.status === '申請中' || r.status === '差戻し'),
  ).length;
  const monthAmount = visible
    .filter((r) => r.amount && r.submittedAt.slice(0, 7) === TODAY.slice(0, 7))
    .reduce((n, r) => n + r.amount, 0);

  return (
    <div>
      <PageHead
        title="各種申請・報告・記録"
        lead="有給申請、出納・立替精算、ヒヤリハット報告、本部への備品購入申請をまとめて扱います。"
      >
        <div className="row gap-8">
          {TYPE_ORDER.map((t) => (
            <button
              key={t}
              type="button"
              className="btn btn-default btn-sm"
              onClick={() => setComposing(t)}
            >
              <Icon name={REQUEST_TYPES[t].icon} size={14} />
              {t}
            </button>
          ))}
        </div>
      </PageHead>

      <div className="grid grid-4">
        <Stat
          label={role === 'staff' ? '自分の申請中' : 'あなたの承認待ち'}
          value={role === 'staff' ? myOpen : pendingCount}
          unit="件"
          tone={(role === 'staff' ? myOpen : pendingCount) ? 'warn' : ''}
          note={role === 'staff' ? '承認を待っている申請' : '対応が必要です'}
        />
        <Stat
          label="今月の申請"
          value={visible.filter((r) => r.submittedAt.slice(0, 7) === TODAY.slice(0, 7)).length}
          unit="件"
          note={`${TODAY.slice(0, 7).replace('-', '年')}月`}
        />
        <Stat label="今月の申請金額" value={yen(monthAmount)} note="立替・小口・備品購入の合計" />
        <Stat
          label="ヒヤリハット"
          value={visible.filter((r) => r.type === 'ヒヤリハット').length}
          unit="件"
          tone="danger"
          note="再発防止策を全事業所へ共有"
        />
      </div>

      <div className="mt-16">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'all', label: 'すべて', icon: 'inbox' },
            ...TYPE_ORDER.map((t) => ({
              key: t,
              label: t,
              icon: REQUEST_TYPES[t].icon,
              count: visible.filter((r) => r.type === t).length || undefined,
            })),
          ]}
        />
      </div>

      <div className="toolbar">
        <Seg
          value={scopeFilter}
          onChange={setScopeFilter}
          items={[
            { key: 'todo', label: role === 'staff' ? '自分の申請' : '要対応' },
            { key: 'open', label: '進行中' },
            { key: 'mine', label: '自分が申請' },
            { key: 'all', label: 'すべて' },
          ]}
        />
        <span className="sep" />
        <SearchInput value={query} onChange={setQuery} placeholder="件名・申請者で検索" width={220} />
        <div className="grow" />
        <span className="small muted">{rows.length}件</span>
      </div>

      <div className="req-layout">
        <Card title="申請一覧" tight>
          <div style={{ maxHeight: 640, overflowY: 'auto' }}>
            {rows.map((r) => {
              const t = REQUEST_TYPES[r.type];
              const applicant = staffById(r.applicantId);
              return (
                <div
                  key={r.id}
                  className={`req-row${selected?.id === r.id ? ' on' : ''}`}
                  onClick={() => setSelectedId(r.id)}
                >
                  <span className={`req-type-ico ${t.tone}`}>
                    <Icon name={t.icon} size={15} />
                  </span>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="row gap-8">
                      <span className="strong truncate">{r.title}</span>
                      {needsMe(r) && <Badge tone="warn">要対応</Badge>}
                    </span>
                    <span className="tiny muted">
                      {r.type} ／ {applicant?.name}
                      {role === 'hq' && ` ／ ${facilityById(r.facilityId)?.short}`} ／{' '}
                      {fmtDateTime(r.submittedAt)}
                    </span>
                  </span>
                  <span className="col gap-4" style={{ alignItems: 'flex-end' }}>
                    <Badge tone={REQ_STATUS[r.status].tone}>{r.status}</Badge>
                    {r.amount != null && <span className="tiny mono">{yen(r.amount)}</span>}
                  </span>
                </div>
              );
            })}
            {rows.length === 0 && <Empty icon="check" title="該当する申請はありません" />}
          </div>
        </Card>

        {selected ? (
          <RequestDetail request={selected} needsMe={needsMe(selected)} />
        ) : (
          <Card>
            <Empty icon="inbox" title="申請を選択してください" />
          </Card>
        )}
      </div>

      {composing && <ComposeModal type={composing} onClose={() => setComposing(null)} />}
    </div>
  );
}

/* ============================================================
   申請の詳細
   ============================================================ */
function RequestDetail({ request: r, needsMe }) {
  const app = useApp();
  const [comment, setComment] = useState('');
  const applicant = staffById(r.applicantId);

  const decide = (decision) => {
    app.decideRequest(r.id, decision, comment, app.me.name);
    setComment('');
    app.toast(decision === 'approve' ? '承認しました' : '差し戻しました', decision === 'approve' ? 'ok' : 'warn');
  };

  return (
    <div className="col gap-16">
      <Card
        title={r.title}
        sub={`${r.type} ／ ${facilityById(r.facilityId)?.name ?? '本部'}`}
        actions={<Badge tone={REQ_STATUS[r.status].tone}>{r.status}</Badge>}
      >
        <div className="row gap-12">
          <Avatar text={applicant?.initials ?? '?'} size="lg" />
          <div className="grow">
            <div className="strong">{applicant?.name}</div>
            <div className="tiny muted">
              {applicant?.jobTitle} ／ 申請 {fmtDateTime(r.submittedAt)}
            </div>
          </div>
          {r.amount != null && (
            <div className="right">
              <div className="tiny muted">申請金額</div>
              <div className="strong" style={{ fontSize: 'var(--fs-lg)' }}>
                {yen(r.amount)}
              </div>
            </div>
          )}
        </div>

        <div className="mt-16">
          <div className="field-label">承認フロー</div>
          <div className="mt-8">
            <FlowSteps steps={r.flow} />
          </div>
        </div>

        <div className="mt-16">
          <ul className="timeline">
            {r.flow
              .filter((f) => f.at || f.comment)
              .map((f, i) => (
                <li key={`${f.role}-${i}`} className={`tl-item${f.state === 'done' ? ' done' : ''}`}>
                  <span className="small strong">
                    {f.role}
                    {f.name && `：${f.name}`}
                  </span>
                  {f.at && <span className="tiny muted"> ／ {fmtDateTime(f.at)}</span>}
                  {f.comment && (
                    <div className={`note ${f.state === 'rejected' ? 'danger' : ''} mt-4`} style={{ marginTop: 6 }}>
                      <Icon name="message" size={15} />
                      <div>{f.comment}</div>
                    </div>
                  )}
                </li>
              ))}
          </ul>
        </div>
      </Card>

      <Card title="申請内容">
        <dl className="dl">
          {Object.entries(r.detail).map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd style={{ lineHeight: 1.85 }}>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {r.type === 'ヒヤリハット' && (
        <Note icon="info">
          ヒヤリハット報告は本部承認後、全事業所の職員間連絡に自動で共有されます。
        </Note>
      )}

      {needsMe && (
        <Card title="承認・差戻し">
          <div className="field">
            <label htmlFor="rq-comment">コメント（差戻しの場合は理由を必ず記入）</label>
            <textarea
              id="rq-comment"
              rows={3}
              value={comment}
              placeholder="内容を確認しました。"
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <div className="row gap-8 mt-12" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => decide('reject')}
              disabled={!comment.trim()}
              title={!comment.trim() ? '差戻しには理由の記入が必要です' : ''}
            >
              <Icon name="x" size={15} />
              差し戻す
            </button>
            <button type="button" className="btn btn-primary" onClick={() => decide('approve')}>
              <Icon name="check" size={15} />
              承認する
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ============================================================
   新規申請
   ============================================================ */
const FORM_FIELDS = {
  有給申請: [
    { key: '取得日', type: 'date' },
    { key: '日数', type: 'text', placeholder: '1.0日' },
    { key: '区分', type: 'select', options: ['年次有給休暇', '特別休暇', '慶弔休暇'] },
    { key: '理由', type: 'textarea' },
    { key: '代替要員', type: 'text', placeholder: '調整済み／未調整' },
  ],
  立替精算: [
    { key: '立替日', type: 'date' },
    { key: '金額', type: 'number', placeholder: '4260' },
    { key: '内訳', type: 'textarea' },
    { key: '購入先', type: 'text' },
    { key: '領収書', type: 'select', options: ['添付あり', '添付なし（理由を記載）'] },
  ],
  小口現金: [
    { key: '期間', type: 'text', placeholder: '2026/08/24 - 2026/08/30' },
    { key: '支出合計', type: 'number' },
    { key: '主な支出', type: 'textarea' },
    { key: '補充希望', type: 'number' },
  ],
  ヒヤリハット: [
    { key: '発生日時', type: 'text', placeholder: '2026-08-27 15:30' },
    { key: '発生場所', type: 'text' },
    { key: '対象児童', type: 'text' },
    { key: '発生状況', type: 'textarea' },
    { key: '要因', type: 'textarea' },
    { key: '対応', type: 'textarea' },
    { key: '再発防止', type: 'textarea' },
    { key: 'けがの有無', type: 'select', options: ['なし', 'あり（軽微）', 'あり（受診）'] },
  ],
  備品購入申請: [
    { key: '品目', type: 'text' },
    { key: '数量', type: 'text' },
    { key: '単価', type: 'number' },
    { key: '希望納期', type: 'date' },
    { key: '理由', type: 'textarea' },
    { key: '購入先', type: 'text' },
  ],
};

function ComposeModal({ type, onClose }) {
  const app = useApp();
  const [title, setTitle] = useState('');
  const [values, setValues] = useState({});
  const fields = FORM_FIELDS[type] ?? [];

  const submit = (asDraft) => {
    const flow = [{ role: '申請者', name: app.me.name, state: asDraft ? 'todo' : 'done', at: asDraft ? '' : `${TODAY}T13:25`, comment: '' }];
    if (!asDraft) {
      flow.push({ role: '事業所管理者', name: '', state: 'now', at: '', comment: '' });
      if (type === '備品購入申請' || type === 'ヒヤリハット') {
        flow.push({ role: '本部', name: '', state: 'todo', at: '', comment: '' });
      }
      if (type === '立替精算' || type === '小口現金') {
        flow.push({ role: '本部経理', name: '', state: 'todo', at: '', comment: '' });
      }
    }
    const amountKey = ['金額', '支出合計', '単価'].find((k) => values[k]);
    app.submitRequest({
      type,
      title: title || `${type}（${fmtMD(TODAY)}）`,
      applicantId: app.session.staffId,
      facilityId: app.facility.id,
      submittedAt: `${TODAY}T13:25`,
      amount: amountKey ? Number(values[amountKey]) : null,
      status: asDraft ? '下書き' : '申請中',
      detail: values,
      flow,
    });
    onClose();
    app.toast(asDraft ? '下書きを保存しました' : `${type}を提出しました`);
  };

  return (
    <Modal
      title={`${type}の作成`}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="btn btn-default" onClick={onClose}>
            キャンセル
          </button>
          <button type="button" className="btn btn-default" onClick={() => submit(true)}>
            下書き保存
          </button>
          <button type="button" className="btn btn-primary" onClick={() => submit(false)}>
            <Icon name="arrow_right" size={15} />
            提出する
          </button>
        </>
      }
    >
      <div className="col gap-12">
        <Note icon="info">
          提出すると
          {type === '有給申請'
            ? '事業所管理者'
            : type === '備品購入申請' || type === 'ヒヤリハット'
              ? '事業所管理者 → 本部'
              : '事業所管理者 → 本部経理'}
          の順に承認されます。
        </Note>

        <div className="field">
          <label htmlFor="rq-title">件名</label>
          <input
            id="rq-title"
            type="text"
            value={title}
            placeholder={`${type}（${fmtMD(TODAY)}）`}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {fields.map((f) => (
          <div className="field" key={f.key}>
            <label htmlFor={`rq-${f.key}`}>{f.key}</label>
            {f.type === 'textarea' ? (
              <textarea
                id={`rq-${f.key}`}
                rows={3}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            ) : f.type === 'select' ? (
              <select
                id={`rq-${f.key}`}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              >
                <option value="">選択してください</option>
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                id={`rq-${f.key}`}
                type={f.type}
                value={values[f.key] ?? ''}
                placeholder={f.placeholder}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            )}
          </div>
        ))}

        {(type === '立替精算' || type === '備品購入申請') && (
          <div className="field">
            <label>領収書・見積書の添付</label>
            <div
              style={{
                border: '1px dashed var(--border-strong)',
                borderRadius: 'var(--r-md)',
                padding: '18px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: 'var(--fs-sm)',
              }}
            >
              <Icon name="download" size={20} />
              <div className="mt-4">ここにファイルをドラッグ、またはクリックして選択</div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
