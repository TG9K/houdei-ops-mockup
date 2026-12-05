/** 日付ユーティリティ（モックアップ用の軽量実装） */

export const WD = ['日', '月', '火', '水', '木', '金', '土'];

/** 'YYYY-MM-DD' -> Date（ローカル正午基準でDST/タイムゾーンのズレを避ける） */
export function toDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/** Date -> 'YYYY-MM-DD' */
export function toIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso, n) {
  const d = toDate(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export function addMonths(iso, n) {
  const d = toDate(iso);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toIso(d);
}

/** 曜日番号 0=日 ... 6=土 */
export function dow(iso) {
  return toDate(iso).getDay();
}

export function isWeekend(iso) {
  const w = dow(iso);
  return w === 0 || w === 6;
}

/** その週の月曜日 */
export function startOfWeek(iso) {
  const w = dow(iso);
  return addDays(iso, w === 0 ? -6 : 1 - w);
}

export function weekDates(iso) {
  const mon = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** 月初 'YYYY-MM-01' */
export function startOfMonth(iso) {
  return `${iso.slice(0, 7)}-01`;
}

export function daysInMonth(iso) {
  const d = toDate(iso);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** その月の全日付 */
export function monthDates(iso) {
  const head = startOfMonth(iso);
  return Array.from({ length: daysInMonth(iso) }, (_, i) => addDays(head, i));
}

/** カレンダー表示用に月初の週の日曜〜月末の週の土曜まで埋めた配列 */
export function calendarGrid(iso) {
  const first = startOfMonth(iso);
  const head = addDays(first, -dow(first));
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const d = addDays(head, i);
    cells.push({ date: d, inMonth: d.slice(0, 7) === iso.slice(0, 7) });
    if (i >= 34 && d.slice(0, 7) !== iso.slice(0, 7) && dow(d) === 6) break;
  }
  return cells;
}

/* ---------- 表示フォーマット ---------- */

/** 2026-08-27 -> 8/27(木) */
export function fmtMD(iso) {
  const d = toDate(iso);
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
}

/** 2026-08-27 -> 2026年8月27日(木) */
export function fmtFull(iso) {
  const d = toDate(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${WD[d.getDay()]})`;
}

/** 2026-08 -> 2026年8月 */
export function fmtMonth(iso) {
  const [y, m] = iso.split('-');
  return `${y}年${Number(m)}月`;
}

/** '2026-08-27T14:05' -> 8/27 14:05 */
export function fmtDateTime(isoAt) {
  const [d, t] = isoAt.split('T');
  return `${fmtMD(d)} ${t.slice(0, 5)}`;
}

/** 生年月日から年齢 */
export function ageOf(birthday, at) {
  const b = toDate(birthday);
  const n = toDate(at);
  let a = n.getFullYear() - b.getFullYear();
  const before =
    n.getMonth() < b.getMonth() ||
    (n.getMonth() === b.getMonth() && n.getDate() < b.getDate());
  if (before) a -= 1;
  return a;
}

/** 'HH:MM' -> 分 */
export function toMin(hhmm) {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** 分 -> 'H時間M分' */
export function fmtDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}分`;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}

/** 分 -> 'HH:MM' */
export function fmtHM(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

/** 期限までの残日数（負なら超過） */
export function daysUntil(iso, from) {
  return Math.round((toDate(iso) - toDate(from)) / 86400000);
}

/** 数値を 1,234 形式に */
export function yen(n) {
  return `¥${Number(n).toLocaleString('ja-JP')}`;
}

/** 決定論的な擬似乱数（モックデータを毎回同じにするため） */
export function seeded(seed) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
