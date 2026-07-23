// Input keyboard dengan edge-detection (tanpa auto-repeat)
const held = {};
const pressed = {};

const KEYMAP = {
  left:  ['a', 'arrowleft'],
  right: ['d', 'arrowright'],
  jump:  [' ', 'w', 'arrowup'],
  attack:['j', 'z'],
  parry: ['k', 'x'],
  dash:  ['l', 'shift', 'c'],
  talis: ['i', 'v'],
  heal:  ['h'],
  start: ['enter', 'r'],
  pause: ['p', 'escape'],
  mute:  ['m'],
};
const GAME_KEYS = new Set(Object.values(KEYMAP).flat());

const firstInputHooks = [];
export function onFirstInput(fn) { firstInputHooks.push(fn); }
let firstDone = false;
function fireFirst() {
  if (firstDone) return;
  firstDone = true;
  for (const fn of firstInputHooks) fn();
}

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (GAME_KEYS.has(k)) e.preventDefault();
  if (!held[k]) pressed[k] = true;
  held[k] = true;
  fireFirst();
});
window.addEventListener('keyup', e => { held[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in held) held[k] = false; });
window.addEventListener('pointerdown', () => {
  fireFirst();
  pressed['__click'] = true;
});

export const isHeld = act => KEYMAP[act].some(k => held[k]);
export const wasPressed = act => KEYMAP[act].some(k => pressed[k]);
export const wasClicked = () => !!pressed['__click'];
export function clearPressed() { for (const k in pressed) pressed[k] = false; }
