import { useEffect, useMemo, useRef, useState } from 'react';
import * as Blockly from 'blockly/core';
import * as Ja from 'blockly/msg/ja';
import { childById, staffById, vehicleById } from '../data/master.js';
import { eventOf } from '../data/records.js';
import {
  C_BACK, C_DRIVER, C_GO, C_RIDER, childBlockType, defineTripBlocks, readWorkspace,
  tripsToState, validateComposition,
} from '../lib/tripBlocks.js';
import { Icon } from './Icon.jsx';
import { Badge, Note } from './ui.jsx';

Blockly.setLocale(Ja);

/* ---------- テーマ ---------- */
const houdeiTheme = Blockly.Theme.defineTheme('houdei', {
  base: Blockly.Themes.Zelos,
  componentStyles: {
    workspaceBackgroundColour: '#f2f5f7',
    toolboxBackgroundColour: '#17242e',
    toolboxForegroundColour: '#c4d3dc',
    flyoutBackgroundColour: '#1e2f3a',
    flyoutForegroundColour: '#9db0bd',
    flyoutOpacity: 1,
    scrollbarColour: '#b4c2cb',
    insertionMarkerColour: '#1f6f6b',
    insertionMarkerOpacity: 0.4,
    cursorColour: '#1f6f6b',
  },
  fontStyle: { family: "'Segoe UI', system-ui, 'Yu Gothic UI', sans-serif", size: 11 },
});

/* ============================================================
   便編成エディタ（1キャンバス＝1区分）
   運転者 → 車両 → 児童 の3階層
   ============================================================ */
export function TripComposer({
  facilityId, date, direction, trips, dayChildren, expected, onApply, readOnly,
}) {
  const isBack = direction === 'back';
  const dirLabel = isBack ? '送り' : '迎え';
  const dirColour = isBack ? C_BACK : C_GO;
  const hostRef = useRef(null);
  const wsRef = useRef(null);
  const [composition, setComposition] = useState([]);
  const [dirty, setDirty] = useState(false);

  // ブロックを定義する児童＝その日の利用予定児童＋既に便に入っている児童
  const blockChildren = useMemo(() => {
    const map = new Map();
    (dayChildren ?? []).forEach((c) => map.set(c.id, c));
    trips.forEach((t) =>
      t.stops.forEach((s) => {
        if (!map.has(s.childId)) {
          const c = childById(s.childId);
          if (c) map.set(c.id, c);
        }
      }),
    );
    return [...map.values()];
  }, [dayChildren, trips]);

  useEffect(() => {
    defineTripBlocks(facilityId, blockChildren, direction);

    const toolbox = {
      kind: 'categoryToolbox',
      contents: [
        {
          kind: 'category',
          name: '運転者',
          colour: C_DRIVER,
          contents: [{ kind: 'block', type: 'driver' }],
        },
        {
          kind: 'category',
          name: '車両',
          colour: dirColour,
          contents: [{ kind: 'block', type: 'vehicle_leg' }],
        },
        { kind: 'category', name: `${dirLabel}が未割当の児童`, colour: C_RIDER, custom: 'UNASSIGNED' },
        { kind: 'category', name: '本日の児童（全員）', colour: '#7c8d99', custom: 'ALL_CHILDREN' },
      ],
    };

    const ws = Blockly.inject(hostRef.current, {
      toolbox,
      theme: houdeiTheme,
      renderer: 'zelos',
      media: `${import.meta.env.BASE_URL}blockly-media/`,
      readOnly,
      trashcan: true,
      zoom: { controls: true, wheel: true, startScale: 0.8, minScale: 0.35, maxScale: 1.6 },
      grid: { spacing: 24, length: 3, colour: '#dde3e8', snap: true },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    wsRef.current = ws;

    /* --- 動的カテゴリ --- */
    const childBlock = (c) => ({ kind: 'block', type: childBlockType(c.id) });

    ws.registerToolboxCategoryCallback('ALL_CHILDREN', () =>
      blockChildren.length
        ? blockChildren.map(childBlock)
        : [{ kind: 'label', text: '本日の利用予定児童がいません' }],
    );

    ws.registerToolboxCategoryCallback('UNASSIGNED', (workspace) => {
      const used = new Set(
        workspace
          .getAllBlocks(false)
          .filter((b) => b.type.startsWith('child_') && !b.isInFlyout)
          .map((b) => b.type),
      );
      const rest = blockChildren.filter((c) => !used.has(childBlockType(c.id)));
      return rest.length
        ? rest.map(childBlock)
        : [{ kind: 'label', text: `${dirLabel}はすべての児童が割り当て済みです` }];
    });

    // 読み込み中に飛んでくるイベントは編集ではないので、
    // FINISHED_LOADING が届くまでは「未保存の変更」と見なさない
    let loaded = false;
    const listener = (e) => {
      if (e.isUiEvent) return;
      setComposition(readWorkspace(ws, direction));
      if (e.type === Blockly.Events.FINISHED_LOADING) {
        loaded = true;
        return;
      }
      if (loaded) setDirty(true);
    };
    ws.addChangeListener(listener);

    Blockly.serialization.workspaces.load(tripsToState(trips), ws);
    setComposition(readWorkspace(ws, direction));

    const ro = new ResizeObserver(() => Blockly.svgResize(ws));
    ro.observe(hostRef.current);

    return () => {
      ro.disconnect();
      ws.removeChangeListener(listener);
      ws.dispose();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, date, direction, readOnly, blockChildren]);

  /* ---------- 検証 ---------- */
  const withNames = useMemo(
    () => composition.map((t) => ({ ...t, driverName: staffById(t.driverId)?.name ?? t.driverId })),
    [composition],
  );

  const issues = useMemo(
    () => validateComposition(withNames, { expected, direction }),
    [withNames, expected, direction],
  );
  const errors = issues.filter((i) => i.tone === 'danger');

  const apply = () => {
    onApply(composition);
    setDirty(false);
  };

  const reset = () => {
    const ws = wsRef.current;
    if (!ws) return;
    ws.clear();
    Blockly.serialization.workspaces.load(tripsToState(trips), ws);
    setDirty(false);
  };

  const tidy = () => wsRef.current?.cleanUp();

  const driverCount = new Set(composition.map((t) => t.driverId)).size;
  const transfers = withNames.filter((t) => t.legCount > 1);

  return (
    <div className="col gap-12">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <span className="small">
          <strong>{dirLabel}の編成：</strong>「運転者」を出し、その中に「車両」を積みます。事業所に戻って別の車両に乗り換える場合は車両を続けて積みます。児童は車両の中に{isBack ? '降車' : '乗車'}順に積みます。
        </span>
        <div className="grow" />
        <span className="blockly-legend">
          <span>
            <i className="swatch" style={{ background: C_DRIVER }} />
            運転者
          </span>
          <span>
            <i className="swatch" style={{ background: dirColour }} />
            車両（{dirLabel}）
          </span>
          <span>
            <i className="swatch" style={{ background: C_RIDER }} />
            児童
          </span>
        </span>
        <span className="sep" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={tidy}>
          <Icon name="filter" size={14} />
          整列
        </button>
        <button type="button" className="btn btn-default btn-sm" onClick={reset} disabled={!dirty}>
          <Icon name="refresh" size={14} />
          元に戻す
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={apply}
          disabled={readOnly || !dirty || errors.length > 0}
          title={errors.length ? 'エラーを解消してください' : ''}
        >
          <Icon name="save" size={14} />
          この編成を保存
        </button>
      </div>

      {issues.length > 0 && (
        <div className="col gap-8">
          {errors.length > 0 && (
            <Note tone="danger" icon="alert">
              <strong>{errors.length}件のエラーがあります。</strong> 解消するまで保存できません。
            </Note>
          )}
          <div className="card">
            <div className="card-body" style={{ paddingTop: 10, paddingBottom: 10 }}>
              <ul className="col gap-4">
                {issues.slice(0, 8).map((it, i) => (
                  <li key={`${it.text}-${i}`} className="row gap-8 small">
                    <span className={`dot ${it.tone}`} />
                    <span className={it.tone === 'danger' ? 'strong' : 'sub'}>{it.text}</span>
                  </li>
                ))}
                {issues.length > 8 && <li className="tiny muted">ほか {issues.length - 8} 件</li>}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head">
          <div>
            <h2>{dirLabel}のキャンバス</h2>
            <div className="sub muted">
              運転者 {driverCount}名 ／ 車両 {composition.length}台 ／{' '}
              {isBack ? '降車' : '乗車'} {composition.reduce((n, t) => n + t.childIds.length, 0)}名
              {transfers.length > 0 && ' ／ 乗り換えあり'}
            </div>
          </div>
          <div className="row gap-8">
            {dirty && <Badge tone="warn">未保存の変更</Badge>}
            {readOnly && <Badge tone="muted">閲覧のみ</Badge>}
          </div>
        </div>
        <div ref={hostRef} className="blockly-host" />
      </div>

      {/* ---- 編成のプレビュー（運転者ごと） ---- */}
      <div className="grid grid-3">
        {[...new Set(withNames.map((t) => t.driverId))].map((did) => {
          const legs = withNames
            .filter((t) => t.driverId === did)
            .sort((a, b) => (a.departAt || '').localeCompare(b.departAt || ''));
          const s = staffById(did);
          return (
            <div key={did} className="card">
              <div className="card-head">
                <div>
                  <h2>{s?.name ?? did}</h2>
                  <div className="tiny muted">
                    {s?.jobTitle} ／ 担当 {legs.length}台
                  </div>
                </div>
                {legs.length > 1 && <Badge tone="info">乗り換えあり</Badge>}
              </div>
              <div>
                {legs.map((t, li) => {
                  const v = vehicleById(t.vehicleId);
                  return (
                    <div
                      key={t.blockId}
                      style={{
                        borderTop: li ? '1px solid var(--divider)' : 0,
                        borderLeft: `3px solid ${dirColour}`,
                      }}
                    >
                      <div className="row-between" style={{ padding: '9px 13px' }}>
                        <span className="row gap-8">
                          <Badge tone={isBack ? 'warn' : 'info'}>{dirLabel}</Badge>
                          <span className="small strong">{v?.name ?? '車両未設定'}</span>
                        </span>
                        <span className="tiny muted">
                          {t.departAt || '時刻未設定'} ／ {t.childIds.length}名
                        </span>
                      </div>
                      <ul className="list">
                        {t.stops.map((st, i) => (
                          <li key={`${st.childId}-${i}`} className="stop-row">
                            <span className="stop-order">{i + 1}</span>
                            <span className="grow">
                              <span className="small strong">
                                {childById(st.childId)?.name ?? st.childId}
                              </span>
                              <br />
                              <span className="tiny muted">
                                {st.place || '（場所未設定）'} で{eventOf(t.direction)}
                              </span>
                            </span>
                            <span className="mono tiny muted">{st.eta}</span>
                          </li>
                        ))}
                        {!t.stops.length && (
                          <li className="stop-row muted small">乗せる児童がいません</li>
                        )}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
