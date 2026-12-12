// Camera (first 10 s): open ON the board (the hook object), cut to the saver from a low angle with the board above him,
// the saboteur, then pull out wide to show the whole town staring at one clock, then back in on the board for the rules.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {board: [[0, 3.5, 6.0], [1.7, 1.55, 0.3]], disp: [[0, 3.95, 6.0], [1.6, 1.05, 0.1]]};
export const TAKES: Take[] = [
  {name: 'save', why: 'hook: the clock fills the frame, then the guy who pays to save it, the board looming above him', keys: [
    K(R.save, 'prop:disp', 'MCU', 0, -4, 50, {push: 1.08}),
    K(T('save', 'costs') - 0.1, ['youngman', 'prop:disp'], 'MS', -15, -5, 50, {push: 1.05})]},
  {name: 'kill', why: 'the saboteur, smug, then the board takes the hit', keys: [
    K(R.kill, 'shopper2', 'MCU', 30, 2, 40, {push: 1.06}),
    K(T('kill', 'one') - 0.12, 'prop:disp', 'MCU', 0, -3, 50, {dur: 0.15, push: 1.04})]},
  {name: 'world', why: 'crane up and out: the whole town is staring at one clock', keys: [
    K(R.world, ['prop:board', 'grandma', 'cop'], 'FS', 0, 34, 50, {push: 0.94}),
    K(T('world', 'shared'), ['prop:board', 'kid', 'youngwoman'], 'FS', 24, 32, 50, {move: 'arc', dur: 1.2, push: 0.97})]},
  {name: 'rules', why: 'back on the board for the two prices', keys: [
    K(R.rules, 'prop:board', 'MCU', -10, -2, 50, {push: 1.06}),
    K(T('rules', 'one') - 0.05, 'prop:board', 'MCU', 10, -2, 50, {push: 1.06})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
