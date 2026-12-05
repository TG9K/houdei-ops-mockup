/* ============================================================
   便編成（Blockly）のブロック定義と、便 ⇄ ワークスペースの変換

   キャンバスは迎え／送りで分かれており、区分はキャンバス自体が持つ。
   階層は 運転者 → 車両 → 児童。
   1人の運転者が事業所に戻って別の車両に乗り換える場合は、
   運転者ブロックの中に車両ブロックを続けて積む。

   React に依存しないので、Node 上でも単体で動かせます。
   ============================================================ */
import * as BlocklyNS from 'blockly/core';
import { childById, facilityById, guardianById, staffOfFacility, vehicles } from '../data/master.js';

// ブラウザでは ESM、Node では CJS として解決されるため名前空間を揃える
const Blockly = BlocklyNS.defineBlocksWithJsonArray ? BlocklyNS : BlocklyNS.default;

export const C_DRIVER = '#4a4458';
export const C_GO = '#2f6fb0';
export const C_BACK = '#a1542a';
export const C_RIDER = '#1f6f6b';

/** 「その他」を選んだときだけ自由入力欄を出すための番兵値 */
export const OTHER = '__other__';

/** 自由入力欄を載せる行の名前 */
const FREE_ROW = 'FREE_ROW';

export const childBlockType = (childId) => `child_${childId}`;
export const childIdOfBlock = (type) => type.slice('child_'.length);

/** 児童ごとの送迎場所の選択肢（定義時に作り、状態の書き出しでも参照する） */
const placeOptionCache = new Map();
export const placeOptionsOf = (childId) => placeOptionCache.get(childId) ?? [];

function buildPlaceOptions(child, facility) {
  const out = [];
  const push = (v) => {
    if (v && !out.includes(v)) out.push(v);
  };

  const t = child.transport ?? {};
  // 乗車場所（学校など）。「自力通所」などの状態語は場所ではないので除く
  if (t.goPlace && !/自力|保護者/.test(t.goPlace)) push(t.goPlace);
  // 降車場所（自宅）
  if (t.backPlace && t.backPlace.startsWith('自宅')) push(t.backPlace);
  else {
    const g = guardianById(child.guardianId);
    if (g?.address) push(`自宅（${g.address}）`);
  }

  // 在籍校。すでに同じ学校の乗車場所が入っている場合は重複させない
  // （例「大井第一小学校 正門」があるのに「品川区立大井第一小学校 正門」は出さない）
  const core = child.school.replace(/^.*?[都道府県市区町村]立/, '');
  if (!out.some((o) => o.includes(core))) push(`${child.school} 正門`);

  if (facility) push(facility.name);

  return out;
}

/* ============================================================
   拡張：その他の自由入力欄の出し分け／区分による色分け
   ============================================================ */
function registerExtensions() {
  if (!Blockly.Extensions.isRegistered('place_other_toggle')) {
    Blockly.Extensions.register('place_other_toggle', function placeOtherToggle() {
      const block = this;

      // 「その他」の自由入力欄は行ごと出し入れしたいので、拡張側で名前付きの行として足す
      block
        .appendDummyInput(FREE_ROW)
        .appendField('その他')
        .appendField(new Blockly.FieldTextInput(''), 'PLACE_FREE');

      const apply = (value) => {
        const row = block.getInput(FREE_ROW);
        if (!row) return;
        row.setVisible(value === OTHER);
        if (block.rendered) block.queueRender?.();
      };

      const dd = block.getField('PLACE');
      if (dd) {
        dd.setValidator((value) => {
          apply(value);
          return undefined; // 値そのものは変更しない
        });
        apply(dd.getValue());
      }
    });
  }
}

/* ============================================================
   ブロック定義
   dayChildren … その日に利用予定のある児童（この子たちだけブロックになる）
   direction   … このキャンバスの区分（'go' 迎え / 'back' 送り）
   ============================================================ */
export function defineTripBlocks(facilityId, dayChildren, direction = 'go') {
  registerExtensions();

  const facility = facilityById(facilityId);
  const members = staffOfFacility(facilityId);
  const isBack = direction === 'back';
  const dirLabel = isBack ? '送り' : '迎え';

  const vehicleOptions = vehicles
    .filter((v) => v.facilityId === facilityId)
    .map((v) => [`${v.name}（${v.seats}人乗）`, v.id]);
  const driverOptions = members.filter((s) => s.canDrive).map((s) => [s.name, s.id]);
  const escortOptions = [['同乗者なし', 'none'], ...members.map((s) => [s.name, s.id])];

  // 事業所・日付・区分で内容が変わるので、前回の定義を捨ててから定義し直す
  // （残したままだと Blockly が "overwrites previous definition" を警告する）
  Object.keys(Blockly.Blocks)
    .filter((t) => t.startsWith('child_') || t === 'driver' || t === 'vehicle_leg')
    .forEach((t) => {
      delete Blockly.Blocks[t];
    });
  placeOptionCache.clear();

  const defs = [
    {
      type: 'driver',
      message0: '運転者 %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'DRIVER',
          options: driverOptions.length ? driverOptions : [['—', 'none']],
        },
      ],
      message1: '担当する車両 %1',
      args1: [{ type: 'input_statement', name: 'VEHICLES', check: 'vehicle' }],
      colour: C_DRIVER,
      tooltip: `${dirLabel}を担当する運転者です。この中に車両ブロックを積みます。事業所に戻って別の車両に乗り換える場合は、車両ブロックを続けて積んでください。`,
    },
    {
      type: 'vehicle_leg',
      message0: `${dirLabel} %1`,
      args0: [
        {
          type: 'field_dropdown',
          name: 'VEHICLE',
          options: vehicleOptions.length ? vehicleOptions : [['—', 'none']],
        },
      ],
      message1: '出発 %1 同乗 %2',
      args1: [
        { type: 'field_input', name: 'DEPART', text: isBack ? '16:00' : '08:30' },
        { type: 'field_dropdown', name: 'ESCORT', options: escortOptions },
      ],
      message2: '乗せる児童 %1',
      args2: [{ type: 'input_statement', name: 'RIDERS', check: 'rider' }],
      previousStatement: 'vehicle',
      nextStatement: 'vehicle',
      colour: isBack ? C_BACK : C_GO,
      tooltip: `${dirLabel}の1回の運行です。児童ブロックを上から${isBack ? '降車' : '乗車'}順に積みます。`,
    },
  ];

  (dayChildren ?? []).forEach((c) => {
    const opts = buildPlaceOptions(c, facility);
    placeOptionCache.set(c.id, opts);
    defs.push({
      type: childBlockType(c.id),
      message0: `${c.name}（${c.grade}）`,
      args0: [],
      message1: '場所 %1 着 %2',
      args1: [
        {
          type: 'field_dropdown',
          name: 'PLACE',
          options: [...opts.map((o) => [o, o]), ['その他（自由入力）', OTHER]],
        },
        { type: 'field_input', name: 'ETA', text: '' },
      ],
      previousStatement: 'rider',
      nextStatement: 'rider',
      colour: C_RIDER,
      extensions: ['place_other_toggle'],
      tooltip: `${c.name}さんです。並び順がそのまま${isBack ? '降車' : '乗車'}順になります。場所は選択肢から選び、なければ「その他」で入力してください。`,
    });
  });

  Blockly.defineBlocksWithJsonArray(defs);
}

/* ============================================================
   便の配列 → Blockly のシリアライズ状態
   trips はこのキャンバスの区分のものだけを渡すこと
   ============================================================ */
export function tripsToState(trips) {
  const riderChain = (stops) => {
    if (!stops.length) return undefined;
    const build = (i) => {
      if (i >= stops.length) return undefined;
      const s = stops[i];
      const next = build(i + 1);
      const opts = placeOptionsOf(s.childId);
      const known = opts.includes(s.place);
      return {
        type: childBlockType(s.childId),
        fields: {
          PLACE: known ? s.place : OTHER,
          PLACE_FREE: known ? '' : (s.place ?? ''),
          ETA: s.eta ?? '',
        },
        ...(next ? { next: { block: next } } : {}),
      };
    };
    return { block: build(0) };
  };

  // 運転者ごとにまとめ、出発時刻の早い順に車両ブロックを積む
  const byDriver = new Map();
  trips.forEach((t) => {
    if (!byDriver.has(t.driverId)) byDriver.set(t.driverId, []);
    byDriver.get(t.driverId).push(t);
  });

  const blocks = [];
  let i = 0;
  byDriver.forEach((legs, driverId) => {
    const sorted = legs.slice().sort((a, b) => (a.departAt || '').localeCompare(b.departAt || ''));
    const buildLeg = (k) => {
      if (k >= sorted.length) return undefined;
      const t = sorted[k];
      const next = buildLeg(k + 1);
      return {
        type: 'vehicle_leg',
        data: t.id,
        fields: {
          VEHICLE: t.vehicleId,
          DEPART: t.departAt ?? '',
          ESCORT: t.escortIds?.[0] ?? 'none',
        },
        ...(t.stops.length ? { inputs: { RIDERS: riderChain(t.stops) } } : {}),
        ...(next ? { next: { block: next } } : {}),
      };
    };

    blocks.push({
      type: 'driver',
      fields: { DRIVER: driverId },
      x: 40 + (i % 3) * 350,
      y: 30 + Math.floor(i / 3) * 420,
      ...(sorted.length ? { inputs: { VEHICLES: { block: buildLeg(0) } } } : {}),
    });
    i += 1;
  });

  return { blocks: { languageVersion: 0, blocks } };
}

/* ============================================================
   Blockly のワークスペース → 編成データ
   区分はキャンバスが持つので引数で受け取る
   ============================================================ */
export function readWorkspace(ws, direction = 'go') {
  const out = [];

  ws.getTopBlocks(true)
    .filter((b) => b.type === 'driver')
    .forEach((driverBlock) => {
      const driverId = driverBlock.getFieldValue('DRIVER');
      let leg = 0;
      let vb = driverBlock.getInputTargetBlock('VEHICLES');

      while (vb) {
        if (vb.type === 'vehicle_leg') {
          leg += 1;
          const stops = [];
          let cb = vb.getInputTargetBlock('RIDERS');
          while (cb) {
            if (cb.type.startsWith('child_')) {
              const picked = cb.getFieldValue('PLACE');
              stops.push({
                childId: childIdOfBlock(cb.type),
                place: picked === OTHER ? (cb.getFieldValue('PLACE_FREE') ?? '').trim() : picked,
                eta: cb.getFieldValue('ETA') ?? '',
              });
            }
            cb = cb.getNextBlock();
          }
          const escort = vb.getFieldValue('ESCORT');
          out.push({
            id: vb.data || `new-${vb.id}`,
            blockId: vb.id,
            driverId,
            leg,
            legCount: 0, // 後で埋める
            direction,
            vehicleId: vb.getFieldValue('VEHICLE'),
            departAt: vb.getFieldValue('DEPART') ?? '',
            escortIds: escort && escort !== 'none' ? [escort] : [],
            childIds: stops.map((s) => s.childId),
            stops,
          });
        }
        vb = vb.getNextBlock();
      }
    });

  const counts = out.reduce((m, t) => ({ ...m, [t.driverId]: (m[t.driverId] ?? 0) + 1 }), {});
  return out.map((t) => ({ ...t, legCount: counts[t.driverId] }));
}

/* ============================================================
   編成データ → 便の配列
   既存の記録時刻を引き継ぎ、別の便に移った児童の記録はクリアする
   ============================================================ */
export function compositionToTrips(date, facilityId, composition, prevTrips) {
  const sameDay = prevTrips.filter((t) => t.date === date && t.facilityId === facilityId);
  return composition.map((c) => {
    const prevStops = sameDay.find((t) => t.id === c.id)?.stops ?? [];
    return {
      id: c.id,
      facilityId,
      date,
      direction: c.direction,
      driverId: c.driverId,
      vehicleId: c.vehicleId,
      escortIds: c.escortIds ?? [],
      departAt: c.departAt,
      stops: c.stops.map((s) => {
        const old = prevStops.find((p) => p.childId === s.childId);
        return {
          childId: s.childId,
          place: s.place || old?.place || '',
          eta: s.eta || old?.eta || '',
          recordedAt: old?.recordedAt ?? '',
        };
      }),
    };
  });
}

/**
 * 編成の妥当性チェック。tone: 'danger' は保存をブロックする。
 * composition は1つのキャンバス（＝1区分）ぶんを渡す。
 */
export function validateComposition(composition, { expected, direction = 'go', childName } = {}) {
  const out = [];
  const nameOf = childName ?? ((id) => childById(id)?.name ?? id);
  const dirLabel = direction === 'back' ? '送り' : '迎え';
  const labelOf = (t) =>
    `${t.driverName ?? t.driverId}／${vehicles.find((v) => v.id === t.vehicleId)?.name ?? '車両未設定'}`;

  // 同じ児童が複数の車両に重複
  const seen = new Map();
  composition.forEach((t) => {
    t.childIds.forEach((cid) => {
      if (seen.has(cid)) {
        out.push({
          tone: 'danger',
          text: `${nameOf(cid)} が「${seen.get(cid)}」と「${labelOf(t)}」に重複しています。`,
        });
      } else {
        seen.set(cid, labelOf(t));
      }
    });
  });

  // 同じ車両を複数の運転者が使うのは、交代で乗る運用があるため正常とみなす（チェックしない）

  composition.forEach((t) => {
    const v = vehicles.find((x) => x.id === t.vehicleId);
    const seats = v ? v.seats - 1 - t.escortIds.length : 0;
    if (v && t.childIds.length > seats) {
      out.push({
        tone: 'danger',
        text: `${labelOf(t)}：${v.name}の乗車可能人数（${seats}名）を ${t.childIds.length - seats}名 超えています。`,
      });
    }
    if (!t.childIds.length) {
      out.push({ tone: 'warn', text: `${labelOf(t)}：乗せる児童が1人も入っていません。` });
    }
    if (!/^\d{1,2}:\d{2}$/.test(t.departAt)) {
      out.push({ tone: 'warn', text: `${labelOf(t)}：出発時刻の形式が正しくありません（例 08:30）。` });
    }
    t.stops.forEach((s) => {
      if (!s.place) {
        out.push({
          tone: 'warn',
          text: `${labelOf(t)}：${nameOf(s.childId)} の場所が未入力です（「その他」を選んだ場合は入力してください）。`,
        });
      }
    });
  });

  // その日にこの区分の送迎が必要なのに、どの車両にも入っていない児童
  const need = expected?.[direction] ?? [];
  const assigned = new Set(composition.flatMap((t) => t.childIds));
  need.forEach((cid) => {
    if (!assigned.has(cid)) {
      out.push({
        tone: 'warn',
        text: `${nameOf(cid)} は本日${dirLabel}が必要ですが、どの車両にも入っていません。`,
      });
    }
  });

  // この区分の対象ではない児童が入っている
  if (need.length > 0) {
    composition.forEach((t) => {
      t.childIds.forEach((cid) => {
        if (!need.includes(cid)) {
          out.push({
            tone: 'warn',
            text: `${labelOf(t)}：${nameOf(cid)} は本日の${dirLabel}の対象ではありません。`,
          });
        }
      });
    });
  }

  return out;
}
