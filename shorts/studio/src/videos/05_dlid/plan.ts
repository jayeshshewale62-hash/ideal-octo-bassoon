// What the board shows and which coins fly, as a function of real time (seconds). Shared by stage.ts and set.tsx.
import {T} from '../../engine/core/clock';
import type {V3} from '../../engine/core/clock';

export const BOARD_P: V3 = [0, 0, 5.95];
export const BOARD_FACE: V3 = [0, 3.55, 6.0];   // the display (gaze target, coin target)
export const SAVER: V3 = [-1.0, 0, 8.9];
export const SABOTEUR: V3 = [1.2, 0, 9.0];

const GREEN = '#7dffb0', AMBER = '#ffd36a', RED = '#ff5a4f';
type Ev = {at: number; kind: 'save' | 'sab'; from: V3; fly: number};
// a coin is thrown `fly` seconds before it lands; it lands on the word that names the price
export const EVENTS = (): Ev[] => [
  {at: T('save', 'two') + 0.12, kind: 'save', from: [SAVER[0] + 0.35, 1.05, SAVER[2]], fly: 0.42},
  {at: T('kill', 'one'), kind: 'sab', from: [SABOTEUR[0] - 0.35, 1.1, SABOTEUR[2]], fly: 0.38},
  {at: T('rules', 'sixty'), kind: 'save', from: [-0.9, 1.6, 9.5], fly: 0.4},
  {at: T('rules', 'five'), kind: 'sab', from: [0.9, 1.6, 9.5], fly: 0.36},
];
let EVC: Ev[] | null = null;
const evs = () => (EVC ??= EVENTS());

export type BoardState = {sec: number; col: string; flash: number; tag?: {text: string; col: string; k: number}};
export function boardAt(t: number): BoardState {
  let sec = 47 - t, last: Ev | null = null;   // opens in the red: 00:47 and falling
  for (const e of evs()) if (t >= e.at) { sec = e.kind === 'save' ? 3600 - (t - e.at) : sec - 300; last = e; }
  const since = last ? t - last.at : 9;
  const flash = Math.max(0, 1 - since / 0.45);
  const status = sec < 60 ? RED : sec < 300 ? AMBER : GREEN;
  const col = last?.kind === 'sab' && since < 0.7 ? RED : status;
  const tag = last && since < 1.1 ? {text: last.kind === 'save' ? '60:00' : '-5:00', col: last.kind === 'save' ? '#2f8a5a' : '#b2391f', k: since / 1.1} : undefined;
  return {sec, col, flash, tag};
}

/** coins in flight at time t: position + spin */
export function coinsAt(t: number): {p: V3; spin: number}[] {
  const out: {p: V3; spin: number}[] = [];
  for (const e of evs()) {
    const u = (t - (e.at - e.fly)) / e.fly; if (u < 0 || u >= 1) continue;
    const a = e.from, b: V3 = [BOARD_FACE[0] + (e.kind === 'save' ? -0.45 : 0.45), BOARD_FACE[1] - 0.2, BOARD_FACE[2] + 0.15];
    const h = 0.9 * 4 * u * (1 - u);
    out.push({p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + h, a[2] + (b[2] - a[2]) * u], spin: t * 28});
  }
  return out;
}
export const throwAt = (i: number) => { const e = evs()[i]; return e.at - e.fly; };
