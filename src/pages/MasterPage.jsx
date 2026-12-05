import { useState } from 'react';
import {
  TODAY, children, childrenOfFacility, facilities, facilityById, guardianById, guardians,
  schools, staff, staffOfFacility, vehicles,
} from '../data/master.js';
import { ageOf, daysUntil, fmtMD, WD } from '../lib/date.js';
import { useApp } from '../store.jsx';
import { Icon } from '../components/Icon.jsx';
import {
  Avatar, Badge, Card, DL, Empty, Modal, Note, PageHead, SearchInput, Stat, Tabs,
} from '../components/ui.jsx';

export default function MasterPage() {
  const app = useApp();
  const [tab, setTab] = useState('children');
  const isHQ = app.session.role === 'hq';
  const canEdit = app.canApprove;

  const scopedChildren = isHQ ? children : childrenOfFacility(app.facility.id);
  const scopedStaff = isHQ ? staff : staffOfFacility(app.facility.id);
  const scopedGuardians = isHQ
    ? guardians
    : guardians.filter((g) => scopedChildren.some((c) => c.guardianId === g.id));
  const scopedVehicles = isHQ ? vehicles : vehicles.filter((v) => v.facilityId === app.facility.id);

  return (
    <div>
      <PageHead
        title="マスタ・データベース管理"
        lead="児童・保護者・職員・車両・事業所の基本情報を管理します。"
      >
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={() => app.toast('新規登録フォームを開きます（デモ）')}>
            <Icon name="plus" size={15} />
            新規登録
          </button>
        )}
      </PageHead>

      {!canEdit && (
        <Note icon="lock">
          一般職員の権限では閲覧のみ可能です。登録・編集は事業所管理者以上が行います。
        </Note>
      )}

      <div className="mt-16">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'children', label: '児童情報', icon: 'heart', count: scopedChildren.length },
            { key: 'guardians', label: '保護者情報', icon: 'users', count: scopedGuardians.length },
            { key: 'staff', label: '職員情報', icon: 'user', count: scopedStaff.length },
            { key: 'vehicles', label: '車両', icon: 'car', count: scopedVehicles.length },
            { key: 'facilities', label: '事業所', icon: 'building', count: facilities.length },
          ]}
        />
      </div>

      {tab === 'children' && <ChildrenTab list={scopedChildren} isHQ={isHQ} />}
      {tab === 'guardians' && <GuardiansTab list={scopedGuardians} />}
      {tab === 'staff' && <StaffTab list={scopedStaff} isHQ={isHQ} />}
      {tab === 'vehicles' && <VehiclesTab list={scopedVehicles} isHQ={isHQ} />}
      {tab === 'facilities' && <FacilitiesTab />}
    </div>
  );
}

/* ============================================================
   児童
   ============================================================ */
function ChildrenTab({ list, isHQ }) {
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState(null);

  const rows = list.filter(
    (c) =>
      !query ||
      c.name.includes(query) ||
      c.kana.includes(query) ||
      c.school.includes(query) ||
      c.jukyushaNo.includes(query),
  );

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="登録児童" value={list.length} unit="名" note="契約中の児童" />
        <Stat
          label="送迎あり"
          value={list.filter((c) => c.transport.go || c.transport.back).length}
          unit="名"
          note="行き・帰りいずれかの送迎あり"
        />
        <Stat
          label="配慮事項あり"
          value={list.filter((c) => c.allergy !== 'なし' || c.medication !== 'なし' || c.kaigo).length}
          unit="名"
          tone="warn"
          note="アレルギー・服薬・介助"
        />
        <Stat
          label="計画期限が30日以内"
          value={list.filter((c) => daysUntil(c.planDue, TODAY) <= 30).length}
          unit="名"
          tone="info"
          note="個別支援計画の更新対象"
        />
      </div>

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="氏名・学校・受給者証番号" width={250} />
        <div className="grow" />
        <span className="small muted">{rows.length}名</span>
      </div>

      <Card title="児童一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th className="sticky-col">氏名</th>
                <th>年齢／学年</th>
                <th>学校</th>
                {isHQ && <th>事業所</th>}
                <th>受給者証番号</th>
                <th className="num">支給量</th>
                <th>上限区分</th>
                <th>利用曜日</th>
                <th>送迎</th>
                <th>配慮</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => setDetail(c)}>
                  <td className="sticky-col">
                    <span className="row gap-8">
                      <Avatar text={c.initials} />
                      <span>
                        <span className="strong">{c.name}</span>
                        <br />
                        <span className="tiny muted">{c.kana}</span>
                      </span>
                    </span>
                  </td>
                  <td className="small nowrap">
                    {ageOf(c.birthday, TODAY)}歳
                    <br />
                    <span className="tiny muted">{c.grade}</span>
                  </td>
                  <td className="small">{c.school}</td>
                  {isHQ && <td className="small">{facilityById(c.facilityId)?.short}</td>}
                  <td className="mono small">{c.jukyushaNo}</td>
                  <td className="num">{c.shikyuryo}日</td>
                  <td>
                    <Badge tone={c.jogenKubun === '0円' ? 'muted' : 'info'}>{c.jogenKubun}</Badge>
                  </td>
                  <td className="small nowrap">{c.weekdays.map((w) => WD[w]).join('')}</td>
                  <td className="small nowrap">
                    {[c.transport.go && '往', c.transport.back && '復'].filter(Boolean).join('・') || '—'}
                  </td>
                  <td>
                    <span className="row gap-4">
                      {c.allergy !== 'なし' && <Badge tone="danger">ア</Badge>}
                      {c.medication !== 'なし' && <Badge tone="warn">薬</Badge>}
                      {c.kaigo && <Badge tone="info">介</Badge>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty icon="search" title="該当する児童はいません" />}
        </div>
      </Card>

      {detail && <ChildModal child={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function ChildModal({ child: c, onClose }) {
  const g = guardianById(c.guardianId);
  return (
    <Modal title={`${c.name} さんの情報`} size="wide" onClose={onClose}>
      <div className="col gap-16">
        <div className="row gap-12">
          <Avatar text={c.initials} size="lg" />
          <div className="grow">
            <div className="row gap-8">
              <span className="strong" style={{ fontSize: 'var(--fs-md)' }}>
                {c.name}
              </span>
              <span className="tiny muted">{c.kana}</span>
            </div>
            <div className="tiny muted">
              {ageOf(c.birthday, TODAY)}歳（{fmtMD(c.birthday)}生） ／ {c.grade} ／ {c.school}
            </div>
          </div>
          <div className="row gap-4">
            {c.allergy !== 'なし' && <Badge tone="danger">アレルギー</Badge>}
            {c.medication !== 'なし' && <Badge tone="warn">服薬あり</Badge>}
            {c.kaigo && <Badge tone="info">介助あり</Badge>}
          </div>
        </div>

        {(c.allergy !== 'なし' || c.medication !== 'なし' || c.kaigo) && (
          <Note tone="warn" icon="alert">
            アレルギー：{c.allergy} ／ 服薬：{c.medication}
            {c.kaigo && ` ／ 介助：${c.kaigo}`}
          </Note>
        )}

        <div className="grid grid-2">
          <Card title="受給者証・契約">
            <DL
              rows={[
                ['受給者証番号', <span className="mono">{c.jukyushaNo}</span>],
                ['支給量', `${c.shikyuryo}日／月`],
                ['契約支給量', `${c.contractDays}日／月`],
                ['負担上限月額', c.jogenKubun],
                ['障害種別', c.disability],
                ['手帳', c.ryoikuTecho],
                ['契約日', fmtMD(c.contractedAt)],
                ['利用曜日', c.weekdays.map((w) => WD[w]).join('・')],
              ]}
            />
          </Card>

          <Card title="保護者・緊急連絡先">
            <DL
              rows={[
                ['保護者', `${g?.name}（${g?.relation}）`],
                ['携帯', g?.tel],
                ['自宅', g?.tel2 || '—'],
                ['メール', g?.email],
                ['住所', g?.address],
                ['緊急連絡先', g?.emergency],
              ]}
            />
          </Card>
        </div>

        <div className="grid grid-2">
          <Card title="送迎">
            <DL
              rows={[
                ['行き（迎え）', c.transport.go ? c.transport.goPlace : 'なし（' + c.transport.goPlace + '）'],
                ['帰り（送り）', c.transport.back ? c.transport.backPlace : 'なし（' + c.transport.backPlace + '）'],
              ]}
            />
          </Card>

          <Card title="支援上の留意点">
            <DL
              rows={[
                ['特記事項', c.notes || '—'],
                ['個別支援計画 期限', `${fmtMD(c.planDue)}（残${daysUntil(c.planDue, TODAY)}日）`],
                ['モニタリング 期限', `${fmtMD(c.monitoringDue)}（残${daysUntil(c.monitoringDue, TODAY)}日）`],
              ]}
            />
          </Card>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================================
   保護者
   ============================================================ */
function GuardiansTab({ list }) {
  const [query, setQuery] = useState('');
  const rows = list.filter((g) => !query || g.name.includes(query) || g.kana.includes(query) || g.address.includes(query));

  return (
    <div className="col gap-16">
      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="氏名・住所で検索" width={250} />
        <div className="grow" />
        <span className="small muted">{rows.length}件</span>
      </div>

      <Card title="保護者一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th className="sticky-col">氏名</th>
                <th>続柄</th>
                <th>対象児童</th>
                <th>携帯</th>
                <th>自宅</th>
                <th>メール</th>
                <th>住所</th>
                <th>緊急連絡先</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => {
                const kids = children.filter((c) => c.guardianId === g.id);
                return (
                  <tr key={g.id}>
                    <td className="sticky-col">
                      <span className="row gap-8">
                        <Avatar text={g.name.slice(0, 1)} size="sm" />
                        <span>
                          <span className="strong">{g.name}</span>
                          <br />
                          <span className="tiny muted">{g.kana}</span>
                        </span>
                      </span>
                    </td>
                    <td className="small">{g.relation}</td>
                    <td className="small">{kids.map((c) => c.name).join('、') || '—'}</td>
                    <td className="mono small nowrap">{g.tel}</td>
                    <td className="mono small nowrap">{g.tel2 || '—'}</td>
                    <td className="small">{g.email}</td>
                    <td className="small muted">{g.address}</td>
                    <td className="small muted">{g.emergency}</td>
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
   職員
   ============================================================ */
function StaffTab({ list, isHQ }) {
  const [query, setQuery] = useState('');
  const rows = list.filter((s) => !query || s.name.includes(query) || s.kana.includes(query) || s.jobTitle.includes(query));

  const fulltime = list.filter((s) => s.employment === '常勤').length;

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="在籍職員" value={list.length} unit="名" />
        <Stat label="常勤" value={fulltime} unit="名" note={`非常勤 ${list.length - fulltime}名`} />
        <Stat
          label="運転可"
          value={list.filter((s) => s.canDrive).length}
          unit="名"
          note="送迎の運転を担当できる職員"
        />
        <Stat
          label="有給残の合計"
          value={list.reduce((n, s) => n + s.paidLeaveLeft, 0).toFixed(1)}
          unit="日"
          note="年次有給休暇の残日数"
        />
      </div>

      <div className="toolbar">
        <SearchInput value={query} onChange={setQuery} placeholder="氏名・職種で検索" width={250} />
        <div className="grow" />
        <span className="small muted">{rows.length}名</span>
      </div>

      <Card title="職員一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th className="sticky-col">氏名</th>
                <th>職種</th>
                {isHQ && <th>所属</th>}
                <th>雇用形態</th>
                <th className="num">所定時間</th>
                <th>資格</th>
                <th>権限</th>
                <th>運転</th>
                <th>入職日</th>
                <th className="num">有給残</th>
                <th>連絡先</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="sticky-col">
                    <span className="row gap-8">
                      <Avatar text={s.initials} />
                      <span>
                        <span className="strong">{s.name}</span>
                        <br />
                        <span className="tiny muted">{s.kana}</span>
                      </span>
                    </span>
                  </td>
                  <td className="small">{s.jobTitle}</td>
                  {isHQ && (
                    <td className="small">{s.facilityId === 'hq' ? '本部' : facilityById(s.facilityId)?.short}</td>
                  )}
                  <td>
                    <Badge tone={s.employment === '常勤' ? 'brand' : 'muted'}>{s.employment}</Badge>
                  </td>
                  <td className="num small">{s.weeklyHours}h/週</td>
                  <td className="small muted">{s.quals.join('、')}</td>
                  <td>
                    <Badge tone={s.authRole === 'hq' ? 'info' : s.authRole === 'manager' ? 'brand' : 'muted'}>
                      {s.authRole === 'hq' ? '本部' : s.authRole === 'manager' ? '管理者' : '職員'}
                    </Badge>
                  </td>
                  <td className="center">{s.canDrive ? <Icon name="car" size={15} /> : <span className="muted">—</span>}</td>
                  <td className="small muted nowrap">{fmtMD(s.joinedAt)}</td>
                  <td className="num">{s.paidLeaveLeft}日</td>
                  <td className="small muted nowrap">{s.tel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* ============================================================
   車両
   ============================================================ */
function VehiclesTab({ list, isHQ }) {
  const alerts = list.filter((v) => daysUntil(v.shakenDue, TODAY) <= 90 || daysUntil(v.insuranceDue, TODAY) <= 90);

  return (
    <div className="col gap-16">
      <div className="grid grid-4">
        <Stat label="登録車両" value={list.length} unit="台" />
        <Stat label="総乗車定員" value={list.reduce((n, v) => n + v.seats, 0)} unit="名" note="運転者を含む" />
        <Stat label="期限が近い" value={alerts.length} unit="台" tone={alerts.length ? 'warn' : ''} note="車検・保険が90日以内" />
        <Stat label="運転可能な職員" value={staff.filter((s) => s.canDrive).length} unit="名" />
      </div>

      {alerts.length > 0 && (
        <Note tone="warn" icon="alert">
          {alerts.map((v) => `${v.name}（${v.plate}）`).join('、')} の車検または保険の期限が近づいています。
        </Note>
      )}

      <Card title="車両一覧" tight>
        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>車両</th>
                <th>ナンバー</th>
                {isHQ && <th>配置事業所</th>}
                <th className="num">乗車定員</th>
                <th className="num">児童乗車可能数</th>
                <th>車検期限</th>
                <th>保険期限</th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => {
                const sLeft = daysUntil(v.shakenDue, TODAY);
                const iLeft = daysUntil(v.insuranceDue, TODAY);
                return (
                  <tr key={v.id}>
                    <td>
                      <span className="row gap-8">
                        <span className="lead-ico">
                          <Icon name="car" size={15} />
                        </span>
                        <span className="strong">{v.name}</span>
                      </span>
                    </td>
                    <td className="mono small">{v.plate}</td>
                    {isHQ && <td className="small">{facilityById(v.facilityId)?.short}</td>}
                    <td className="num">{v.seats}名</td>
                    <td className="num muted">{v.seats - 2}〜{v.seats - 1}名</td>
                    <td>
                      <span className="row gap-8">
                        <span className="small">{fmtMD(v.shakenDue)}</span>
                        <Badge tone={sLeft <= 30 ? 'danger' : sLeft <= 90 ? 'warn' : 'muted'}>残{sLeft}日</Badge>
                      </span>
                    </td>
                    <td>
                      <span className="row gap-8">
                        <span className="small">{fmtMD(v.insuranceDue)}</span>
                        <Badge tone={iLeft <= 30 ? 'danger' : iLeft <= 90 ? 'warn' : 'muted'}>残{iLeft}日</Badge>
                      </span>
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
   事業所
   ============================================================ */
function FacilitiesTab() {
  const app = useApp();
  return (
    <div className="col gap-16">
      <div className="grid grid-3">
        {facilities.map((f) => {
          const kids = childrenOfFacility(f.id);
          const members = staffOfFacility(f.id);
          return (
            <Card
              key={f.id}
              title={f.name}
              sub={f.jigyoshoNo}
              actions={
                app.session.role === 'hq' && (
                  <button type="button" className="btn btn-default btn-sm" onClick={() => app.setFacility(f.id)}>
                    切替
                  </button>
                )
              }
            >
              <DL
                rows={[
                  ['所在地', f.address],
                  ['電話', f.tel],
                  ['定員', `${f.capacity}名（${f.kubun}）`],
                  ['開所時間（授業日）', `${f.openWeekday.start}〜${f.openWeekday.end}`],
                  ['開所時間（休業日）', `${f.openHoliday.start}〜${f.openHoliday.end}`],
                  ['在籍児童', `${kids.length}名`],
                  ['職員', `${members.length}名（常勤${members.filter((m) => m.employment === '常勤').length}名）`],
                  ['車両', `${vehicles.filter((v) => v.facilityId === f.id).length}台`],
                ]}
              />
            </Card>
          );
        })}
      </div>

      <Card title="連携先の学校">
        <ul className="chk-list">
          {schools.map((s) => (
            <li key={s}>
              <Icon name="building" size={14} style={{ color: 'var(--text-muted)' }} />
              <span className="grow">{s}</span>
              <span className="tiny muted">
                在籍 {children.filter((c) => c.school === s).length}名
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
