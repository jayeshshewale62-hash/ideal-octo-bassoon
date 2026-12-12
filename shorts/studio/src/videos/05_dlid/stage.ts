// Who stands where (first 10 s): the saver and the saboteur in front of the board, a crowd behind them in the street,
// everybody watching the board. Times come from the voice (T / W), so a new voice re-times the acting automatically.
import {TOTAL, shotAt, oldF, realOf, T, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import type {Who} from '../../engine/chars/charparts';
import {townSolids} from '../../engine/kits/downtown/townData';
const SOL = townSolids();
import {BOARD_FACE, SAVER, SABOTEUR, throwAt} from './plan';
export {TOTAL, shotAt, oldF};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};

const CROWD: [Who, V3, 'idle' | 'think' | 'lookSide' | 'cross'][] = [
  // two wings on the sidewalk + parking lane, a clear corridor in the middle for the camera
  ['grandma', [-2.7, 0, 8.6], 'idle'], ['kid', [-3.3, 0, 9.5], 'idle'], ['woman', [-4.4, 0, 8.9], 'think'], ['rancher', [-4.0, 0, 10.6], 'lookSide'], ['man', [-5.2, 0, 10.0], 'cross'],
  ['cop', [2.9, 0, 8.7], 'cross'], ['youngwoman', [3.6, 0, 9.7], 'idle'], ['magee', [4.6, 0, 8.8], 'think'], ['preacher', [4.4, 0, 10.8], 'idle'], ['goldman', [6.0, 0, 11.4], 'idle'],
  ['shopper', [-5.6, 0, 8.7], 'idle'],
];
// the big crowd: a jittered grid that fills the street and the far sidewalk (deterministic), leaving the camera corridor
// (|x| < 2.4 in front of z 14.9), the far parked cars (z 15.9-18.1), lamps, hydrant and bins clear.
const IDS: Who[] = ['goldman', 'woman', 'man', 'grandma', 'youngman', 'youngwoman', 'shopper', 'shopper2', 'kid', 'magee', 'preacher', 'rancher', 'cop'];
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** ground spots of the low cameras (from takes.ts solves): keep the mob out of their faces */
const CAM_CLEAR: [number, number][] = [[-2.65, 13.2], [2.7, 11.6], [1.7, 11.8], [0, 14.2], [-1.4, 14.2], [1.1, 13.8]];
/** [look, position, seed, wideOnly]: wideOnly people stand in the camera corridor, so they appear only in the wide 'world' shot */
export const MOB: [Who, V3, number, boolean][] = (() => {
  const o: [Who, V3, number, boolean][] = [], taken: [number, number][] = [...CROWD.map((c) => [c[1][0], c[1][2]] as [number, number]), [SAVER[0], SAVER[2]], [SABOTEUR[0], SABOTEUR[2]]];
  let n = 0;
  for (let z = 8.5; z <= 21.4; z += 0.95) for (let x = -10.5; x <= 10.5; x += 0.95) {
    n++; const px = x + (rnd(n) - 0.5) * 0.6, pz = z + (rnd(n + 99) - 0.5) * 0.5;
    let wide = Math.abs(px) < (pz > 9.6 ? 3.6 : 2.4) && pz < 15.2;   // camera corridor
    if (pz > 15.7 && pz < 18.3) continue;                              // far parked cars + far curb
    if (pz < 11.2 && Math.abs(px) > 6.3) continue;
    if (SOL.some((b) => b[2] < 1.3 && px > b[0] - 0.4 && px < b[1] + 0.4 && pz > b[4] - 0.4 && pz < b[5] + 0.4)) continue;   // street furniture                    // near lamps / hydrant / clock / bins
    if (pz > 18.2 && [-11.25, -2.25, 6.75, -8.6].some((lx) => Math.abs(px - lx) < 0.6)) continue;   // far lamps + hydrant
    if (CAM_CLEAR.some(([cx, cz]) => Math.hypot(px - cx, pz - cz) < 2.9)) wide = true;   // nobody right in front of a camera position
    if (taken.some(([tx, tz]) => Math.hypot(px - tx, pz - tz) < 0.85)) continue;
    if (rnd(n + 7) < 0.18) continue;                                   // gaps: a crowd, not a parade
    taken.push([px, pz]); o.push([IDS[Math.floor(rnd(n + 3) * IDS.length)], [+px.toFixed(2), 0, +pz.toFixed(2)], n, wide]);
  }
  return o;
})();
const s30 = (sec: number) => Math.round(sec * 30);

export function stage(f: number): Stage {
  const t = realOf(f / 30), P: PersonP[] = [];
  const look: V3 = BOARD_FACE;
  // the saver: worried -> tosses his coin -> cheers when the board jumps to 60:00
  const tSave = throwAt(0), tLand = T('save', 'two') + 0.12;
  P.push({who: 'youngman', p: SAVER, ...seq(f, [[0, 'idle', 'worried'], [s30(tSave - 0.15), 'present', 'surprised'], [s30(tLand + 0.05), 'cheer', 'grin'], [s30(tLand + 1.3), 'idle', 'happy']]), gaze: look});
  // the saboteur: smug, flicks his coin, proud of the damage
  const tSab = throwAt(1), tHit = T('kill', 'one');
  P.push({who: 'shopper2', p: SABOTEUR, ...seq(f, [[0, 'idle', 'smug'], [s30(tSab - 0.12), 'point', 'smirk'], [s30(tHit + 0.1), 'proud', 'smug']]), gaze: look});
  // the crowd: watching; a gasp when five minutes vanish
  CROWD.forEach(([who, p, act], i) => {
    const gasp = t > tHit + 0.05 + (i % 3) * 0.06 && t < tHit + 1.6;
    P.push({who, p, act, expr: gasp ? 'shock' : t > tLand && t < tHit ? 'happy' : i % 2 ? 'neutral' : 'worried', gaze: look, seed: i * 7 + 3});
  });
  const isWide = shotAt(f).name === 'world';
  MOB.forEach(([who, p, n, wideOnly], i) => {
    if (wideOnly && !isWide) return;
    const d = rnd(n + 11) * 0.35, cheer = t > tLand + d && t < tLand + 1.0 + d && rnd(n + 5) < 0.45, gasp = t > tHit + 0.05 + d && t < tHit + 1.5;
    const idle = (['idle', 'idle', 'think', 'cross', 'lookSide'] as const)[Math.floor(rnd(n + 13) * 5)];
    P.push({who, p, act: cheer ? 'cheer' : idle, expr: gasp ? 'shock' : cheer ? 'grin' : rnd(n + 17) < 0.5 ? 'worried' : 'neutral', gaze: look, seed: 40 + i * 3});
  });
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: 9 + f / 30 / 120, nStoryCars: 0};
}
