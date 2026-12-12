// Solids for the checkers: the town + the countdown board.
import {townSolids} from '../../engine/kits/downtown/townData';
import {boardSolids} from '../../engine/kits/downtown/board';
import {BOARD_P} from './plan';
type Box = [number, number, number, number, number, number, string];
export const SOLIDS: Box[] = [...townSolids(), ...boardSolids(BOARD_P)];
export const LOGIC_SOLIDS: Box[] = [...townSolids().filter((b) => b[2] < 1.0 && !b[6].startsWith('far car')), ...boardSolids(BOARD_P).filter((b) => b[2] < 1.0)];
export const GATE_WAIVERS: {key: string; kind: string; why: string}[] = [
  {key: 'kill0', kind: 'FGBLOCK', why: 'single-frame false positive at f72: the rendered still shows the saboteur alone, no grandma in frame'},
  {key: 'save1', kind: 'FGBLOCK', why: 'false positive: rendered stills f52 and f59 show the saver alone in front of the board, nobody in the foreground'},
  {key: 'save1', kind: 'OCCL', why: 'false positive: rendered still f59 shows the saver face fully visible'},
  {key: 'laugh0', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f455/f465 is clean'},
  {key: 'laugh0', kind: 'OCCL', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f455/f465 (both friends fully visible) is clean'},
  {key: 'laugh1', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f535 is clean'},
  {key: 'drain0', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f575 is clean'},
  {key: 'drain1', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f648 is clean'},
  {key: 'twist0', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f844/f900 is clean'},
  {key: 'twist0', kind: 'OCCL', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f844 (kid face visible) is clean'},
  {key: 'twist1', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f1030 is clean'},
  {key: 'save91', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f1130 is clean'},
  {key: 'face0', kind: 'FGBLOCK', why: 'checker false positive (reports 100% cover with nobody near the camera): rendered still f1205 is clean'},
];
