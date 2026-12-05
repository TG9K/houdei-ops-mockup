import { useEffect } from 'react';
import { Icon } from './Icon.jsx';

/* ---------- ページ見出し ---------- */
export function PageHead({ title, lead, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {lead && <div className="lead">{lead}</div>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

/* ---------- カード ---------- */
export function Card({ title, sub, actions, children, tight, className = '', foot }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {sub && <div className="sub muted">{sub}</div>}
          </div>
          {actions && <div className="row gap-8">{actions}</div>}
        </header>
      )}
      <div className={`card-body${tight ? ' tight' : ''}`}>{children}</div>
      {foot && <div className="card-foot">{foot}</div>}
    </section>
  );
}

/* ---------- バッジ ---------- */
export function Badge({ tone = 'muted', children, square }) {
  return <span className={`badge ${tone}${square ? ' square' : ''}`}>{children}</span>;
}

export function Dot({ tone = 'muted' }) {
  return <span className={`dot ${tone}`} />;
}

/* ---------- 数値タイル ---------- */
export function Stat({ label, value, unit, note, tone = '' }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  );
}

/* ---------- アバター ---------- */
export function Avatar({ text, size = '' }) {
  return <span className={`avatar ${size}`}>{text}</span>;
}

/* ---------- タブ ---------- */
export function Tabs({ items, value, onChange }) {
  return (
    <nav className="tabs" role="tablist">
      {items.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          className={value === t.key ? 'on' : ''}
          onClick={() => onChange(t.key)}
        >
          {t.icon && <Icon name={t.icon} size={15} />}
          {t.label}
          {t.count != null && <span className="count">{t.count}</span>}
        </button>
      ))}
    </nav>
  );
}

/* ---------- セグメント ---------- */
export function Seg({ items, value, onChange }) {
  return (
    <div className="seg">
      {items.map((s) => (
        <button
          key={s.key}
          type="button"
          className={value === s.key ? 'on' : ''}
          onClick={() => onChange(s.key)}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- 空状態 ---------- */
export function Empty({ icon = 'inbox', title = 'データがありません', body }) {
  return (
    <div className="empty">
      <Icon name={icon} size={34} strokeWidth={1.4} />
      <div className="empty-title">{title}</div>
      {body && <div className="small">{body}</div>}
    </div>
  );
}

/* ---------- 検索欄 ---------- */
export function SearchInput({ value, onChange, placeholder = '検索', width = 200 }) {
  return (
    <div className="search-box" style={{ width }}>
      <Icon name="search" size={14} />
      <input
        type="search"
        className="input-sm"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/* ---------- モーダル ---------- */
export function Modal({ title, onClose, children, foot, size = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size}`} role="dialog" aria-modal="true">
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="x-btn" onClick={onClose} aria-label="閉じる">
            <Icon name="x" size={17} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>
  );
}

/* ---------- 進捗バー ---------- */
export function Bar({ value, max = 100, tone = '' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="bar">
      <span className={tone} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- 注意ボックス ---------- */
export function Note({ tone = '', icon = 'info', children }) {
  return (
    <div className={`note ${tone}`}>
      <Icon name={icon} size={16} />
      <div>{children}</div>
    </div>
  );
}

/* ---------- 承認フロー ---------- */
export function FlowSteps({ steps }) {
  return (
    <div className="flow">
      {steps.map((s, i) => (
        <span key={`${s.role}-${i}`} className="row">
          {i > 0 && (
            <span className="flow-arrow">
              <Icon name="chevron_right" size={13} />
            </span>
          )}
          <span className={`flow-step ${s.state === 'todo' ? '' : s.state}`}>
            {s.state === 'done' && <Icon name="check" size={12} />}
            {s.state === 'rejected' && <Icon name="x" size={12} />}
            <span>
              {s.role}
              {s.name && <span className="muted">（{s.name}）</span>}
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}

/* ---------- 定義リスト ---------- */
export function DL({ rows }) {
  return (
    <dl className="dl">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt>{k}</dt>
          <dd>{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
