import { useMemo, useState } from 'react';
import { TODAY, childById, facilityById, staffById } from '../data/master.js';
import { DOC_CATEGORIES, DOC_STATUS } from '../data/records.js';
import { daysUntil, fmtMD } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, DL, Empty, Modal, Note, PageHead, SearchInput, Seg, Stat,
} from '../components/ui.jsx';

const CAT_ICON = {
  個別支援計画: 'file_text',
  アセスメント: 'chart',
  モニタリング記録: 'eye',
  'サービス提供実績記録票': 'doc',
  '契約書・重要事項説明書': 'save',
  '事故・ヒヤリハット報告': 'alert',
  避難訓練記録: 'home',
  '自己評価・保護者評価': 'star',
};

export default function DocumentsPage() {
  const app = useApp();
  const [cat, setCat] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);
  const scope = app.session.role === 'hq' ? 'all' : app.facility.id;

  const all = app.documents.filter((d) => scope === 'all' || d.facilityId === scope);

  const rows = useMemo(
    () =>
      all
        .filter((d) => cat === 'all' || d.category === cat)
        .filter((d) => {
          if (statusFilter === 'all') return true;
          if (statusFilter === 'due') return d.due && daysUntil(d.due, TODAY) <= 14 && d.status !== '承認済';
          return d.status === statusFilter;
        })
        .filter((d) => {
          if (!query) return true;
          const c = d.childId ? childById(d.childId) : null;
          return d.title.includes(query) || c?.name.includes(query) || d.note.includes(query);
        })
        .map((d) => ({ ...d, left: d.due ? daysUntil(d.due, TODAY) : null }))
        .sort((a, b) => {
          if (a.left == null) return 1;
          if (b.left == null) return -1;
          return a.left - b.left;
        }),
    [all, cat, statusFilter, query],
  );

  const overdue = all.filter((d) => d.due && daysUntil(d.due, TODAY) < 0 && d.status !== '承認済');
  const soon = all.filter(
    (d) => d.due && daysUntil(d.due, TODAY) >= 0 && daysUntil(d.due, TODAY) <= 7 && d.status !== '承認済',
  );

  const advance = (d) => {
    const next =
      d.status === '作成中'
        ? '確認待ち'
        : d.status === '確認待ち'
          ? '承認済'
          : d.status === '保護者同意待ち'
            ? '承認済'
            : '確認待ち';
    app.updateDocument(d.id, { status: next });
    setDetail({ ...d, status: next });
    app.toast(`「${d.title}」を${next}にしました`);
  };

  return (
    <div>
      <PageHead
        title="各種書類管理"
        lead="個別支援計画・モニタリング記録から実績記録票・訓練記録まで、期限と承認状況をまとめて管理します。"
      >
        <button type="button" className="btn btn-primary" onClick={() => app.toast('書類の新規作成を開きます（デモ）')}>
          <Icon name="plus" size={15} />
          書類を作成
        </button>
      </PageHead>

      <div className="grid grid-4">
        <Stat label="管理中の書類" value={all.length} unit="件" note={scope === 'all' ? '全事業所' : app.facility.short} />
        <Stat
          label="期限超過"
          value={overdue.length}
          unit="件"
          tone="danger"
          note={overdue.length ? '至急対応が必要です' : '超過はありません'}
        />
        <Stat label="7日以内に期限" value={soon.length} unit="件" tone="warn" note="準備を始めてください" />
        <Stat
          label="承認待ち"
          value={all.filter((d) => d.status === '確認待ち').length}
          unit="件"
          tone="info"
          note="管理者の確認待ち"
        />
      </div>

      {overdue.length > 0 && (
        <div className="mt-16">
          <Note tone="danger" icon="alert">
            <strong>期限を過ぎた書類が {overdue.length} 件あります。</strong>{' '}
            {overdue.map((d) => `${d.childId ? `${childById(d.childId)?.name}／` : ''}${d.title}`).join('、')}
          </Note>
        </div>
      )}

      <div className="toolbar mt-16">
        <SearchInput value={query} onChange={setQuery} placeholder="書類名・児童名で検索" width={230} />
        <span className="sep" />
        <select className="input-sm w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="all">すべての区分</option>
          {DOC_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Seg
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { key: 'all', label: 'すべて' },
            { key: 'due', label: '期限が近い' },
            { key: '作成中', label: '作成中' },
            { key: '確認待ち', label: '確認待ち' },
          ]}
        />
        <div className="grow" />
        <span className="small muted">{rows.length}件</span>
      </div>

      <Card title="書類一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>区分</th>
                <th className="sticky-col">書類名</th>
                <th>対象児童</th>
                {scope === 'all' && <th>事業所</th>}
                <th>担当</th>
                <th>作成日</th>
                <th>期限</th>
                <th>状態</th>
                <th className="num">版</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="clickable" onClick={() => setDetail(d)}>
                  <td>
                    <span className="row gap-8 nowrap">
                      <Icon name={CAT_ICON[d.category] ?? 'doc'} size={14} style={{ color: 'var(--text-muted)' }} />
                      <span className="tiny muted">{d.category}</span>
                    </span>
                  </td>
                  <td className="sticky-col">
                    <span className="strong">{d.title}</span>
                    {d.note && (
                      <>
                        <br />
                        <span className="tiny muted truncate" style={{ maxWidth: 320, display: 'inline-block' }}>
                          {d.note}
                        </span>
                      </>
                    )}
                  </td>
                  <td>
                    {d.childId ? (
                      <span className="row gap-8">
                        <Avatar text={childById(d.childId)?.initials ?? '?'} size="sm" />
                        <span className="small">{childById(d.childId)?.name}</span>
                      </span>
                    ) : (
                      <span className="tiny muted">事業所全体</span>
                    )}
                  </td>
                  {scope === 'all' && <td className="small">{facilityById(d.facilityId)?.short}</td>}
                  <td className="small">{staffById(d.ownerId)?.name}</td>
                  <td className="small muted nowrap">{fmtMD(d.createdAt)}</td>
                  <td className="nowrap">
                    {d.due ? (
                      <span className="row gap-8">
                        <span className="small">{fmtMD(d.due)}</span>
                        {d.status !== '承認済' && (
                          <Badge tone={d.left < 0 ? 'danger' : d.left <= 7 ? 'warn' : 'muted'}>
                            {d.left < 0 ? `${-d.left}日超過` : `残${d.left}日`}
                          </Badge>
                        )}
                      </span>
                    ) : (
                      <span className="tiny muted">—</span>
                    )}
                  </td>
                  <td>
                    <Badge tone={DOC_STATUS[d.status]?.tone ?? 'muted'}>{d.status}</Badge>
                  </td>
                  <td className="num muted">第{d.version}版</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty icon="file_text" title="該当する書類はありません" />}
        </div>
      </Card>

      {/* ---- 区分ごとのサマリ ---- */}
      <div className="grid grid-4 mt-16">
        {DOC_CATEGORIES.map((c) => {
          const list = all.filter((d) => d.category === c);
          const need = list.filter((d) => d.status !== '承認済').length;
          return (
            <div key={c} className="card">
              <div className="card-body">
                <div className="row gap-8">
                  <span className="lead-ico">
                    <Icon name={CAT_ICON[c] ?? 'doc'} size={15} />
                  </span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="small strong truncate">{c}</div>
                    <div className="tiny muted">
                      {list.length}件 ／ 対応中 {need}件
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {detail && (
        <Modal
          title={detail.title}
          onClose={() => setDetail(null)}
          foot={
            <>
              <button type="button" className="btn btn-default" onClick={() => app.toast('PDFを出力しました（デモ）')}>
                <Icon name="print" size={14} />
                PDF出力
              </button>
              <div className="grow" />
              <button type="button" className="btn btn-default" onClick={() => setDetail(null)}>
                閉じる
              </button>
              {app.session.role !== 'hq' && detail.status !== '承認済' && (
                <button type="button" className="btn btn-primary" onClick={() => advance(detail)}>
                  <Icon name="check" size={14} />
                  {detail.status === '作成中' ? '確認へ回す' : '承認する'}
                </button>
              )}
            </>
          }
        >
          <div className="col gap-12">
            <div className="row gap-8 wrap">
              <Badge tone={DOC_STATUS[detail.status]?.tone ?? 'muted'}>{detail.status}</Badge>
              <Badge tone="muted">{detail.category}</Badge>
              <Badge tone="muted">第{detail.version}版</Badge>
            </div>

            <DL
              rows={[
                ['対象児童', detail.childId ? childById(detail.childId)?.name : '事業所全体'],
                ['事業所', facilityById(detail.facilityId)?.name],
                ['担当者', staffById(detail.ownerId)?.name],
                ['作成日', fmtMD(detail.createdAt)],
                [
                  '期限',
                  detail.due
                    ? `${fmtMD(detail.due)}（${daysUntil(detail.due, TODAY) < 0 ? `${-daysUntil(detail.due, TODAY)}日超過` : `残${daysUntil(detail.due, TODAY)}日`}）`
                    : '—',
                ],
                ['備考', detail.note || '—'],
              ]}
            />

            {detail.category === '個別支援計画' && detail.childId && (
              <Card title="計画の主な内容（サンプル）">
                <DL
                  rows={[
                    ['総合的な支援方針', '安心して過ごせる環境の中で、自分の気持ちを言葉で伝える経験を積み重ねる。'],
                    ['長期目標（6か月）', '集団活動の中で、援助を求める場面で自分から声をかけられる。'],
                    ['短期目標（3か月）', '職員の言葉かけをきっかけに、困った場面でカードや言葉で意思表示ができる。'],
                    ['支援内容', '小集団での役割活動、視覚支援カードの活用、成功体験のふりかえり。'],
                    ['本人・家族の意向', childById(detail.childId)?.notes || '—'],
                  ]}
                />
              </Card>
            )}

            {detail.status === '保護者同意待ち' && (
              <Note icon="info">
                保護者の同意（署名）が完了すると承認済みになります。来所予定日に合わせて準備してください。
              </Note>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
