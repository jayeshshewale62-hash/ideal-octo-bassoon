// FIRST 10 s (v1) - placeholder word timings at ~3.5 words/s. Replace with the generated file once the voice is recorded:
//   python3 src/engine/tools/timeline.py script.txt words.json ../../../public/05_dlid/voice.wav timeline.ts
export const FPS = 30;
export const WORDS: [string, number, number][] = [
  // save
  ['Saving', 0.15, 0.5], ['this', 0.5, 0.68], ['clock', 0.68, 1.0], ['costs', 1.0, 1.3], ['two', 1.3, 1.5], ['dollars.', 1.5, 1.95],
  // kill
  ['Killing', 2.15, 2.55], ['it', 2.55, 2.68], ['costs', 2.68, 2.98], ['one.', 2.98, 3.4],
  // world
  ["It's", 3.6, 3.78], ['one', 3.78, 3.98], ['sixty-minute', 3.98, 4.6], ['countdown,', 4.6, 5.15], ['shared', 5.25, 5.55], ['by', 5.55, 5.68],
  ['the', 5.68, 5.78], ['whole', 5.78, 6.05], ['internet.', 6.05, 6.6],
  // rules
  ['Two', 6.8, 7.0], ['dollars', 7.0, 7.35], ['resets', 7.35, 7.75], ['it', 7.75, 7.85], ['to', 7.85, 7.97], ['sixty.', 7.97, 8.45],
  ['One', 8.6, 8.8], ['dollar', 8.8, 9.1], ['shaves', 9.1, 9.42], ['off', 9.42, 9.58], ['five', 9.58, 9.82], ['minutes.', 9.82, 10.35],
];
export const CAPS: [number, number][] = [[0, 2], [3, 5], [6, 7], [8, 9], [10, 12], [13, 13], [14, 16], [17, 18], [19, 20], [21, 24], [25, 26], [27, 28], [29, 30]];
export const SHOT_REAL: Record<string, number> = {save: 0, kill: 2.05, world: 3.5, rules: 6.7};
export const END_REAL = 10.6;
export const VOICE_END = 10.6;
export const OLD_TOTAL = Math.ceil(END_REAL * 30);
export const SHOT_START: Record<string, number> = Object.fromEntries(Object.entries(SHOT_REAL).map(([k, v]) => [k, Math.round(v * 30)]));
export const WORDS_REAL = WORDS;
export const WARP: [number, number][] = [[0, 0], [END_REAL, END_REAL]];
export const warp = (t: number) => t;
