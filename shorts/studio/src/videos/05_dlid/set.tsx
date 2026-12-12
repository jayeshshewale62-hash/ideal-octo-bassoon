// Set: the 1930s downtown block (with the grocery front) + the countdown board + coins in flight.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {Tod} from '../../engine/look/look';
import {useMats, Set, type Mats} from '../../engine/kits/grocery/store';
import {Town} from '../../engine/kits/downtown/town';
import {CountdownBoard} from '../../engine/kits/downtown/board';
import {FrontPage} from '../../engine/kits/downtown/frontpage';
import {realOf} from '../../engine/core/clock';
import {papersAt, type Stage} from './stage';
import {BOARD_P, boardAt, coinsAt} from './plan';
export const AUDIO: {voice: string | null; bed: string | null} = {voice: 'dlid/voice.mp3', bed: null};
export const useSetData = () => useMats();
type P = {d: Mats; f: number; st: Stage; cam: THREE.Vector3; vel: (THREE.Vector3 | null)[]; tod: Tod};

const Coin: React.FC<{p: [number, number, number]; spin: number}> = ({p, spin}) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({color: new THREE.Color(1.6, 1.2, 0.35), toneMapped: false}), []);
  const e = useMemo(() => new THREE.MeshBasicMaterial({color: '#241726'}), []);
  return <group position={p} rotation={[spin, spin * 0.37, 0]}>
    <mesh material={m}><cylinderGeometry args={[0.11, 0.11, 0.025, 24]} /></mesh>
    <mesh material={e} scale={1.12}><cylinderGeometry args={[0.11, 0.11, 0.018, 24]} /></mesh>
  </group>;
};

export const SetBefore: React.FC<P> = ({d, f, tod}) => {
  const t = realOf(f / 30), b = boardAt(t);
  return <>
    <Set m={d} f={f} /><Town tod={tod} />
    <CountdownBoard b={{p: BOARD_P, sec: b.sec, col: b.col, flash: b.flash, tag: b.tag, label: b.label, name: 'DONTLETITDIE.ONLINE', left: ['$2 SAVE', 'BACK TO 60:00'], right: ['$1 KILL', 'MINUS 5:00']}} />
    {coinsAt(t).map((c, i) => <Coin key={i} p={c.p} spin={c.spin} />)}
    {papersAt(f).map((q, i) => <FrontPage key={i} f={q} />)}
  </>;
};
export const SetAfter: React.FC<P> = () => null;
