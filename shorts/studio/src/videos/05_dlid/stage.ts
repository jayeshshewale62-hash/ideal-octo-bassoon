// Who stands where (first 10 s): the saver and the saboteur in front of the board, a crowd behind them in the street,
// everybody watching the board. Times come from the voice (T / W), so a new voice re-times the acting automatically.
import {TOTAL, shotAt, oldF, realOf, T, type V3} from '../../engine/core/clock';
import {autoGaze} from '../../engine/core/staging';
import {PersonP, seq} from '../../engine/chars/rig';
import type {CarP, MeterP, Things} from '../../engine/kits/downtown/street';
import type {CartP} from '../../engine/kits/grocery/store';
import type {Who} from '../../engine/chars/charparts';
import {BOARD_FACE, SAVER, SABOTEUR, throwAt} from './plan';
export {TOTAL, shotAt, oldF};
export type Stage = {people: PersonP[]; carts: CartP[]; extra: string[]; cars: CarP[]; meters: MeterP[]; things: Things; clock: number; nStoryCars: number};

const CROWD: [Who, V3, 'idle' | 'think' | 'lookSide' | 'cross'][] = [
  // two wings on the sidewalk + parking lane, a clear corridor in the middle for the camera
  ['grandma', [-2.7, 0, 8.6], 'idle'], ['kid', [-3.3, 0, 9.5], 'idle'], ['woman', [-4.4, 0, 8.9], 'think'], ['rancher', [-4.0, 0, 10.6], 'lookSide'], ['man', [-5.2, 0, 10.0], 'cross'],
  ['cop', [2.9, 0, 8.7], 'cross'], ['youngwoman', [3.6, 0, 9.7], 'idle'], ['magee', [4.6, 0, 8.8], 'think'], ['preacher', [4.4, 0, 10.8], 'idle'], ['goldman', [6.0, 0, 11.4], 'idle'],
  ['shopper', [-5.6, 0, 8.7], 'idle'],
  // the back of the crowd: repeats with other seeds, further out in the street (seen in the wide)
  ['youngwoman', [-3.0, 0, 12.2], 'idle'], ['man', [-4.8, 0, 12.8], 'idle'], ['kid', [-6.3, 0, 11.6], 'idle'], ['grandma', [-5.2, 0, 15.2], 'think'],
  ['woman', [-6.0, 0, 13.9], 'idle'], ['rancher', [3.1, 0, 12.3], 'cross'], ['shopper', [4.9, 0, 12.9], 'idle'], ['magee', [3.6, 0, 14.4], 'idle'],
  ['cop', [6.4, 0, 13.6], 'idle'], ['youngman', [7.0, 0, 9.6], 'think'], ['preacher', [-7.2, 0, 10.4], 'idle'],
];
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
  autoGaze(P, []);
  return {people: P, carts: [], extra: [], cars: [], meters: [], things: {}, clock: 9 + f / 30 / 120, nStoryCars: 0};
}
