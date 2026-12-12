import {camAt} from '../camera/camera';
for (const t of [0.1, 1.6, 2.2, 3.1, 4, 6, 7, 9.5]) { const c = camAt(t); console.log(t, c.p.toArray().map(v=>v.toFixed(2)).join(','), '->', c.l.toArray().map(v=>v.toFixed(2)).join(','), c.fov.toFixed(1)); }
