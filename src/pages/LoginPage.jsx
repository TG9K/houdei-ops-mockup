import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { APP_NAME, APP_SUB, COMPANY, ROLES, staffById } from '../data/master.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import { Avatar } from '../components/ui.jsx';

const DEMO_ACCOUNTS = [
  { staffId: 's90', loginId: 'ohno.y', role: 'hq' },
  { staffId: 's01', loginId: 'sato.m', role: 'manager' },
  { staffId: 's02', loginId: 'tanaka.k', role: 'staff' },
];

export default function LoginPage() {
  const app = useApp();
  const nav = useNavigate();
  const [loginId, setLoginId] = useState('sato.m');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const acct = DEMO_ACCOUNTS.find((a) => a.loginId === loginId.trim());
    if (!acct) {
      setError('IDまたはパスワードが正しくありません。デモアカウントからお選びください。');
      return;
    }
    setError('');
    setBusy(true);
    setTimeout(() => {
      app.login(acct.staffId);
      nav('/dashboard');
    }, 320);
  };

  const quick = (acct) => {
    setLoginId(acct.loginId);
    setPassword('demo1234');
    setError('');
    setBusy(true);
    setTimeout(() => {
      app.login(acct.staffId);
      nav('/dashboard');
    }, 260);
  };

  return (
    <div className="login">
      {/* ---- 左：ブランド面 ---- */}
      <div className="login-brand">
        <div className="login-brand-inner">
          <div className="row gap-12">
            <span className="login-logo">ハ</span>
            <div>
              <div className="login-title">{APP_NAME}</div>
              <div className="login-subtitle">{APP_SUB}</div>
            </div>
          </div>

          <p className="login-copy">
            出欠・送迎・活動・体制・書類まで、放課後等デイサービスの一日を
            ひとつの画面で。記録の二重入力をなくし、支援に向き合う時間を増やします。
          </p>

          <ul className="login-features">
            {[
              ['check_square', '出欠から実績記録票まで一気通貫'],
              ['car', '便編成と乗車記録をその場で'],
              ['message', '保護者連絡と職員申し送りを集約'],
              ['inbox', '有給・出納・備品申請を本部へ電子申請'],
            ].map(([icon, text]) => (
              <li key={text}>
                <span className="login-feature-ico">
                  <Icon name={icon} size={15} />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <div className="login-brand-foot">{COMPANY}</div>
        </div>
      </div>

      {/* ---- 右：フォーム ---- */}
      <div className="login-form-side">
        <form className="login-card" onSubmit={submit}>
          <h1 className="login-h1">ログイン</h1>
          <p className="muted small">職員IDとパスワードを入力してください。</p>

          <div className="field mt-16">
            <label htmlFor="loginId">職員ID</label>
            <input
              id="loginId"
              type="text"
              value={loginId}
              autoComplete="username"
              onChange={(e) => setLoginId(e.target.value)}
            />
          </div>

          <div className="field mt-12">
            <label htmlFor="password">パスワード</label>
            <input
              id="password"
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="row-between mt-12">
            <label className="check">
              <input type="checkbox" defaultChecked />
              <span className="small">この端末でログイン状態を保持する</span>
            </label>
            <a href="#reset" className="small" onClick={(e) => e.preventDefault()}>
              パスワードをお忘れですか
            </a>
          </div>

          {error && (
            <div className="note danger mt-12">
              <Icon name="alert" size={16} />
              <div>{error}</div>
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-block mt-16" disabled={busy}>
            {busy ? 'ログイン中…' : 'ログイン'}
          </button>

          <div className="login-divider">
            <span>デモ用アカウントで入る</span>
          </div>

          <div className="login-accounts">
            {DEMO_ACCOUNTS.map((a) => {
              const s = staffById(a.staffId);
              return (
                <button
                  key={a.staffId}
                  type="button"
                  className="login-account"
                  onClick={() => quick(a)}
                >
                  <Avatar text={s.initials} size="lg" />
                  <span className="grow" style={{ textAlign: 'left', lineHeight: 1.4 }}>
                    <span className="strong">{ROLES[a.role].label}</span>
                    <br />
                    <span className="tiny muted">
                      {s.name}（{a.loginId}）
                    </span>
                  </span>
                  <Icon name="arrow_right" size={15} />
                </button>
              );
            })}
          </div>

          <p className="tiny muted mt-16 center">
            これは画面確認用のモックアップです。表示されている児童・職員・事業所はすべて架空のものです。
          </p>
        </form>
      </div>
    </div>
  );
}
