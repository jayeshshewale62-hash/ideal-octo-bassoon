// What the board shows and which coins fly, as a function of real time (seconds). Shared by stage.ts and set.tsx.
// Every beat is pinned to a word of the voice (T), so a new recording re-times the whole board automatically.
import {T, SHOT_REAL as R} from '../../engine/core/clock';
import type {V3} from '../../engine/core/clock';

export const BOARD_P: V3 = [0, 0, 5.95];
export const BOARD_FACE: V3 = [0, 3.55, 6.0];   // the display (gaze target, coin target)
export const SAVER: V3 = [-1.0, 0, 8.9];
export const SABOTEUR: V3 = [1.2, 0, 9.0];
export const COP: V3 = [2.9, 0, 8.7];
export const GRANNY: V3 = [-2.7, 0, 8.6];

const GREEN = '#7dffb0', AMBER = '#ffd36a', RED = '#ff5a4f', GOLD = '#ffd36a';
type Ev = {at: number; kind: 'save' | 'sab' | 'to' | 'rate'; from?: V3; fly?: number; to?: number; rate?: number; group?: number};
const hand = (p: V3, s = 1): V3 => [p[0] + 0.35 * s, 1.1, p[2]];
const rnd = (i: number) => { const x = Math.sin(i * 91.3 + 17.1) * 43758.5453; return x - Math.floor(x); };

let EVC: Ev[] | null = null;
export const evs = (): Ev[] => EVC ??= (() => {
  const e: Ev[] = [
    {at: T('save', 'two') + 0.12, kind: 'save', from: hand(SAVER), fly: 0.42},
    {at: T('kill', 'one'), kind: 'sab', from: hand(SABOTEUR, -1), fly: 0.38},
    {at: T('rules', 'sixty'), kind: 'save', from: [-0.9, 1.6, 9.5], fly: 0.4},
    {at: T('rules', 'five'), kind: 'sab', from: [0.9, 1.6, 9.5], fly: 0.36},
    {at: T('drain', 'five'), kind: 'sab', from: hand(COP, -1), fly: 0.4},
    {at: T('drain', 'another') + 0.1, kind: 'sab', from: hand(GRANNY), fly: 0.4},
  ];
  // "then ten more": ten coins from all over the crowd, the last one leaves 0:40
  const t0 = T('drain', 'ten');
  for (let i = 0; i < 10; i++) e.push({at: t0 + 0.2 + i * 0.13, kind: 'sab', group: i, from: [(rnd(i) - 0.5) * 9, 1.4 + rnd(i + 5) * 0.4, 9.5 + rnd(i + 9) * 3], fly: 0.45});
  // "forty seconds left" -> the clock runs fast enough to read 0:09 on "nine", then real time again
  const tF = T('gone', 'forty'), tN = T('save9', 'nine');
  e.push({at: tF, kind: 'to', to: 40, rate: 31 / (tN - tF)}, {at: tN, kind: 'to', to: 9, rate: 1});
  e.push({at: T('save9', 'dollars') + 0.1, kind: 'save', from: hand(SAVER), fly: 0.42});
  // 3 a.m.: the friend watches it crawl to one minute
  e.push({at: R.friend, kind: 'to', to: 60 + (R.cta - R.friend), rate: 1});
  return e.sort((a, b) => a.at - b.at);
})();

export type BoardState = {sec: number; col: string; flash: number; tag?: {text: string; col: string; k: number}; label?: string};
const statusCol = (s: number) => s < 60 ? RED : s < 300 ? AMBER : GREEN;
export function boardAt(t: number): BoardState {
  let sec = 47, last = 0, rate = 1, lastEv: Ev | null = null, g0 = 0;
  for (const e of evs()) {
    if (t < e.at) break;
    sec -= (e.at - last) * rate; last = e.at;
    if (e.kind === 'save') sec = 3600;
    else if (e.kind === 'sab') { if (e.group === undefined) sec -= 300; else { if (e.group === 0) g0 = sec; sec = g0 + (40 - g0) * (e.group + 1) / 10; } }
    else { sec = e.to!; rate = e.rate!; }
    if (e.kind === 'save' || e.kind === 'sab') lastEv = e;
  }
  sec = Math.max(0, sec - (t - last) * rate);
  if (t >= R.cta) return {sec, col: GOLD, flash: Math.max(0, 1 - (t - R.cta) / 0.5), label: 'JOIN'};
  // "and if it ever hits zero, the season dies": a what-if roll down to 00:00, then a dead blinking board
  const w0 = T('dies', 'ever'), wz = T('dies', 'zero');
  if (t >= w0 && t < R.laugh) {
    if (t < wz) return {sec: sec * (1 - (t - w0) / (wz - w0)), col: RED, flash: 0};
    const on = Math.floor((t - wz) * 4) % 2 === 0;
    return {sec: 0, col: on ? RED : '#4a1a1e', flash: t - wz < 0.3 ? 1 - (t - wz) / 0.3 : 0};
  }
  const since = lastEv ? t - lastEv.at : 9;
  const flash = Math.max(0, 1 - since / 0.45);
  const col = lastEv?.kind === 'sab' && since < 0.7 ? RED : statusCol(sec);
  const tag = lastEv && since < 1.1 ? {text: lastEv.kind === 'save' ? '60:00' : '-5:00', col: lastEv.kind === 'save' ? '#2f8a5a' : '#b2391f', k: since / 1.1} : undefined;
  return {sec, col, flash, tag};
}

/** coins in flight at time t: position + spin */
export function coinsAt(t: number): {p: V3; spin: number}[] {
  const out: {p: V3; spin: number}[] = [];
  for (const e of evs()) {
    if (!e.from || !e.fly) continue;
    const u = (t - (e.at - e.fly)) / e.fly; if (u < 0 || u >= 1) continue;
    const a = e.from, b: V3 = [BOARD_FACE[0] + (e.kind === 'save' ? -0.45 : 0.45), BOARD_FACE[1] - 0.2, BOARD_FACE[2] + 0.15];
    const h = 0.9 * 4 * u * (1 - u);
    out.push({p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + h, a[2] + (b[2] - a[2]) * u], spin: t * 28 + (e.group ?? 0)});
  }
  return out;
}
/** throw time (coin leaves the hand) of the first save / sab event at or after time t */
export const throwAfter = (kind: 'save' | 'sab', t: number) => { const e = evs().find((x) => x.kind === kind && x.at >= t)!; return e.at - (e.fly ?? 0); };
export const landAfter = (kind: 'save' | 'sab', t: number) => evs().find((x) => x.kind === kind && x.at >= t)!.at;
export const throwAt = (i: number) => { const e = evs()[i]; return e.at - (e.fly ?? 0); };
