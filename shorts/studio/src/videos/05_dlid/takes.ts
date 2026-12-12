// Camera (first 10 s): open ON the board (the hook object), cut to the saver from a low angle with the board above him,
// the saboteur, then pull out wide to show the whole town staring at one clock, then back in on the board for the rules.
import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {T} from '../../engine/core/clock';
import {SHOT_REAL as R} from './timeline';
export const PROPS: Props = {board: [[0, 3.5, 6.0], [1.7, 1.55, 0.3]], disp: [[0, 3.95, 6.0], [1.6, 1.05, 0.1]],
  paper: [[-2.7, 0.8, 11.3], [0.26, 0.32, 0.05]]};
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
  {name: 'dies', why: 'the what-if: the clock rolls to 00:00 and dies, slow push in', keys: [
    K(R.dies, 'prop:disp', 'CU', 0, -3, 50, {push: 1.12})]},
  {name: 'laugh', why: 'the two friends mocking it, then the shrug', keys: [
    K(R.laugh, ['woman', 'man'], 'MCU', 0, 2, 50, {push: 1.05}),
    K(T('laugh', 'someone') - 0.1, 'man', 'CU', 15, 2, 40, {push: 1.05})]},
  {name: 'drain', why: 'one stranger (the cop), another (granny), then ten coins hit the board', keys: [
    K(R.drain, 'cop', 'MS', -25, 0, 44, {push: 1.05}),
    K(T('drain', 'another') - 0.1, 'grandma', 'MS', 10, 0, 44, {push: 1.05}),
    K(T('drain', 'ten') - 0.1, 'prop:disp', 'MCU', 0, -3, 50, {push: 1.12})]},
  {name: 'gone', why: 'forty seconds: close on the red clock, then crane out over the worried town', keys: [
    K(R.gone, 'prop:disp', 'CU', 0, -2, 50, {push: 1.12}),
    K(T('gone', 'whole') - 0.1, ['prop:board', 'grandma', 'cop'], 'FS', 0, 34, 50, {push: 0.94})]},
  {name: 'twist', why: 'the kid with the front page, then the page itself', keys: [
    K(R.twist, ['kid', 'prop:paper'], 'MS', -15, 2, 40, {push: 1.05}),
    K(T('twist', 'front') - 0.15, 'prop:paper', 'CU', 0, 0, 40, {push: 1.06})]},
  {name: 'save9', why: '0:09 in red, the saver pays, back to 60:00', keys: [
    K(R.save9, 'prop:disp', 'CU', 0, -3, 50, {push: 1.12}),
    K(T('save9', 'someone') - 0.1, ['youngman', 'prop:disp'], 'MS', -15, -5, 50, {push: 1.05}),
    K(T('save9', 'sixty') - 0.1, 'prop:board', 'MCU', 0, -2, 50, {push: 1.06})]},
  {name: 'face', why: 'his face on the front page, then papers held up all over town', keys: [
    K(R.face, 'prop:paper', 'CU', 0, 0, 40, {push: 1.1}),
    K(T('face', 'every') - 0.1, ['prop:board', 'grandma', 'cop'], 'FS', 0, 30, 50, {push: 0.95})]},
  {name: 'friend', why: '3 a.m.: the friend who laughed, alone under the board, then the clock', keys: [
    K(R.friend, ['man', 'prop:disp'], 'MS', 15, -8, 58, {push: 1.05}),
    K(T('friend', 'waiting') - 0.1, 'prop:disp', 'CU', 0, -3, 50, {push: 1.1})]},
  {name: 'cta', why: 'end card: the board says JOIN under the URL', keys: [
    K(R.cta, 'prop:board', 'MCU', 0, -2, 50, {push: 1.05})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
