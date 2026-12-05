/* ============================================================
   マスタデータ（モックアップ用ダミー）
   ※実在の個人・事業所とは関係ありません
   ============================================================ */

export const TODAY = '2026-08-27'; // 木曜・夏季休業中（学校休業日）
export const COMPANY = 'さくらケア株式会社';
export const APP_NAME = '放デイ業務支援システム';
export const APP_SUB = '放課後等デイサービス 運営支援システム';

/* ---------- 権限ロール ---------- */
export const ROLES = {
  hq: { key: 'hq', label: '本部管理者', short: '本部', desc: '全事業所の横断閲覧・最終承認' },
  manager: { key: 'manager', label: '事業所管理者', short: '管理者', desc: '管理者／児童発達支援管理責任者' },
  staff: { key: 'staff', label: '一般職員', short: '職員', desc: '現場記録の入力・自分の申請' },
};

/* ---------- 事業所 ---------- */
export const HQ_ID = 'hq';

export const facilities = [
  {
    id: 'f1',
    name: 'すこやかクラブ 大井町教室',
    short: '大井町',
    jigyoshoNo: '1350100123',
    address: '東京都品川区大井1-2-3 サンライズビル2F',
    tel: '03-5555-0101',
    capacity: 10,
    openWeekday: { start: '13:30', end: '17:30' },
    openHoliday: { start: '09:00', end: '16:00' },
    kubun: '区分1（10名以下）',
    color: '#1f6f6b',
  },
  {
    id: 'f2',
    name: 'すこやかクラブ 蒲田教室',
    short: '蒲田',
    jigyoshoNo: '1350200456',
    address: '東京都大田区蒲田4-5-6 蒲田第2ビル1F',
    tel: '03-5555-0202',
    capacity: 10,
    openWeekday: { start: '13:30', end: '17:30' },
    openHoliday: { start: '09:00', end: '16:00' },
    kubun: '区分1（10名以下）',
    color: '#2f6fb0',
  },
  {
    id: 'f3',
    name: 'すこやかクラブ 川崎教室',
    short: '川崎',
    jigyoshoNo: '1450300789',
    address: '神奈川県川崎市川崎区砂子2-1-1 川崎センタービル3F',
    tel: '044-555-0303',
    capacity: 10,
    openWeekday: { start: '13:30', end: '17:30' },
    openHoliday: { start: '09:00', end: '16:00' },
    kubun: '区分1（10名以下）',
    color: '#a1542a',
  },
];

export const facilityById = (id) => facilities.find((f) => f.id === id);

/* ---------- 車両 ---------- */
export const vehicles = [
  { id: 'v1', name: 'ハイエース', plate: '品川 500 あ 12-34', seats: 8, facilityId: 'f1', shakenDue: '2027-03-14', insuranceDue: '2027-01-31' },
  { id: 'v2', name: 'シエンタ', plate: '品川 501 か 56-78', seats: 5, facilityId: 'f1', shakenDue: '2026-11-08', insuranceDue: '2026-12-20' },
  { id: 'v3', name: 'N-BOX', plate: '品川 580 さ 90-12', seats: 4, facilityId: 'f1', shakenDue: '2027-06-02', insuranceDue: '2027-05-30' },
  { id: 'v4', name: 'ハイエース', plate: '大田 500 た 34-56', seats: 8, facilityId: 'f2', shakenDue: '2027-02-19', insuranceDue: '2027-02-01' },
  { id: 'v5', name: 'フリード', plate: '大田 502 な 78-90', seats: 6, facilityId: 'f2', shakenDue: '2026-10-11', insuranceDue: '2026-10-05' },
  { id: 'v6', name: 'ハイエース', plate: '川崎 500 は 11-22', seats: 8, facilityId: 'f3', shakenDue: '2027-04-25', insuranceDue: '2027-04-10' },
];

export const vehicleById = (id) => vehicles.find((v) => v.id === id);

/* ---------- 職員 ---------- */
export const staff = [
  // --- 大井町教室 ---
  {
    id: 's01', name: '佐藤 美咲', kana: 'サトウ ミサキ', facilityId: 'f1', authRole: 'manager',
    jobTitle: '管理者 / 児童発達支援管理責任者', employment: '常勤', weeklyHours: 40,
    quals: ['社会福祉士', '児発管研修修了'], joinedAt: '2019-04-01', canDrive: true,
    tel: '090-1111-0001', email: 'm.sato@example.co.jp', paidLeaveLeft: 12.0, initials: '佐',
  },
  {
    id: 's02', name: '田中 健一', kana: 'タナカ ケンイチ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '児童指導員', employment: '常勤', weeklyHours: 40,
    quals: ['教員免許（小学校）'], joinedAt: '2021-04-01', canDrive: true,
    tel: '090-1111-0002', email: 'k.tanaka@example.co.jp', paidLeaveLeft: 8.5, initials: '田',
  },
  {
    id: 's03', name: '鈴木 由紀', kana: 'スズキ ユキ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '保育士', employment: '常勤', weeklyHours: 40,
    quals: ['保育士'], joinedAt: '2020-09-01', canDrive: false,
    tel: '090-1111-0003', email: 'y.suzuki@example.co.jp', paidLeaveLeft: 14.0, initials: '鈴',
  },
  {
    id: 's04', name: '高橋 亮', kana: 'タカハシ リョウ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '児童指導員', employment: '非常勤', weeklyHours: 24,
    quals: ['児童指導員任用資格'], joinedAt: '2023-06-01', canDrive: true,
    tel: '090-1111-0004', email: 'r.takahashi@example.co.jp', paidLeaveLeft: 5.0, initials: '高',
  },
  {
    id: 's05', name: '伊藤 沙織', kana: 'イトウ サオリ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '保育士', employment: '非常勤', weeklyHours: 20,
    quals: ['保育士'], joinedAt: '2024-04-01', canDrive: false,
    tel: '090-1111-0005', email: 's.ito@example.co.jp', paidLeaveLeft: 6.0, initials: '伊',
  },
  {
    id: 's06', name: '渡辺 修', kana: 'ワタナベ オサム', facilityId: 'f1', authRole: 'staff',
    jobTitle: '送迎ドライバー', employment: '非常勤', weeklyHours: 15,
    quals: ['普通二種免許'], joinedAt: '2022-10-01', canDrive: true,
    tel: '090-1111-0006', email: 'o.watanabe@example.co.jp', paidLeaveLeft: 3.0, initials: '渡',
  },
  {
    id: 's07', name: '山本 千夏', kana: 'ヤマモト チナツ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '機能訓練担当職員（作業療法士）', employment: '非常勤', weeklyHours: 8,
    quals: ['作業療法士'], joinedAt: '2023-01-10', canDrive: false,
    tel: '090-1111-0007', email: 'c.yamamoto@example.co.jp', paidLeaveLeft: 2.0, initials: '山',
  },
  {
    id: 's08', name: '中村 大輔', kana: 'ナカムラ ダイスケ', facilityId: 'f1', authRole: 'staff',
    jobTitle: '児童指導員', employment: '常勤', weeklyHours: 40,
    quals: ['社会福祉主事任用資格'], joinedAt: '2022-04-01', canDrive: true,
    tel: '090-1111-0008', email: 'd.nakamura@example.co.jp', paidLeaveLeft: 11.0, initials: '中',
  },
  // --- 蒲田教室 ---
  {
    id: 's09', name: '小林 恵', kana: 'コバヤシ メグミ', facilityId: 'f2', authRole: 'manager',
    jobTitle: '管理者 / 児童発達支援管理責任者', employment: '常勤', weeklyHours: 40,
    quals: ['社会福祉士', '児発管研修修了'], joinedAt: '2018-04-01', canDrive: true,
    tel: '090-2222-0001', email: 'm.kobayashi@example.co.jp', paidLeaveLeft: 9.0, initials: '小',
  },
  {
    id: 's10', name: '加藤 隆志', kana: 'カトウ タカシ', facilityId: 'f2', authRole: 'staff',
    jobTitle: '児童指導員', employment: '常勤', weeklyHours: 40,
    quals: ['児童指導員任用資格'], joinedAt: '2021-07-01', canDrive: true,
    tel: '090-2222-0002', email: 't.kato@example.co.jp', paidLeaveLeft: 7.0, initials: '加',
  },
  {
    id: 's11', name: '吉田 麻衣', kana: 'ヨシダ マイ', facilityId: 'f2', authRole: 'staff',
    jobTitle: '保育士', employment: '非常勤', weeklyHours: 25,
    quals: ['保育士'], joinedAt: '2023-09-01', canDrive: false,
    tel: '090-2222-0003', email: 'm.yoshida@example.co.jp', paidLeaveLeft: 6.5, initials: '吉',
  },
  // --- 川崎教室 ---
  {
    id: 's12', name: '松本 純子', kana: 'マツモト ジュンコ', facilityId: 'f3', authRole: 'manager',
    jobTitle: '管理者 / 児童発達支援管理責任者', employment: '常勤', weeklyHours: 40,
    quals: ['精神保健福祉士', '児発管研修修了'], joinedAt: '2020-04-01', canDrive: true,
    tel: '090-3333-0001', email: 'j.matsumoto@example.co.jp', paidLeaveLeft: 15.0, initials: '松',
  },
  {
    id: 's13', name: '井上 拓也', kana: 'イノウエ タクヤ', facilityId: 'f3', authRole: 'staff',
    jobTitle: '児童指導員', employment: '常勤', weeklyHours: 40,
    quals: ['教員免許（特別支援）'], joinedAt: '2022-04-01', canDrive: true,
    tel: '090-3333-0002', email: 't.inoue@example.co.jp', paidLeaveLeft: 10.0, initials: '井',
  },
  {
    id: 's14', name: '木村 彩', kana: 'キムラ アヤ', facilityId: 'f3', authRole: 'staff',
    jobTitle: '保育士', employment: '非常勤', weeklyHours: 20,
    quals: ['保育士'], joinedAt: '2024-10-01', canDrive: false,
    tel: '090-3333-0003', email: 'a.kimura@example.co.jp', paidLeaveLeft: 4.0, initials: '木',
  },
  // --- 本部 ---
  {
    id: 's90', name: '大野 康弘', kana: 'オオノ ヤスヒロ', facilityId: HQ_ID, authRole: 'hq',
    jobTitle: '本部 統括マネージャー', employment: '常勤', weeklyHours: 40,
    quals: ['社会福祉士'], joinedAt: '2017-04-01', canDrive: true,
    tel: '090-9999-0001', email: 'y.ohno@example.co.jp', paidLeaveLeft: 6.0, initials: '大',
  },
  {
    id: 's91', name: '森下 尚美', kana: 'モリシタ ナオミ', facilityId: HQ_ID, authRole: 'hq',
    jobTitle: '本部 経理・総務', employment: '常勤', weeklyHours: 40,
    quals: ['日商簿記2級'], joinedAt: '2019-10-01', canDrive: false,
    tel: '090-9999-0002', email: 'n.morishita@example.co.jp', paidLeaveLeft: 13.0, initials: '森',
  },
];

export const staffById = (id) => staff.find((s) => s.id === id);
export const staffName = (id) => staffById(id)?.name ?? '—';
export const staffOfFacility = (fid) => staff.filter((s) => s.facilityId === fid);

/* ---------- 保護者 ---------- */
export const guardians = [
  { id: 'g01', name: '阿部 麻里', kana: 'アベ マリ', relation: '母', tel: '090-4000-0001', tel2: '03-3777-0001', email: 'abe.m@example.com', address: '品川区大井3-4-5 グリーンハイツ302', emergency: '阿部 直樹（父） 090-4000-1001' },
  { id: 'g02', name: '石井 洋子', kana: 'イシイ ヨウコ', relation: '母', tel: '090-4000-0002', tel2: '', email: 'ishii.y@example.com', address: '品川区東大井2-11-6', emergency: '石井 隆（父） 090-4000-1002' },
  { id: 'g03', name: '内田 慎吾', kana: 'ウチダ シンゴ', relation: '父', tel: '090-4000-0003', tel2: '', email: 'uchida.s@example.com', address: '品川区南大井5-1-8 セジュール大井101', emergency: '内田 佳代（母） 090-4000-1003' },
  { id: 'g04', name: '遠藤 由美', kana: 'エンドウ ユミ', relation: '母', tel: '090-4000-0004', tel2: '03-3777-0004', email: 'endo.y@example.com', address: '品川区大井7-2-14', emergency: '遠藤 剛（父） 090-4000-1004' },
  { id: 'g05', name: '岡田 千鶴', kana: 'オカダ チヅル', relation: '母', tel: '090-4000-0005', tel2: '', email: 'okada.c@example.com', address: '品川区西大井1-9-3 コーポ西大井205', emergency: '岡田 誠（父） 090-4000-1005' },
  { id: 'g06', name: '川村 亜紀', kana: 'カワムラ アキ', relation: '母', tel: '090-4000-0006', tel2: '', email: 'kawamura.a@example.com', address: '品川区大井4-18-2', emergency: '川村 光一（祖父） 03-3777-0006' },
  { id: 'g07', name: '北村 智子', kana: 'キタムラ トモコ', relation: '母', tel: '090-4000-0007', tel2: '', email: 'kitamura.t@example.com', address: '品川区二葉3-7-11 二葉レジデンス404', emergency: '北村 修平（父） 090-4000-1007' },
  { id: 'g08', name: '工藤 里奈', kana: 'クドウ リナ', relation: '母', tel: '090-4000-0008', tel2: '', email: 'kudo.r@example.com', address: '品川区大井6-3-9', emergency: '工藤 明彦（父） 090-4000-1008' },
  { id: 'g09', name: '河野 優子', kana: 'コウノ ユウコ', relation: '母', tel: '090-4000-0009', tel2: '03-3777-0009', email: 'kono.y@example.com', address: '品川区東大井5-14-1 パークサイド東大井708', emergency: '河野 拓（父） 090-4000-1009' },
  { id: 'g10', name: '斉藤 康子', kana: 'サイトウ ヤスコ', relation: '母', tel: '090-4000-0010', tel2: '', email: 'saito.y@example.com', address: '品川区大井2-22-7', emergency: '斉藤 一郎（父） 090-4000-1010' },
  { id: 'g11', name: '清水 望', kana: 'シミズ ノゾミ', relation: '母', tel: '090-4000-0011', tel2: '', email: 'shimizu.n@example.com', address: '品川区南大井3-5-20 サンハイム203', emergency: '清水 泰史（父） 090-4000-1011' },
  { id: 'g12', name: '杉本 明日香', kana: 'スギモト アスカ', relation: '母', tel: '090-4000-0012', tel2: '', email: 'sugimoto.a@example.com', address: '品川区大井1-30-4', emergency: '杉本 洋（父） 090-4000-1012' },
  { id: 'g13', name: '関 直美', kana: 'セキ ナオミ', relation: '母', tel: '090-4000-0013', tel2: '', email: 'seki.n@example.com', address: '品川区西大井4-2-17 メゾン西大井102', emergency: '関 貴史（父） 090-4000-1013' },
  { id: 'g14', name: '園田 恵理', kana: 'ソノダ エリ', relation: '母', tel: '090-4000-0014', tel2: '', email: 'sonoda.e@example.com', address: '品川区大井5-11-8', emergency: '園田 正人（父） 090-4000-1014' },
  { id: 'g21', name: '長谷川 里美', kana: 'ハセガワ サトミ', relation: '母', tel: '090-5000-0001', tel2: '', email: 'hasegawa.s@example.com', address: '大田区蒲田3-1-1', emergency: '長谷川 学（父） 090-5000-1001' },
  { id: 'g22', name: '藤井 直子', kana: 'フジイ ナオコ', relation: '母', tel: '090-5000-0002', tel2: '', email: 'fujii.n@example.com', address: '大田区西蒲田7-4-2', emergency: '藤井 健（父） 090-5000-1002' },
  { id: 'g23', name: '堀 加奈', kana: 'ホリ カナ', relation: '母', tel: '090-5000-0003', tel2: '', email: 'hori.k@example.com', address: '大田区東蒲田1-6-9', emergency: '堀 洋平（父） 090-5000-1003' },
  { id: 'g24', name: '松田 佳奈', kana: 'マツダ カナ', relation: '母', tel: '090-5000-0004', tel2: '', email: 'matsuda.k@example.com', address: '大田区蒲田5-2-1', emergency: '松田 亮介（父） 090-5000-1004' },
  { id: 'g25', name: '森 悠子', kana: 'モリ ユウコ', relation: '母', tel: '090-5000-0005', tel2: '', email: 'mori.y@example.com', address: '大田区東蒲田2-3-4 東蒲田ハイツ501', emergency: '森 達也（父） 090-5000-1005' },
  { id: 'g26', name: '山口 美和', kana: 'ヤマグチ ミワ', relation: '母', tel: '090-5000-0006', tel2: '03-3888-0006', email: 'yamaguchi.m@example.com', address: '大田区蒲田本町1-8-3', emergency: '山口 良和（父） 090-5000-1006' },
  { id: 'g27', name: '渡部 彩香', kana: 'ワタベ アヤカ', relation: '母', tel: '090-5000-0007', tel2: '', email: 'watabe.a@example.com', address: '大田区西蒲田3-9-1 メゾン西蒲田203', emergency: '渡部 大介（父） 090-5000-1007' },
  { id: 'g31', name: '牧野 沙紀', kana: 'マキノ サキ', relation: '母', tel: '090-6000-0001', tel2: '', email: 'makino.s@example.com', address: '川崎市川崎区砂子1-2-3', emergency: '牧野 圭（父） 090-6000-1001' },
  { id: 'g33', name: '大塚 絵麻', kana: 'オオツカ エマ', relation: '母', tel: '090-6000-0003', tel2: '', email: 'otsuka.e@example.com', address: '川崎市川崎区砂子2-4-6', emergency: '大塚 隼人（父） 090-6000-1003' },
  { id: 'g34', name: '岡本 真理', kana: 'オカモト マリ', relation: '母', tel: '090-6000-0004', tel2: '', email: 'okamoto.m@example.com', address: '川崎市川崎区日進町2-7 日進レジデンス302', emergency: '岡本 純平（父） 090-6000-1004' },
  { id: 'g35', name: '上田 奈緒', kana: 'ウエダ ナオ', relation: '母', tel: '090-6000-0005', tel2: '', email: 'ueda.n@example.com', address: '川崎市川崎区砂子3-1-2', emergency: '上田 誠司（父） 090-6000-1005' },
  { id: 'g36', name: '平野 千秋', kana: 'ヒラノ チアキ', relation: '母', tel: '090-6000-0006', tel2: '', email: 'hirano.c@example.com', address: '川崎市川崎区本町1-5-9 本町コーポ104', emergency: '平野 剛志（父） 090-6000-1006' },
  { id: 'g32', name: '三浦 亜美', kana: 'ミウラ アミ', relation: '母', tel: '090-6000-0002', tel2: '', email: 'miura.a@example.com', address: '川崎市川崎区日進町5-5', emergency: '三浦 大樹（父） 090-6000-1002' },
];

export const guardianById = (id) => guardians.find((g) => g.id === id);

/* ---------- 児童 ----------
   weekdays: 契約している利用曜日（0=日 … 6=土）
   transport.go   : 行き（迎え）の要否と乗車場所
   transport.back : 帰り（送り）の要否と降車場所
------------------------------------------------------------ */
export const children = [
  {
    id: 'c01', name: '阿部 陽向', kana: 'アベ ヒナタ', sex: '男', facilityId: 'f1', guardianId: 'g01',
    birthday: '2017-05-14', grade: '小3', school: '品川区立大井第一小学校',
    jukyushaNo: '1310912001', shikyuryo: 23, contractDays: 23, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2023-04-05', weekdays: [1, 2, 4, 5],
    transport: { go: true, goPlace: '大井第一小学校 正門', back: true, backPlace: '自宅（大井3-4-5）' },
    allergy: '卵（加熱可）', medication: 'なし', kaigo: '',
    notes: '大きな音が苦手。イヤーマフを常備。',
    planDue: '2026-09-30', monitoringDue: '2026-09-15', initials: '陽',
  },
  {
    id: 'c02', name: '石井 颯太', kana: 'イシイ ソウタ', sex: '男', facilityId: 'f1', guardianId: 'g02',
    birthday: '2015-08-02', grade: '小5', school: '品川区立大井第一小学校',
    jukyushaNo: '1310912002', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: 'ADHD', ryoikuTecho: '—',
    contractedAt: '2022-06-01', weekdays: [1, 3, 5],
    transport: { go: true, goPlace: '大井第一小学校 正門', back: true, backPlace: '自宅（東大井2-11-6）' },
    allergy: 'なし', medication: 'コンサータ（昼食後・学校で服薬済）', kaigo: '',
    notes: '順番を待つのが苦手。事前に見通しを伝えると落ち着く。',
    planDue: '2026-11-30', monitoringDue: '2026-08-31', initials: '颯',
  },
  {
    id: 'c03', name: '内田 澪', kana: 'ウチダ ミオ', sex: '女', facilityId: 'f1', guardianId: 'g03',
    birthday: '2018-01-23', grade: '小2', school: '品川区立浜川小学校',
    jukyushaNo: '1310912003', shikyuryo: 10, contractDays: 10, jogenKubun: '0円',
    disability: '知的障害', ryoikuTecho: '愛の手帳3度',
    contractedAt: '2024-04-10', weekdays: [2, 4],
    transport: { go: true, goPlace: '浜川小学校 東門', back: true, backPlace: '自宅（南大井5-1-8）' },
    allergy: '乳', medication: 'なし', kaigo: '排泄一部介助',
    notes: '偏食あり。無理強いはしない方針。',
    planDue: '2026-10-15', monitoringDue: '2026-09-30', initials: '澪',
  },
  {
    id: 'c04', name: '遠藤 陸', kana: 'エンドウ リク', sex: '男', facilityId: 'f1', guardianId: 'g04',
    birthday: '2014-11-30', grade: '小6', school: '品川区立大井第三小学校',
    jukyushaNo: '1310912004', shikyuryo: 23, contractDays: 20, jogenKubun: '37,200円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2021-04-01', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '大井第三小学校 正門', back: false, backPlace: '保護者迎え' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '来年度中学進学。移行支援の面談を9月に予定。',
    planDue: '2026-09-10', monitoringDue: '2026-08-28', initials: '陸',
  },
  {
    id: 'c05', name: '岡田 結衣', kana: 'オカダ ユイ', sex: '女', facilityId: 'f1', guardianId: 'g05',
    birthday: '2013-03-08', grade: '中1', school: '品川区立浜川中学校',
    jukyushaNo: '1310912005', shikyuryo: 12, contractDays: 12, jogenKubun: '4,600円',
    disability: '学習障害', ryoikuTecho: '—',
    contractedAt: '2025-04-14', weekdays: [2, 5],
    transport: { go: false, goPlace: '自力通所', back: true, backPlace: '自宅（西大井1-9-3）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '宿題支援を希望。読み上げツールを使用。',
    planDue: '2027-04-13', monitoringDue: '2026-10-14', initials: '結',
  },
  {
    id: 'c06', name: '川村 陽翔', kana: 'カワムラ ハルト', sex: '男', facilityId: 'f1', guardianId: 'g06',
    birthday: '2019-06-21', grade: '小1', school: '品川区立大井第一小学校',
    jukyushaNo: '1310912006', shikyuryo: 15, contractDays: 15, jogenKubun: '0円',
    disability: '発達性協調運動障害', ryoikuTecho: '—',
    contractedAt: '2026-04-06', weekdays: [1, 3, 4],
    transport: { go: true, goPlace: '大井第一小学校 正門', back: true, backPlace: '自宅（大井4-18-2）' },
    allergy: 'そば', medication: 'なし', kaigo: '',
    notes: '入所4か月目。人見知りが強く、担当を固定中。',
    planDue: '2026-10-05', monitoringDue: '2026-09-05', initials: '翔',
  },
  {
    id: 'c07', name: '北村 咲良', kana: 'キタムラ サクラ', sex: '女', facilityId: 'f1', guardianId: 'g07',
    birthday: '2016-09-17', grade: '小4', school: '品川特別支援学校',
    jukyushaNo: '1310912007', shikyuryo: 23, contractDays: 23, jogenKubun: '4,600円',
    disability: '知的障害・てんかん', ryoikuTecho: '愛の手帳2度',
    contractedAt: '2020-08-01', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '品川特別支援学校 昇降口', back: true, backPlace: '自宅（二葉3-7-11）' },
    allergy: 'なし', medication: 'デパケン（朝夕・自宅）', kaigo: '食事一部介助',
    notes: '発作時は主治医の指示書に従い、まず保護者へ連絡。',
    planDue: '2026-09-05', monitoringDue: '2026-08-30', initials: '咲',
  },
  {
    id: 'c08', name: '工藤 蓮', kana: 'クドウ レン', sex: '男', facilityId: 'f1', guardianId: 'g08',
    birthday: '2017-02-11', grade: '小3', school: '品川区立大井第三小学校',
    jukyushaNo: '1310912008', shikyuryo: 12, contractDays: 12, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2023-09-01', weekdays: [3, 5],
    transport: { go: true, goPlace: '大井第三小学校 正門', back: true, backPlace: '自宅（大井6-3-9）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '電車が好き。切り替えのきっかけとして活用できる。',
    planDue: '2026-08-31', monitoringDue: '2026-08-29', initials: '蓮',
  },
  {
    id: 'c09', name: '河野 葵', kana: 'コウノ アオイ', sex: '女', facilityId: 'f1', guardianId: 'g09',
    birthday: '2015-12-04', grade: '小5', school: '品川区立浜川小学校',
    jukyushaNo: '1310912009', shikyuryo: 10, contractDays: 8, jogenKubun: '37,200円',
    disability: '場面緘黙', ryoikuTecho: '—',
    contractedAt: '2024-11-05', weekdays: [4],
    transport: { go: false, goPlace: '保護者送り', back: true, backPlace: '自宅（東大井5-14-1）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '発話を促さず、カードや筆談での応答を尊重する。',
    planDue: '2026-11-04', monitoringDue: '2026-09-20', initials: '葵',
  },
  {
    id: 'c10', name: '斉藤 空', kana: 'サイトウ ソラ', sex: '男', facilityId: 'f1', guardianId: 'g10',
    birthday: '2012-07-25', grade: '中2', school: '品川区立浜川中学校',
    jukyushaNo: '1310912010', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: 'ADHD・不登校傾向', ryoikuTecho: '—',
    contractedAt: '2022-01-11', weekdays: [1, 2, 4],
    transport: { go: false, goPlace: '自力通所', back: false, backPlace: '自力帰宅' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '午前から来所する日あり。来所時間は当日連絡で変動。',
    planDue: '2026-10-20', monitoringDue: '2026-09-10', initials: '空',
  },
  {
    id: 'c11', name: '清水 柚希', kana: 'シミズ ユヅキ', sex: '女', facilityId: 'f1', guardianId: 'g11',
    birthday: '2018-04-19', grade: '小2', school: '品川区立大井第一小学校',
    jukyushaNo: '1310912011', shikyuryo: 15, contractDays: 15, jogenKubun: '0円',
    disability: 'ダウン症', ryoikuTecho: '愛の手帳3度',
    contractedAt: '2025-05-12', weekdays: [1, 2, 5],
    transport: { go: true, goPlace: '大井第一小学校 正門', back: true, backPlace: '自宅（南大井3-5-20）' },
    allergy: 'なし', medication: 'チラーヂン（朝・自宅）', kaigo: '着替え一部介助',
    notes: '心疾患の既往あり。激しい運動は時間を区切る。',
    planDue: '2026-11-11', monitoringDue: '2026-09-25', initials: '柚',
  },
  {
    id: 'c12', name: '杉本 海斗', kana: 'スギモト カイト', sex: '男', facilityId: 'f1', guardianId: 'g12',
    birthday: '2016-10-08', grade: '小4', school: '品川区立大井第三小学校',
    jukyushaNo: '1310912012', shikyuryo: 23, contractDays: 18, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2021-10-01', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '大井第三小学校 正門', back: true, backPlace: '自宅（大井1-30-4）' },
    allergy: '甲殻類', medication: 'なし', kaigo: '',
    notes: '感覚過敏。教室では静かなコーナーを確保する。',
    planDue: '2026-09-28', monitoringDue: '2026-08-31', initials: '海',
  },
  {
    id: 'c13', name: '関 乃愛', kana: 'セキ ノア', sex: '女', facilityId: 'f1', guardianId: 'g13',
    birthday: '2019-11-02', grade: '小1', school: '品川区立浜川小学校',
    jukyushaNo: '1310912013', shikyuryo: 12, contractDays: 12, jogenKubun: '0円',
    disability: '言語発達遅滞', ryoikuTecho: '—',
    contractedAt: '2026-04-06', weekdays: [2, 4],
    transport: { go: true, goPlace: '浜川小学校 東門', back: true, backPlace: '自宅（西大井4-2-17）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '9月から言語聴覚士による個別支援を追加予定。',
    planDue: '2026-10-05', monitoringDue: '2026-09-06', initials: '乃',
  },
  {
    id: 'c14', name: '園田 尊', kana: 'ソノダ タケル', sex: '男', facilityId: 'f1', guardianId: 'g14',
    birthday: '2011-05-16', grade: '中3', school: '品川区立浜川中学校',
    jukyushaNo: '1310912014', shikyuryo: 12, contractDays: 12, jogenKubun: '37,200円',
    disability: '軽度知的障害', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2020-04-01', weekdays: [3, 5],
    transport: { go: false, goPlace: '自力通所', back: true, backPlace: '自宅（大井5-11-8）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '高等部進路相談を進行中。就労体験に関心あり。',
    planDue: '2026-09-15', monitoringDue: '2026-08-28', initials: '尊',
  },
  // --- 蒲田教室 ---
  {
    id: 'c21', name: '長谷川 樹', kana: 'ハセガワ イツキ', sex: '男', facilityId: 'f2', guardianId: 'g21',
    birthday: '2016-03-12', grade: '小4', school: '大田区立蒲田小学校',
    jukyushaNo: '1311012021', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2023-04-03', weekdays: [1, 3, 5],
    transport: { go: true, goPlace: '蒲田小学校 正門', back: true, backPlace: '自宅（蒲田3-1-1）' },
    allergy: 'なし', medication: 'なし', kaigo: '', notes: '',
    planDue: '2026-10-02', monitoringDue: '2026-09-12', initials: '樹',
  },
  {
    id: 'c22', name: '藤井 心春', kana: 'フジイ コハル', sex: '女', facilityId: 'f2', guardianId: 'g22',
    birthday: '2017-07-07', grade: '小3', school: '大田区立西蒲田小学校',
    jukyushaNo: '1311012022', shikyuryo: 12, contractDays: 12, jogenKubun: '0円',
    disability: '知的障害', ryoikuTecho: '愛の手帳3度',
    contractedAt: '2024-05-08', weekdays: [2, 4],
    transport: { go: true, goPlace: '西蒲田小学校 正門', back: true, backPlace: '自宅（西蒲田7-4-2）' },
    allergy: '小麦', medication: 'なし', kaigo: '', notes: '',
    planDue: '2026-09-08', monitoringDue: '2026-08-29', initials: '心',
  },
  {
    id: 'c23', name: '堀 湊', kana: 'ホリ ミナト', sex: '男', facilityId: 'f2', guardianId: 'g23',
    birthday: '2014-09-25', grade: '小6', school: '大田区立東蒲田小学校',
    jukyushaNo: '1311012023', shikyuryo: 23, contractDays: 21, jogenKubun: '4,600円',
    disability: 'ADHD', ryoikuTecho: '—',
    contractedAt: '2021-11-01', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '東蒲田小学校 正門', back: true, backPlace: '自宅（東蒲田1-6-9）' },
    allergy: 'なし', medication: 'なし', kaigo: '', notes: '',
    planDue: '2026-11-01', monitoringDue: '2026-09-18', initials: '湊',
  },
  {
    id: 'c24', name: '松田 陽菜', kana: 'マツダ ヒナ', sex: '女', facilityId: 'f2', guardianId: 'g24',
    birthday: '2019-08-09', grade: '小1', school: '大田区立蒲田小学校',
    jukyushaNo: '1311012024', shikyuryo: 12, contractDays: 12, jogenKubun: '0円',
    disability: '自閉スペクトラム症', ryoikuTecho: '愛の手帳4度',
    contractedAt: '2026-04-08', weekdays: [2, 4],
    transport: { go: true, goPlace: '蒲田小学校 正門', back: true, backPlace: '自宅（蒲田5-2-1）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '入所5か月目。予定の変更が苦手なため、事前に絵カードで見通しを伝える。',
    planDue: '2026-10-07', monitoringDue: '2026-09-08', initials: '陽',
  },
  {
    id: 'c25', name: '森 蒼真', kana: 'モリ ソウマ', sex: '男', facilityId: 'f2', guardianId: 'g25',
    birthday: '2015-11-18', grade: '小5', school: '大田区立東蒲田小学校',
    jukyushaNo: '1311012025', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: 'ADHD・学習障害', ryoikuTecho: '—',
    contractedAt: '2023-06-05', weekdays: [1, 3, 4, 5],
    transport: { go: false, goPlace: '自力通所', back: true, backPlace: '自宅（東蒲田2-3-4）' },
    allergy: 'なし', medication: 'ストラテラ（朝・自宅）', kaigo: '',
    notes: '書字に負担があるため、タブレットでの入力を認めている。',
    planDue: '2026-12-04', monitoringDue: '2026-09-05', initials: '蒼',
  },
  {
    id: 'c26', name: '山口 結菜', kana: 'ヤマグチ ユイナ', sex: '女', facilityId: 'f2', guardianId: 'g26',
    birthday: '2013-05-27', grade: '中1', school: '大田区立蒲田中学校',
    jukyushaNo: '1311012026', shikyuryo: 10, contractDays: 10, jogenKubun: '37,200円',
    disability: '不安症・不登校傾向', ryoikuTecho: '—',
    contractedAt: '2025-09-01', weekdays: [4, 5],
    transport: { go: false, goPlace: '自力通所', back: false, backPlace: '自力帰宅' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '大人数が苦手。来所直後は個別スペースで過ごす時間を確保する。',
    planDue: '2026-09-01', monitoringDue: '2026-08-31', initials: '結',
  },
  {
    id: 'c27', name: '渡部 悠斗', kana: 'ワタベ ユウト', sex: '男', facilityId: 'f2', guardianId: 'g27',
    birthday: '2018-02-14', grade: '小2', school: '大田区立西蒲田小学校',
    jukyushaNo: '1311012027', shikyuryo: 23, contractDays: 20, jogenKubun: '4,600円',
    disability: '知的障害', ryoikuTecho: '愛の手帳3度',
    contractedAt: '2024-04-08', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '西蒲田小学校 正門', back: true, backPlace: '自宅（西蒲田3-9-1）' },
    allergy: '乳', medication: 'なし', kaigo: '排泄一部介助',
    notes: '',
    planDue: '2026-10-08', monitoringDue: '2026-09-10', initials: '悠',
  },
  // --- 川崎教室 ---
  {
    id: 'c31', name: '牧野 結衣', kana: 'マキノ ユイ', sex: '女', facilityId: 'f3', guardianId: 'g31',
    birthday: '2015-02-28', grade: '小5', school: '川崎市立川崎小学校',
    jukyushaNo: '1412012031', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '療育手帳B2',
    contractedAt: '2022-08-01', weekdays: [1, 3, 5],
    transport: { go: true, goPlace: '川崎小学校 正門', back: true, backPlace: '自宅（砂子1-2-3）' },
    allergy: 'なし', medication: 'なし', kaigo: '', notes: '',
    planDue: '2026-10-10', monitoringDue: '2026-09-11', initials: '牧',
  },
  {
    id: 'c32', name: '三浦 大和', kana: 'ミウラ ヤマト', sex: '男', facilityId: 'f3', guardianId: 'g32',
    birthday: '2018-06-30', grade: '小2', school: '川崎市立日進町小学校',
    jukyushaNo: '1412012032', shikyuryo: 12, contractDays: 12, jogenKubun: '0円',
    disability: '発達性協調運動障害', ryoikuTecho: '—',
    contractedAt: '2025-07-01', weekdays: [2, 4],
    transport: { go: true, goPlace: '日進町小学校 正門', back: true, backPlace: '自宅（日進町5-5）' },
    allergy: 'なし', medication: 'なし', kaigo: '', notes: '',
    planDue: '2026-09-22', monitoringDue: '2026-08-31', initials: '大',
  },
  {
    id: 'c33', name: '大塚 千尋', kana: 'オオツカ チヒロ', sex: '女', facilityId: 'f3', guardianId: 'g33',
    birthday: '2017-04-03', grade: '小3', school: '川崎市立川崎小学校',
    jukyushaNo: '1412012033', shikyuryo: 15, contractDays: 15, jogenKubun: '4,600円',
    disability: '自閉スペクトラム症', ryoikuTecho: '療育手帳B1',
    contractedAt: '2023-10-02', weekdays: [1, 2, 4],
    transport: { go: true, goPlace: '川崎小学校 正門', back: true, backPlace: '自宅（砂子2-4-6）' },
    allergy: 'ピーナッツ', medication: 'なし', kaigo: '',
    notes: '偏食が強い。おやつは家庭から持参している。',
    planDue: '2026-10-01', monitoringDue: '2026-09-02', initials: '千',
  },
  {
    id: 'c34', name: '岡本 律', kana: 'オカモト リツ', sex: '男', facilityId: 'f3', guardianId: 'g34',
    birthday: '2016-12-11', grade: '小4', school: '川崎市立日進町小学校',
    jukyushaNo: '1412012034', shikyuryo: 12, contractDays: 12, jogenKubun: '0円',
    disability: '言語発達遅滞', ryoikuTecho: '—',
    contractedAt: '2025-02-03', weekdays: [2, 4, 5],
    transport: { go: true, goPlace: '日進町小学校 正門', back: true, backPlace: '自宅（日進町2-7）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '',
    planDue: '2026-11-06', monitoringDue: '2026-09-15', initials: '律',
  },
  {
    id: 'c35', name: '上田 咲希', kana: 'ウエダ サキ', sex: '女', facilityId: 'f3', guardianId: 'g35',
    birthday: '2014-08-22', grade: '小6', school: '川崎市立川崎小学校',
    jukyushaNo: '1412012035', shikyuryo: 10, contractDays: 10, jogenKubun: '4,600円',
    disability: '場面緘黙', ryoikuTecho: '—',
    contractedAt: '2024-07-01', weekdays: [3, 4],
    transport: { go: false, goPlace: '保護者送り', back: true, backPlace: '自宅（砂子3-1-2）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '中学進学に向けて、9月から見学の同行支援を予定。',
    planDue: '2026-09-30', monitoringDue: '2026-08-31', initials: '咲',
  },
  {
    id: 'c36', name: '平野 陽太', kana: 'ヒラノ ヨウタ', sex: '男', facilityId: 'f3', guardianId: 'g36',
    birthday: '2019-09-30', grade: '小1', school: '川崎市立日進町小学校',
    jukyushaNo: '1412012036', shikyuryo: 23, contractDays: 21, jogenKubun: '0円',
    disability: '発達性協調運動障害・ADHD', ryoikuTecho: '—',
    contractedAt: '2026-04-07', weekdays: [1, 2, 3, 4, 5],
    transport: { go: true, goPlace: '日進町小学校 正門', back: true, backPlace: '自宅（本町1-5-9）' },
    allergy: 'なし', medication: 'なし', kaigo: '',
    notes: '入所5か月目。転倒が多いため、走る活動では職員が近くで見守る。',
    planDue: '2026-10-06', monitoringDue: '2026-09-07', initials: '太',
  },
];

export const childById = (id) => children.find((c) => c.id === id);
export const childName = (id) => childById(id)?.name ?? '—';
export const childrenOfFacility = (fid) => children.filter((c) => c.facilityId === fid);

/* ---------- 学校（送迎の乗車場所候補） ---------- */
export const schools = [
  '品川区立大井第一小学校',
  '品川区立大井第三小学校',
  '品川区立浜川小学校',
  '品川特別支援学校',
  '品川区立浜川中学校',
  '大田区立蒲田小学校',
  '大田区立西蒲田小学校',
  '大田区立東蒲田小学校',
  '大田区立蒲田中学校',
  '川崎市立川崎小学校',
  '川崎市立日進町小学校',
];
