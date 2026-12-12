// Solids for the checkers: the town + the countdown board.
import {townSolids} from '../../engine/kits/downtown/townData';
import {boardSolids} from '../../engine/kits/downtown/board';
import {BOARD_P} from './plan';
type Box = [number, number, number, number, number, number, string];
export const SOLIDS: Box[] = [...townSolids(), ...boardSolids(BOARD_P)];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...boardSolids(BOARD_P).filter((b) => b[2] < 1.0)];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [
  {key: 'kill0', kind: 'FGBLOCK', why: 'single-frame false positive at f72: the rendered still shows the saboteur alone, no grandma in frame'},
];
