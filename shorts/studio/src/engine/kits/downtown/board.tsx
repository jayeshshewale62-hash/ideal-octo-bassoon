// A big public countdown board for the downtown street (hero prop): a riveted wooden-and-brass frame on two posts, a dark
// glowing display (MM:SS, coloured by status), a name plaque on top and two price plaques under it. Generic: the story
// passes the time, colour, flash and texts. Display textures are cached per (text, colour) so a ticking clock stays cheap.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {lookToon} from '../../look/look';
import {drawWood} from '../../look/draw';

const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
export type BoardP = {
  p: [number, number, number]; ry?: number;
  /** seconds left, shown as MM:SS */
  sec: number;
  /** display colour (status) */
  col: string;
  /** 0..1 white-hot flash on the display (a save / a sabotage landing) */
  flash?: number;
  /** a "-5:00" style tag popping out of the display (0 = hidden, 0..1 = pop progress) */
  tag?: {text: string; col: string; k: number};
  name: string; left: [string, string]; right: [string, string];
  /** optional text shown instead of MM:SS (e.g. an end card) */
  label?: string;
};
export const BOARD_W = 3.0, BOARD_H = 1.31, BOARD_Y = 3.55, POST_X = 1.35;

const cache = new Map<string, THREE.Texture>();
const mmss = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function displayTex(text: string, col: string) {
  const key = text + col; const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 448; const g = c.getContext('2d')!;
  g.fillStyle = '#17121d'; g.fillRect(0, 0, 1024, 448);
  // unlit segments behind the digits (an old scoreboard)
  g.font = `900 330px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillText('88:88', 512, 236);
  g.shadowColor = col; g.shadowBlur = 46; g.fillStyle = col; g.fillText(text, 512, 236);
  g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillText(text, 512, 230);
  g.fillStyle = col; g.fillText(text, 512, 236);
  // scanlines
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < 448; y += 6) g.fillRect(0, y, 1024, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cache.set(key, t); return t;
}
function plaqueTex(lines: [string, string], bg: string, fg: string, w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.lineWidth = 8; g.strokeStyle = fg; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 5; g.strokeStyle = INK; g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t: string, fs: number, max: number) => { g.font = `900 ${fs}px ${FONT}`; while (g.measureText(t).width > max && fs > 10) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; } };
  if (lines[1]) { fit(lines[0], 64, w - 60); g.fillText(lines[0], w / 2, h * 0.38); fit(lines[1], 34, w - 60); g.fillText(lines[1], w / 2, h * 0.74); }
  else { fit(lines[0], 70, w - 60); g.fillText(lines[0], w / 2, h * 0.54); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function tagTex(text: string, col: string) {
  const key = 'tag' + text + col; const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d')!;
  g.fillStyle = col; g.beginPath(); g.roundRect(6, 6, 500, 188, 40); g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#fbf3e0'; g.font = `900 120px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 106);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; cache.set(key, t); return t;
}

export const CountdownBoard: React.FC<{b: BoardP}> = ({b}) => {
  const M = useMemo(() => ({
    wood: lookToon({map: drawWood('#7a3b22', {planks: 6, seed: 9})}),
    brass: lookToon({color: '#c9963e'}, 0.3), post: lookToon({color: '#3d4a66'}), ink: new THREE.MeshBasicMaterial({color: INK}),
    name: new THREE.MeshBasicMaterial({map: plaqueTex([b.name, ''], '#f2b234', INK, 1024, 170)}),
    left: lookToon({map: plaqueTex(b.left, '#2f8a5a', '#fbf3e0')}), right: lookToon({map: plaqueTex(b.right, '#b2391f', '#fbf3e0')}),
  }), [b.name, b.left.join(), b.right.join()]);
  const disp = useMemo(() => new THREE.MeshBasicMaterial({toneMapped: false}), []);
  const tagM = useMemo(() => new THREE.MeshBasicMaterial({transparent: true, toneMapped: false}), []);
  disp.map = displayTex(b.label ?? mmss(b.sec), b.col); const fl = b.flash ?? 0; disp.color.setScalar(1.25 + 1.6 * fl); disp.needsUpdate = true;
  const W = BOARD_W, H = BOARD_H, Y = BOARD_Y, tk = b.tag?.k ?? 0;
  if (b.tag && tk > 0) { tagM.map = tagTex(b.tag.text, b.tag.col); tagM.opacity = Math.min(1, tk * 4) * (tk > 0.75 ? (1 - tk) * 4 : 1); tagM.needsUpdate = true; }
  const ts = 0.6 + 0.5 * Math.min(1, tk * 3);
  return <group position={b.p} rotation={[0, b.ry ?? 0, 0]}>
    {[-POST_X, POST_X].map((x) => <group key={x}>
      <mesh position={[x, (Y - H / 2) / 2, -0.05]} material={M.post} castShadow><boxGeometry args={[0.2, Y - H / 2, 0.2]} /></mesh>
      <mesh position={[x, 0.08, -0.05]} material={M.post} castShadow><boxGeometry args={[0.42, 0.16, 0.42]} /></mesh>
    </group>)}
    {/* frame */}
    <mesh position={[0, Y, -0.12]} material={M.wood} castShadow receiveShadow><boxGeometry args={[W + 0.36, H + 0.36, 0.22]} /></mesh>
    <mesh position={[0, Y, 0.0]} material={M.brass}><boxGeometry args={[W + 0.12, H + 0.12, 0.06]} /></mesh>
    <mesh position={[0, Y, 0.035]} material={disp}><planeGeometry args={[W, H]} /></mesh>
    {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => <mesh key={i} position={[sx * (W / 2 + 0.09), Y + sy * (H / 2 + 0.09), 0.02]} material={M.brass}><sphereGeometry args={[0.06, 10, 8]} /></mesh>)}
    {/* name plaque on top */}
    <mesh position={[0, Y + H / 2 + 0.48, -0.06]} material={M.wood} castShadow><boxGeometry args={[W * 0.86 + 0.16, 0.66, 0.14]} /></mesh>
    <mesh position={[0, Y + H / 2 + 0.48, 0.02]} material={M.name}><planeGeometry args={[W * 0.86, 0.52]} /></mesh>
    {/* price plaques under the display */}
    {([[-1, M.left], [1, M.right]] as const).map(([s, m]) => <group key={s} position={[s * W * 0.25, Y - H / 2 - 0.42, -0.04]}>
      <mesh material={M.ink} position={[0, 0, -0.03]}><boxGeometry args={[W * 0.46 + 0.06, 0.6, 0.06]} /></mesh>
      <mesh material={m} position={[0, 0, 0.01]}><planeGeometry args={[W * 0.46, 0.54]} /></mesh>
    </group>)}
    {b.tag && tk > 0 && tk < 1 && <mesh position={[W * 0.36, Y + H * 0.36 + 0.5 * tk, 0.3]} scale={[ts * 1.3, ts * 0.51, 1]} material={tagM}><planeGeometry args={[1, 1]} /></mesh>}
  </group>;
};
/** checker solids for a board standing at p (axis aligned, ry = 0) */
export const boardSolids = (p: [number, number, number]): [number, number, number, number, number, number, string][] => [
  [p[0] - POST_X - 0.21, p[0] - POST_X + 0.21, 0, BOARD_Y, p[2] - 0.26, p[2] + 0.16, 'board post L'],
  [p[0] + POST_X - 0.21, p[0] + POST_X + 0.21, 0, BOARD_Y, p[2] - 0.26, p[2] + 0.16, 'board post R'],
  [p[0] - BOARD_W / 2 - 0.2, p[0] + BOARD_W / 2 + 0.2, BOARD_Y - BOARD_H / 2 - 0.75, BOARD_Y + BOARD_H / 2 + 0.85, p[2] - 0.25, p[2] + 0.1, 'board'],
];
