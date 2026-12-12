// Who stands where: the saver and the saboteur in front of the board, a big crowd behind them in the street,
// everybody watching the board; at 3 a.m. only the friend who laughed is left. Times come from the voice (T / W), so a new voice re-times the acting automatically.
import {TOTAL, shotAt, oldF, realOf, T, SHOT_REAL as R, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import type {Who} from '../../engine/chars/charparts';
import {townSolids} from '../../engine/kits/downtown/townData';
const SOL = townSolids();
import {BOARD_FACE, SAVER, SABOTEUR, COP, GRANNY, throwAt, throwAfter, landAfter} from './plan';
import type {FrontPageP} from '../../engine/kits/downtown/frontpage';
export {TOTAL, shotAt, oldF};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};

const CROWD: [Who, V3, 'idle' | 'think' | 'lookSide' | 'cross'][] = [
  // two wings on the sidewalk + parking lane, a clear corridor in the middle for the camera
  ['grandma', GRANNY, 'idle'], ['kid', [-3.3, 0, 9.5], 'idle'], ['woman', [-4.4, 0, 8.9], 'think'], ['rancher', [-4.0, 0, 10.6], 'lookSide'], ['man', [-5.2, 0, 10.0], 'cross'],
  ['cop', COP, 'cross'], ['youngwoman', [3.6, 0, 9.7], 'idle'], ['magee', [4.6, 0, 8.8], 'think'], ['preacher', [4.4, 0, 10.8], 'idle'], ['goldman', [6.0, 0, 11.4], 'idle'],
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
/** the kid with the newspaper steps into the open from the twist on */
export const KID_AT: V3 = [-3.2, 0, 11.0];
export const FRIEND_NIGHT: V3 = [-0.6, 0, 7.7];
/** the two friends step into the open street for their scene */
const FRIENDS: Record<string, V3> = {woman: [-0.65, 0, 11.5], man: [0.55, 0, 11.7]};
const PAGE = {mast: 'THE DAILY COUNTDOWN', head: 'SAVED!'};

export function stage(f: number): Stage {
  const t = realOf(f / 30), P: PersonP[] = [], shot = shotAt(f).name;
  const look: V3 = BOARD_FACE, night = t >= R.friend;
  if (night) {   // 3 a.m.: the friend who laughed, alone, tired, waiting for it to drop under a minute
    P.push({who: 'man', p: FRIEND_NIGHT, ...seq(f, [[0, 'tired', 'tired'], [s30(T('friend', 'waiting')), 'think', 'worried']]), gaze: look});
    return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: 3 + f / 30 / 3600, nStoryCars: 0};
  }
  // beats (real seconds)
  const tLand = T('save', 'two') + 0.12, tHit = T('kill', 'one');
  const hits = [tHit, T('rules', 'five'), T('drain', 'five'), T('drain', 'another') + 0.1, T('drain', 'ten') + 0.2];
  const saves = [tLand, T('rules', 'sixty'), landAfter('save', R.save9)];
  const sinceHit = Math.min(...hits.map((h) => t >= h ? t - h : 99)), sinceSave = Math.min(...saves.map((h) => t >= h ? t - h : 99));
  const dead = t >= T('dies', 'zero') && t < R.laugh, scared = t >= R.gone && t < landAfter('save', R.save9), bigWin = t >= landAfter('save', R.save9);
  const mood = (i: number, base: 'neutral' | 'worried' = 'neutral') => (sinceHit < 1.4 || dead ? 'shock' : sinceSave < 1.6 || bigWin ? 'grin' : scared ? 'worried' : base);

  // the saver: worried -> tosses his coin -> cheers; again at 0:09
  const sv0 = throwAt(0), sv2 = throwAfter('save', R.save9), sv2L = landAfter('save', R.save9);
  P.push({who: 'youngman', p: SAVER, ...seq(f, [[0, 'idle', 'worried'], [s30(sv0 - 0.15), 'present', 'surprised'], [s30(tLand + 0.05), 'cheer', 'grin'], [s30(tLand + 1.3), 'idle', 'happy'],
    [s30(R.gone), 'idle', 'worried'], [s30(sv2 - 0.2), 'present', 'surprised'], [s30(sv2L + 0.05), 'cheer', 'grin'], [s30(sv2L + 1.6), 'proud', 'proud']]), gaze: look});
  // the saboteur: smug, flicks his coin, proud of the damage; shocked when it is saved at the end
  const tSab = throwAt(1);
  P.push({who: 'shopper2', p: SABOTEUR, ...seq(f, [[0, 'idle', 'smug'], [s30(tSab - 0.12), 'point', 'smirk'], [s30(tHit + 0.1), 'proud', 'smug'], [s30(sv2L), 'slump', 'shock']]), gaze: look});
  // the named crowd
  const tCop = throwAfter('sab', T('drain', 'five') - 0.01), tGran = throwAfter('sab', T('drain', 'another'));
  CROWD.forEach(([who, p0, act], i) => {
    let p = p0, A: PersonP = {who, p, act, expr: mood(i, i % 2 ? 'neutral' : 'worried'), gaze: look, seed: i * 7 + 3};
    if (who === 'woman' && shot === 'laugh') A = {...A, p: FRIENDS.woman, ...seq(f - s30(R.laugh), [[0, 'cheer', 'grin'], [s30(T('laugh', 'who') - R.laugh), 'talk', 'smug'], [s30(T('laugh', 'someone') - R.laugh), 'cross', 'smirk']]), gaze: [0.55, 1.5, 11.7]};
    if (who === 'man' && shot === 'laugh') A = {...A, p: FRIENDS.man, ...seq(f - s30(R.laugh), [[0, 'cheer', 'grin'], [s30(T('laugh', 'who') - R.laugh), 'cross', 'smirk'], [s30(T('laugh', 'someone') - R.laugh), 'shrug', 'smug']]), gaze: [-0.65, 1.5, 11.5]};
    if (who === 'cop' && t > tCop - 0.4 && t < tCop + 1.2) A = {...A, act: t < tCop + 0.25 ? 'point' : 'proud', expr: 'smirk'};
    if (who === 'grandma' && t > tGran - 0.4 && t < tGran + 1.2) A = {...A, act: t < tGran + 0.25 ? 'point' : 'proud', expr: 'smug'};
    if (who === 'kid' && t >= R.twist) A = {...A, p: KID_AT, act: 'present', expr: 'grin'};
    if (bigWin && i % 2 === 0) A.act = 'cheer';
    P.push(A);
  });
  // the mob
  const wideNow = shot === 'world' || (shot === 'gone' && t >= T('gone', 'whole') - 0.1) || (shot === 'face' && t >= T('face', 'every') - 0.1);
  MOB.forEach(([who, p, n, wideOnly], i) => {
    if (wideOnly && !wideNow) return;
    const d = rnd(n + 11) * 0.35, cheer = (sinceSave > d && sinceSave < 1.0 + d && rnd(n + 5) < 0.45) || (bigWin && rnd(n + 5) < 0.6 && t - sv2L > d && t - sv2L < 2.2 + d);
    const idle = (['idle', 'idle', 'think', 'cross', 'lookSide'] as const)[Math.floor(rnd(n + 13) * 5)];
    const paper = shot === 'face' && rnd(n + 23) < 0.4;
    P.push({who, p, act: paper ? 'present' : cheer ? 'cheer' : dead && rnd(n + 3) < 0.4 ? 'slump' : idle, expr: mood(i, rnd(n + 17) < 0.5 ? 'worried' : 'neutral'), gaze: look, seed: 40 + i * 3});
  });
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: 9 + f / 30 / 120, nStoryCars: 0};
}

/** newspapers in the world at frame f: the kid's front page (a "?" before the save, the saver's face after) + papers held up across the crowd */
export function papersAt(f: number): FrontPageP[] {
  const t = realOf(f / 30); if (t < R.twist || t >= R.friend) return [];
  const face = t >= R.face, name = face ? '@YOUR_NAME' : 'YOUR NAME HERE', sub = face ? 'youtube.com/@yourchannel' : '+ YOUR CHANNEL';
  const o: FrontPageP[] = [{p: [KID_AT[0] + 0.5, 0.8, KID_AT[2] + 0.3], h: 0.62, ...PAGE, name, sub, face}];
  if (shotAt(f).name === 'face') MOB.forEach(([, p, n, wideOnly]) => {
    if (rnd(n + 23) >= 0.4 || (wideOnly && t < T('face', 'every') - 0.1)) return;
    o.push({p: [p[0], 1.55, p[2] + 0.3], h: 0.55, ...PAGE, name, sub, face: true});
  });
  return o;
}
