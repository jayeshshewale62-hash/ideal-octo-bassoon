// A 1930s newspaper front page (generic prop): masthead, big headline, a photo box (a drawn toon face, or a "?" silhouette
// for "this could be you"), a name / channel line and filler columns. Faces +z; the story passes position, size and texts.
import React, {useMemo} from 'react';
import * as THREE from 'three';

const INK = '#241726', FONT = '"Archivo Black", Impact, sans-serif';
export type FrontPageP = {p: [number, number, number]; ry?: number; rx?: number; h?: number; mast: string; head: string; name: string; sub: string; face: boolean};
const cache = new Map<string, THREE.Texture>();
function pageTex(f: FrontPageP) {
  const key = [f.mast, f.head, f.name, f.sub, f.face].join('|'); const hit = cache.get(key); if (hit) return hit;
  const W = 640, H = 840, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const fit = (t: string, fs: number, max: number) => { g.font = `900 ${fs}px ${FONT}`; while (g.measureText(t).width > max && fs > 10) { fs -= 2; g.font = `900 ${fs}px ${FONT}`; } };
  g.fillStyle = '#f1e8d2'; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  fit(f.mast, 60, W - 60); g.fillText(f.mast, W / 2, 58); g.fillRect(28, 100, W - 56, 7); g.fillRect(28, 113, W - 56, 2);
  fit(f.head, 120, W - 50); g.fillStyle = '#b2391f'; g.fillText(f.head, W / 2, 190);
  // photo box
  const bx = 120, by = 268, bw = W - 240, bh = 330; g.fillStyle = '#d9cfb6'; g.fillRect(bx, by, bw, bh); g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(bx, by, bw, bh);
  const cx = W / 2, cy = by + bh * 0.56;
  if (f.face) {   // toon saver: white bean head, dot eyes, big grin, straw boater with a red band
    g.fillStyle = '#e3a33a'; g.fillRect(cx - 120, by + bh - 70, 240, 70); g.strokeRect(cx - 120, by + bh - 70, 240, 70);
    g.fillStyle = '#fbf8f0'; g.beginPath(); g.ellipse(cx, cy, 92, 104, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 7; g.stroke();
    g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 34, cy - 10, 10, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = 7; g.beginPath(); g.arc(cx, cy + 22, 42, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = '#f2c23a'; g.beginPath(); g.ellipse(cx, cy - 92, 130, 26, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillRect(cx - 74, cy - 150, 148, 60); g.strokeRect(cx - 74, cy - 150, 148, 60); g.fillStyle = '#c8432a'; g.fillRect(cx - 72, cy - 112, 144, 18);
  } else {
    g.fillStyle = '#9a917c'; g.beginPath(); g.ellipse(cx, cy - 18, 78, 88, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(cx, by + bh, 140, 80, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#f1e8d2'; g.font = `900 120px ${FONT}`; g.fillText('?', cx, cy - 12);
  }
  g.fillStyle = INK; fit(f.name, 56, W - 60); g.fillText(f.name, W / 2, 650); fit(f.sub, 34, W - 80); g.fillStyle = '#2a5f9a'; g.fillText(f.sub, W / 2, 704);
  g.fillStyle = '#9a917c'; for (let r = 0; r < 5; r++) for (const x0 of [28, 226, 424]) g.fillRect(x0, 742 + r * 18, 188, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cache.set(key, t); return t;
}
export const FrontPage: React.FC<{f: FrontPageP}> = ({f}) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({side: THREE.DoubleSide, toneMapped: false}), []);
  m.map = pageTex(f); m.color.setScalar(0.92); m.needsUpdate = true;
  const h = f.h ?? 0.8;
  return <group position={f.p} rotation={[f.rx ?? 0, f.ry ?? 0, 0]}>
    <mesh material={m}><planeGeometry args={[h * 640 / 840, h]} /></mesh>
  </group>;
};
