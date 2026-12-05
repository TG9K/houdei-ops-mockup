import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { APP_NAME, APP_SUB, COMPANY, ROLES, facilities } from '../data/master.js';
import { useApp } from '../store.jsx';
import { Icon } from './Icon.jsx';
import { Avatar } from './ui.jsx';

export const NAV_GROUPS = [
  {
    label: '日々の業務',
    items: [
      { to: '/dashboard', label: 'ダッシュボード', icon: 'grid' },
      { to: '/attendance', label: '出欠管理', icon: 'check_square' },
      { to: '/transport', label: '送迎管理', icon: 'car' },
      { to: '/contacts', label: '連絡管理', icon: 'message', badge: 'unread' },
      { to: '/activities', label: '活動管理', icon: 'palette' },
    ],
  },
  {
    label: '計画・記録',
    items: [
      { to: '/reservations', label: '予約管理', icon: 'calendar' },
      { to: '/staffing', label: '体制管理', icon: 'clock_users' },
      { to: '/documents', label: '各種書類管理', icon: 'file_text' },
    ],
  },
  {
    label: '管理',
    items: [
      { to: '/master', label: 'マスタ・DB管理', icon: 'database' },
      { to: '/requests', label: '申請・報告・記録', icon: 'inbox', badge: 'approval' },
    ],
  },
];

export function Layout() {
  const app = useApp();
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const unread = app.parentThreads
    .filter((t) => t.facilityId === app.facility?.id)
    .reduce((n, t) => n + t.unread, 0);

  const pendingApproval = app.requests.filter((r) => {
    if (r.status !== '申請中') return false;
    const now = r.flow.find((f) => f.state === 'now');
    if (!now) return false;
    if (app.session.role === 'hq') return now.role.startsWith('本部');
    if (app.session.role === 'manager') return now.role === '事業所管理者' && r.facilityId === app.facility.id;
    return false;
  }).length;

  const badgeValue = (kind) => {
    if (kind === 'unread') return unread || null;
    if (kind === 'approval') return pendingApproval || null;
    return null;
  };

  const currentLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => loc.pathname.startsWith(i.to))?.label ?? '';

  return (
    <div className={`shell${collapsed ? ' collapsed' : ''}`}>
      <aside className="rail">
        <div className="rail-brand">
          <span className="rail-logo">放</span>
          <span className="rail-brand-text">
            <span className="rail-brand-name">{APP_NAME}</span>
            <span className="rail-brand-sub">{APP_SUB}</span>
          </span>
        </div>

        <div className="rail-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.label}>
              <div className="rail-group-label">{collapsed ? '•••' : g.label}</div>
              {g.items.map((item) => {
                const b = badgeValue(item.badge);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                    title={item.label}
                  >
                    <span className="nav-ico">
                      <Icon name={item.icon} size={17} />
                    </span>
                    <span className="nav-label">{item.label}</span>
                    {b && <span className="nav-badge">{b}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </div>

        <div className="rail-foot">
          <button
            type="button"
            className="rail-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'メニューを開く' : 'メニューを閉じる'}
          >
            <Icon name={collapsed ? 'chevron_right' : 'chevron_left'} size={15} />
            {!collapsed && <span>メニューを閉じる</span>}
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <span className="topbar-title">{currentLabel}</span>
          <span className="demo-flag">DEMO</span>
          <div className="topbar-spacer" />

          <div className="row gap-8 hidden-sm">
            <span className="tiny muted">表示ロール</span>
            <div className="role-switch">
              {Object.values(ROLES).map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={app.session.role === r.key ? 'on' : ''}
                  onClick={() => app.switchRole(r.key)}
                  title={r.desc}
                >
                  {r.short}
                </button>
              ))}
            </div>
          </div>

          <label className="facility-select" title="表示中の事業所">
            <Icon name="building" size={14} />
            <select
              value={app.facility?.id ?? ''}
              onChange={(e) => app.setFacility(e.target.value)}
              disabled={app.session.role !== 'hq'}
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.short}
                </option>
              ))}
            </select>
          </label>

          <div style={{ position: 'relative' }}>
            <button type="button" className="user-chip" onClick={() => setMenuOpen((o) => !o)}>
              <Avatar text={app.me.initials} />
              <span className="col" style={{ lineHeight: 1.2, alignItems: 'flex-start' }}>
                <span className="small strong">{app.me.name}</span>
                <span className="tiny muted">{ROLES[app.session.role].label}</span>
              </span>
              <Icon name="chevron_down" size={13} />
            </button>
            {menuOpen && (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 30 }}
                  onClick={() => setMenuOpen(false)}
                />
                <div
                  className="card"
                  style={{
                    position: 'absolute', right: 0, top: 'calc(100% + 6px)',
                    width: 250, zIndex: 40, boxShadow: 'var(--sh-3)',
                  }}
                >
                  <div className="card-body" style={{ padding: 12 }}>
                    <div className="row gap-8">
                      <Avatar text={app.me.initials} size="lg" />
                      <div style={{ lineHeight: 1.35 }}>
                        <div className="strong">{app.me.name}</div>
                        <div className="tiny muted">{app.me.jobTitle}</div>
                      </div>
                    </div>
                    <div className="tiny muted mt-8">{COMPANY}</div>
                    <div className="tiny muted">{app.facility?.name}</div>
                  </div>
                  <div className="card-foot" style={{ padding: 8 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-block"
                      onClick={() => {
                        app.logout();
                        nav('/');
                      }}
                    >
                      <Icon name="logout" size={15} />
                      ログアウト
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="content">
          <div className="content-inner">
            <Outlet />
          </div>
        </main>
      </div>

      <div className="toast-area">
        {app.toasts.map((t) => (
          <div key={t.id} className="toast">
            <span className={`dot ${t.tone}`} />
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
