/**
 * Generates every zombie and Halloween prop SVG in public/assets. Run with: npm run assets
 * The art is authored as code (this file) so it is original, tiny, recolorable and reproducible.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOSS_VARIANT, PROPS, SPRITE, ZOMBIE_VARIANTS, zombieFile } from '../src/game/assets.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
const INK = '#150d22';
const IVORY = '#f3ead2';
const MOUTH = '#2a0f3a';

const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => clamp(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}
const svg = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>\n`;
const radial = (id, c1, c2, cx = 0.4, cy = 0.35) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.75"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;

// ---------------------------------------------------------------------------------------------
// Regular zombies (104 x 140)
// ---------------------------------------------------------------------------------------------
const STYLE = {
  walker: { skin: '#7bc67e', shirt: '#5c6bc0' },
  cone: { skin: '#9ccc65', shirt: '#3949ab' },
  mummy: { skin: '#8fb8a0', shirt: '#6d5d7a' },
  witch: { skin: '#5fc9a6', shirt: '#6a1b9a' },
  pumpkin: { skin: '#8bc34a', shirt: '#37474f' },
};

function arm(x0, y0, x1, y1, skin, shirt, wrapped) {
  const cx = (x0 + x1) / 2 + (x1 < x0 ? -4 : 4);
  const cy = (y0 + y1) / 2 + 6;
  const d = `M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`;
  const sx = x0 + (x1 - x0) * 0.32;
  const sy = y0 + (y1 - y0) * 0.36;
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>`
    + `<path d="${d}" fill="none" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>`
    + (wrapped ? `<path d="${d}" fill="none" stroke="${IVORY}" stroke-width="10" stroke-dasharray="4 3" stroke-linecap="butt"/>` : '')
    + `<path d="M${x0} ${y0} L${sx} ${sy}" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>`
    + `<path d="M${x0} ${y0} L${sx} ${sy}" stroke="${shirt}" stroke-width="11" stroke-linecap="round"/>`
    + `<circle cx="${x1}" cy="${y1}" r="7" fill="${skin}" stroke="${INK}" stroke-width="2.5"/>`
    + `<path d="M${x1 - 4} ${y1 + 5} l-1 5 M${x1} ${y1 + 6} l0 6 M${x1 + 4} ${y1 + 5} l1 5" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
}

function leg(x, bottom) {
  return `<rect x="${x}" y="108" width="13" height="${bottom - 108}" rx="3" fill="#3b3355" stroke="${INK}" stroke-width="2.5"/>`
    + `<path d="M${x} ${bottom - 6} l4 4 l4 -4 l5 4" fill="none" stroke="${INK}" stroke-width="1.8"/>`
    + `<ellipse cx="${x + 6.5}" cy="${bottom}" rx="9" ry="4.5" fill="#241a33" stroke="${INK}" stroke-width="2.5"/>`;
}

function face(danger, eye) {
  const r1 = danger ? 11.5 : 10;
  const r2 = danger ? 8.5 : 7;
  const brow = danger
    ? `<path d="M26 28 L49 39 M78 27 L58 37" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`
    : `<path d="M28 33 L48 38 M76 32 L60 36" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  const mouth = danger
    ? `<ellipse cx="52" cy="66" rx="12.5" ry="9.5" fill="${MOUTH}" stroke="${INK}" stroke-width="3"/>`
      + `<path d="M42 60 l3 6 l3 -6 M51 59 l3 7 l3 -7 M58 60 l3 6 l3 -6" fill="${IVORY}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`
      + `<path d="M44 72 l3 -5 l3 5 M54 73 l3 -5 l3 5" fill="${IVORY}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`
    : `<path d="M30 60 Q52 82 76 59 Q52 66 30 60 Z" fill="${MOUTH}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
      + `<path d="M35 63 l4 6 l4 -5 M45 65 l4 7 l4 -6 M56 65 l4 6 l3 -6 M66 62 l4 5 l3 -6" fill="${IVORY}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`;
  return `<ellipse cx="39" cy="46" rx="12" ry="9" fill="#2a0f3a" opacity=".3"/><ellipse cx="66" cy="44" rx="9" ry="7" fill="#2a0f3a" opacity=".3"/>`
    + `<circle cx="39" cy="45" r="${r1}" fill="#f4f4e8" stroke="${INK}" stroke-width="2.6"/>`
    + `<circle cx="39" cy="45" r="${r1 - 3.5}" fill="${eye}"/><ellipse cx="39" cy="45" rx="1.9" ry="${r1 - 5}" fill="${INK}"/>`
    + `<circle cx="66" cy="43" r="${r2}" fill="#f4f4e8" stroke="${INK}" stroke-width="2.6"/>`
    + `<circle cx="66" cy="43" r="${r2 - 2.6}" fill="${eye}"/><ellipse cx="66" cy="43" rx="1.5" ry="${r2 - 4}" fill="${INK}"/>`
    + brow
    + `<path d="M49 53 l-2 6 M55 53 l2 6" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
    + mouth
    + `<path d="M34 27 L57 22 M39 23 l1 8 M46 22 l1 8 M53 21 l1 8" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
    + `<path d="M72 52 l7 7 M71 56 l4 -3 M74 59 l4 -3" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`;
}

const HEAD = 'M24 46 Q22 18 52 16 Q82 18 80 46 Q82 68 66 74 Q52 78 38 74 Q22 68 24 46 Z';

function accessory(variant) {
  switch (variant) {
    case 'cone':
      return `<g transform="rotate(-8 52 22)"><rect x="33" y="21" width="40" height="6" rx="2" fill="#e65100" stroke="${INK}" stroke-width="2.5"/>`
        + `<polygon points="38,22 68,22 58,2 48,2" fill="#ff7a1a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
        + `<polygon points="45,8 61,8 63.5,14 42.5,14" fill="#fff" stroke="${INK}" stroke-width="1.5"/></g>`;
    case 'witch':
      return `<path d="M36 22 Q44 8 55 3 Q60 0 66 5 Q57 11 68 22 Z" fill="#211433" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
        + `<rect x="38" y="15" width="30" height="5" fill="#8e44ff"/><rect x="50" y="13.5" width="7" height="8" rx="1" fill="#ffd166" stroke="${INK}" stroke-width="1.5"/>`
        + `<ellipse cx="52" cy="22" rx="32" ry="7" fill="#211433" stroke="${INK}" stroke-width="3"/>`;
    case 'walker':
      return `<path d="M32 22 L35 6 L43 19 L50 3 L57 19 L65 7 L70 22" fill="#2b2437" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    default:
      return '';
  }
}

function pumpkinHead(danger) {
  const glow = danger ? '#ff6a3c' : '#ffe066';
  return `<g><path d="M52 12 Q49 4 55 2 Q57 8 58 13 Z" fill="#3c7a2a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<ellipse cx="52" cy="47" rx="34" ry="30" fill="url(#pk)" stroke="${INK}" stroke-width="3.5"/>`
    + `<path d="M52 17 Q36 47 52 77 M52 17 Q66 47 52 77 M52 17 Q26 47 40 73 M52 17 Q78 47 64 73" fill="none" stroke="#b8480a" stroke-width="2.4" opacity=".7"/>`
    + `<polygon points="30,48 38,32 46,48" fill="${glow}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<polygon points="58,48 66,31 74,48" fill="${glow}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<polygon points="49,52 52,58 55,52" fill="${glow}" stroke="${INK}" stroke-width="2"/>`
    + (danger
      ? `<path d="M32 60 L40 56 L44 66 L49 56 L52 68 L57 56 L62 66 L66 56 L74 60 L70 72 L36 72 Z" fill="${glow}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
      : `<path d="M31 61 L38 56 L43 64 L48 57 L53 65 L58 57 L63 64 L67 56 L74 61 Q52 80 31 61 Z" fill="${glow}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`)
    + '</g>';
}

function mummyWraps() {
  return `<clipPath id="hc"><path d="${HEAD}"/></clipPath><g clip-path="url(#hc)" stroke="${INK}" stroke-width="1.6">`
    + `<rect x="10" y="17" width="90" height="9" fill="${IVORY}" transform="rotate(-9 52 22)"/>`
    + `<rect x="10" y="28" width="90" height="7" fill="${IVORY}" transform="rotate(7 52 30)"/>`
    + `<rect x="10" y="57" width="90" height="8" fill="${IVORY}" transform="rotate(-6 52 61)"/>`
    + `<rect x="10" y="66" width="90" height="8" fill="${IVORY}" transform="rotate(8 52 70)"/></g>`
    + `<path d="M78 30 q14 4 12 16 q-2 8 4 12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`
    + `<path d="M78 30 q14 4 12 16 q-2 8 4 12" fill="none" stroke="${IVORY}" stroke-width="4.5" stroke-linecap="round"/>`;
}

function zombie(variant, danger, frame) {
  const { skin, shirt } = STYLE[variant];
  const dark = shade(skin, -0.32);
  const light = shade(skin, 0.28);
  const eye = danger ? '#ff5a3c' : '#eaff6b';
  const f = frame === 1;
  const handsA = f ? { l: [7, 104], r: [97, 64] } : { l: [8, 62], r: [96, 102] };
  const wrapped = variant === 'mummy';
  const head = variant === 'pumpkin'
    ? pumpkinHead(danger)
    : `<path d="${HEAD}" fill="url(#sk)" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
      + (wrapped ? mummyWraps() : '') + face(danger, eye) + accessory(variant);
  const defs = radial('sk', light, skin) + radial('pk', '#ffb347', '#e8590c');
  const body = `<ellipse cx="52" cy="136" rx="30" ry="3" fill="#000" opacity="0"/>`
    + leg(34, f ? 128 : 134) + leg(57, f ? 134 : 128)
    + arm(30, 80, ...(f ? handsA.l : handsA.l), skin, shirt, wrapped)
    + `<path d="M28 78 Q28 74 34 74 L70 74 Q76 74 76 78 L79 112 L70 108 L64 114 L56 108 L48 114 L40 108 L34 114 L25 112 Z" fill="${shirt}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    + `<ellipse cx="62" cy="92" rx="7" ry="6" fill="${dark}" stroke="${INK}" stroke-width="1.6"/>`
    + `<path d="M58 90 h8 M58 93 h8" stroke="${INK}" stroke-width="1.4"/>`
    + `<rect x="33" y="84" width="13" height="11" fill="${shade(shirt, 0.25)}" stroke="${INK}" stroke-width="1.4" stroke-dasharray="2 2"/>`
    + arm(74, 80, ...handsA.r, skin, shirt, wrapped)
    + `<g transform="rotate(${f ? 3 : -3} 52 76)">${head}</g>`;
  return svg(104, 140, defs, body);
}

// ---------------------------------------------------------------------------------------------
// Boss: the Grave Brute (140 x 170), a hulking horned ghoul with neck bolts
// ---------------------------------------------------------------------------------------------
function brute(danger, frame) {
  const skin = '#8f80b8';
  const eye = danger ? '#ff5a3c' : '#ffd23f';
  const f = frame === 1;
  const fists = f ? { l: [14, 152], r: [126, 140] } : { l: [14, 140], r: [126, 152] };
  const bottomL = f ? 156 : 162;
  const bottomR = f ? 162 : 156;
  const defs = radial('sk', shade(skin, 0.3), skin) + radial('vt', '#3a2d55', '#221a35');
  const legs = [[44, bottomL], [76, bottomR]].map(([x, b]) =>
    `<rect x="${x}" y="130" width="22" height="${b - 130}" rx="5" fill="#2b2140" stroke="${INK}" stroke-width="3"/>`
    + `<ellipse cx="${x + 11}" cy="${b}" rx="15" ry="6.5" fill="#1a1226" stroke="${INK}" stroke-width="3"/>`).join('');
  const fistShape = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="${skin}" stroke="${INK}" stroke-width="3.5"/>`
    + `<path d="M${x - 6} ${y - 7} v7 M${x} ${y - 9} v9 M${x + 6} ${y - 7} v7" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>`;
  const armPath = (x0, y0, [x1, y1]) => {
    const d = `M${x0} ${y0} Q${(x0 + x1) / 2 + (x1 < x0 ? -10 : 10)} ${(y0 + y1) / 2} ${x1} ${y1}`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="26" stroke-linecap="round"/>`
      + `<path d="${d}" fill="none" stroke="${skin}" stroke-width="20" stroke-linecap="round"/>` + fistShape(x1, y1);
  };
  const cape = `<path d="M22 84 L118 84 L130 156 L114 148 L100 162 L86 150 L70 165 L54 150 L40 162 L26 148 L10 156 Z" fill="#6b1030" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  const torso = `<path d="M20 92 Q20 78 34 76 L106 76 Q120 78 120 92 L114 136 L26 136 Z" fill="url(#vt)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    + `<path d="M70 78 L70 134" stroke="${INK}" stroke-width="3"/>`
    + `<circle cx="58" cy="96" r="4" fill="#ff9e2c" stroke="${INK}" stroke-width="1.5"/><circle cx="58" cy="112" r="4" fill="#ff9e2c" stroke="${INK}" stroke-width="1.5"/>`
    + `<circle cx="82" cy="96" r="4" fill="#ff9e2c" stroke="${INK}" stroke-width="1.5"/><circle cx="82" cy="112" r="4" fill="#ff9e2c" stroke="${INK}" stroke-width="1.5"/>`
    + `<rect x="26" y="126" width="88" height="11" fill="#2a1d16" stroke="${INK}" stroke-width="2.5"/><rect x="62" y="124" width="16" height="15" rx="2" fill="#ffd166" stroke="${INK}" stroke-width="2.5"/>`;
  const spikes = `<polygon points="8,92 18,62 32,86" fill="${IVORY}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    + `<polygon points="132,92 122,62 108,86" fill="${IVORY}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
    + `<polygon points="22,86 30,68 38,84" fill="${IVORY}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<polygon points="118,86 110,68 102,84" fill="${IVORY}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const HEADP = 'M36 50 Q34 22 70 20 Q106 22 104 50 Q106 78 86 84 Q70 88 54 84 Q34 78 36 50 Z';
  const horns = `<path d="M44 32 Q26 18 30 0 Q46 6 54 24 Z" fill="${IVORY}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
    + `<path d="M96 32 Q114 18 110 0 Q94 6 86 24 Z" fill="${IVORY}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  const bolts = `<rect x="27" y="52" width="12" height="9" rx="2" fill="#9aa3b5" stroke="${INK}" stroke-width="2.5"/><rect x="101" y="52" width="12" height="9" rx="2" fill="#9aa3b5" stroke="${INK}" stroke-width="2.5"/>`;
  const eyes = [[54, -1], [86, 1]].map(([x, s]) =>
    `<ellipse cx="${x}" cy="50" rx="${danger ? 13 : 11.5}" ry="${danger ? 10 : 8.5}" fill="${eye}" stroke="${INK}" stroke-width="3"/>`
    + `<ellipse cx="${x}" cy="50" rx="2.4" ry="7" fill="${INK}"/>`
    + `<path d="M${x - 15 * s * -1} ${danger ? 32 : 36} L${x + 12 * s * -1} ${danger ? 45 : 44}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`).join('');
  const mouth = danger
    ? `<ellipse cx="70" cy="72" rx="21" ry="13" fill="${MOUTH}" stroke="${INK}" stroke-width="3.5"/>`
      + `<path d="M55 63 l4 8 l4 -8 M66 62 l4 9 l4 -9 M77 63 l4 8 l4 -8" fill="${IVORY}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`
      + `<path d="M56 80 l4 -9 l4 9 M76 80 l4 -9 l4 9" fill="${IVORY}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`
    : `<path d="M46 66 Q70 94 96 66 Q70 76 46 66 Z" fill="${MOUTH}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
      + `<path d="M52 69 l4 6 l4 -5 M64 72 l4 7 l4 -6 M78 71 l4 6 l4 -6" fill="${IVORY}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`
      + `<path d="M54 76 l4 -9 l4 9 M80 76 l4 -9 l4 9" fill="${IVORY}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
  const head = `<g transform="rotate(${f ? 2 : -2} 70 84)">${horns}${bolts}`
    + `<path d="${HEADP}" fill="url(#sk)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    + `<path d="M50 30 L84 26 M58 26 l1 9 M68 25 l1 9 M78 24 l1 9" stroke="${INK}" stroke-width="2.8" stroke-linecap="round" fill="none"/>`
    + `<ellipse cx="54" cy="52" rx="15" ry="11" fill="#2a0f3a" opacity=".22"/><ellipse cx="86" cy="52" rx="15" ry="11" fill="#2a0f3a" opacity=".22"/>`
    + `${eyes}<path d="M66 58 l-2 7 M74 58 l2 7" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>${mouth}</g>`;
  const body = cape + legs + armPath(26, 92, fists.l) + torso + spikes + armPath(114, 92, fists.r) + head;
  return svg(140, 170, defs, body);
}

// ---------------------------------------------------------------------------------------------
// Halloween props
// ---------------------------------------------------------------------------------------------
const moon = svg(130, 130, radial('m', '#ffe2a8', '#ff9a3c', 0.4, 0.35)
  + '<radialGradient id="g"><stop offset=".6" stop-color="#ff9a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>',
`<circle cx="65" cy="65" r="64" fill="url(#g)"/><circle cx="65" cy="65" r="46" fill="url(#m)"/>`
  + `<circle cx="50" cy="52" r="8" fill="#e8843a" opacity=".55"/><circle cx="78" cy="70" r="11" fill="#e8843a" opacity=".5"/><circle cx="60" cy="82" r="5" fill="#e8843a" opacity=".55"/>`);

const tree = svg(200, 260, '',
`<g fill="none" stroke="#1a0f2a" stroke-linecap="round" stroke-linejoin="round">`
  + `<path d="M96 260 Q92 200 100 150 Q104 110 98 70" stroke-width="22"/>`
  + `<path d="M100 150 Q60 130 30 90 M62 124 Q40 118 20 122 M99 110 Q140 90 170 40 M132 84 Q160 84 186 96 M98 72 Q92 40 70 18 M96 56 Q112 30 128 14 M40 100 Q30 76 38 54" stroke-width="10"/>`
  + `<path d="M30 90 l-14 -20 M170 40 l6 -20 M70 18 l-12 -10 M128 14 l8 -10 M186 96 l10 -8" stroke-width="5"/></g>`);

const tree2 = svg(200, 260, '',
`<g fill="none" stroke="#171024" stroke-linecap="round" stroke-linejoin="round">`
  + `<path d="M108 260 Q116 212 103 166 Q92 126 108 78" stroke-width="23"/>`
  + `<path d="M104 168 Q66 150 34 112 M70 145 Q46 145 20 158 M104 132 Q138 112 168 70 M137 110 Q166 116 190 132 M107 82 Q86 56 74 24 M105 92 Q132 61 146 24 M39 116 Q30 91 18 80" stroke-width="10"/>`
  + `<path d="M34 112 l-18 -14 M168 70 l14 -22 M74 24 l-5 -18 M146 24 l10 -18 M190 132 l8 -5" stroke-width="5"/></g>`);

const tomb = (cross) => svg(70, 90, '',
  cross
    ? `<path d="M26 90 L26 52 L6 52 L6 36 L26 36 L26 14 Q26 6 35 6 Q44 6 44 14 L44 36 L64 36 L64 52 L44 52 L44 90 Z" fill="#5a5476" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
      + `<path d="M31 20 v50" stroke="#7d76a0" stroke-width="2.5"/><path d="M14 44 l8 -2" stroke="#3d3757" stroke-width="2"/>`
    : `<path d="M8 90 L8 34 Q8 6 35 6 Q62 6 62 34 L62 90 Z" fill="#5a5476" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
      + `<path d="M22 40 h26 M22 50 h26 M22 60 h18" stroke="#3d3757" stroke-width="3" stroke-linecap="round"/><path d="M16 20 Q24 12 32 16" stroke="#7d76a0" stroke-width="2.5" fill="none"/>`
      + `<path d="M46 66 l6 10 l-6 6" stroke="#3d3757" stroke-width="2" fill="none"/>`);

const tomb3 = svg(70, 90, '',
  `<path d="M12 90 L15 30 Q18 9 35 7 Q52 9 57 30 L61 90 Z" fill="#554f70" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
  + `<path d="M23 34 Q35 22 47 34 M25 47 h20 M29 58 h13" stroke="#80799d" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
  + `<path d="M14 66 l9 -8 l5 11 l8 -7" stroke="#352f4d" stroke-width="2.4" fill="none"/>`);

const tomb4 = svg(70, 90, '',
  `<path d="M21 90 L24 29 L35 7 L46 29 L50 90 Z" fill="#62597c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
  + `<circle cx="35" cy="35" r="7" fill="#302943" stroke="#857ca1" stroke-width="2"/>`
  + `<path d="M29 52 h12 M27 62 h16 M31 72 h8" stroke="#3b3452" stroke-width="2.5" stroke-linecap="round"/>`);

const pumpkin = svg(72, 64, radial('pk', '#ffb347', '#e8590c') + '<radialGradient id="gl"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#ff9e2c"/></radialGradient>',
`<path d="M36 10 Q33 2 40 0 Q41 6 42 11 Z" fill="#3c7a2a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`
  + `<ellipse cx="36" cy="36" rx="32" ry="26" fill="url(#pk)" stroke="${INK}" stroke-width="3.5"/>`
  + `<path d="M36 10 Q20 36 36 62 M36 10 Q52 36 36 62" fill="none" stroke="#b8480a" stroke-width="2.4" opacity=".7"/>`
  + `<polygon points="16,38 23,24 30,38" fill="url(#gl)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
  + `<polygon points="42,38 49,24 56,38" fill="url(#gl)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
  + `<path d="M15 45 L22 41 L27 48 L32 42 L36 49 L40 42 L45 48 L50 41 L57 45 Q36 64 15 45 Z" fill="url(#gl)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`);

const bat = svg(64, 32, '',
`<path d="M32 10 Q26 2 16 4 Q8 6 2 14 Q8 12 12 16 Q14 22 20 20 Q24 24 28 22 Q30 26 32 30 Q34 26 36 22 Q40 24 44 20 Q50 22 52 16 Q56 12 62 14 Q56 6 48 4 Q38 2 32 10 Z" fill="#150d22" stroke="#3a2258" stroke-width="1.5" stroke-linejoin="round"/>`
  + `<circle cx="28" cy="12" r="1.6" fill="#ff9e2c"/><circle cx="36" cy="12" r="1.6" fill="#ff9e2c"/>`
  + `<path d="M28 6 l-2 -5 l5 3 M36 6 l2 -5 l-5 3" fill="#150d22"/>`);

const hillFar = svg(640, 140, '',
  `<path d="M0 140 V92 Q64 45 126 88 Q208 18 292 84 Q369 42 438 90 Q526 26 640 78 V140 Z" fill="#171329"/>`
  + `<path d="M0 140 V112 Q88 76 176 111 Q280 62 376 110 Q494 68 640 104 V140 Z" fill="#211832" opacity=".82"/>`);

const village = svg(520, 180, '',
  `<g fill="#171020" stroke="#100b18" stroke-width="3" stroke-linejoin="round">`
  + `<path d="M8 180 V110 L58 74 L105 110 V180 Z M118 180 V126 L155 92 L198 126 V180 Z M320 180 V118 L367 80 L414 118 V180 Z M426 180 V132 L464 104 L510 132 V180 Z"/>`
  + `<path d="M214 180 V70 H292 V180 Z M203 72 L253 28 L304 72 Z M244 33 V8 H265 V40 Z"/>`
  + `<path d="M35 93 l21 -43 l19 43 M349 98 l16 -38 l18 38" fill="#130d1d"/>`
  + `</g>`
  + `<g fill="#d8792d" opacity=".38"><rect x="39" y="128" width="14" height="20" rx="3"/><rect x="72" y="128" width="14" height="20" rx="3"/><rect x="238" y="96" width="15" height="23" rx="7"/><rect x="345" y="134" width="14" height="20" rx="3"/><rect x="456" y="143" width="13" height="18" rx="3"/></g>`);

const cloud = svg(320, 90, '',
  `<path d="M12 60 Q44 34 78 50 Q105 10 151 41 Q188 2 226 43 Q274 28 308 60 Q278 76 232 68 Q188 82 147 68 Q96 82 54 68 Q27 74 12 60 Z" fill="#b8a4dc" opacity=".32"/>`);

const turret = svg(120, 92, '',
  `<path d="M42 60 L48 20 Q49 10 60 10 Q71 10 72 20 L78 60 Z" fill="#50476c" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
  + `<path d="M51 45 h18" stroke="#82799f" stroke-width="4" stroke-linecap="round"/>`
  + `<path d="M28 85 Q28 57 60 55 Q92 57 92 85 Z" fill="#302943" stroke="${INK}" stroke-width="4"/>`
  + `<path d="M18 88 H102 L94 70 H26 Z" fill="#5c5275" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
  + `<circle cx="60" cy="69" r="11" fill="#ff9e2c" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="69" r="4" fill="#fff0a8"/>`);

const gravePlot = svg(70, 104, '',
  `<ellipse cx="35" cy="57" rx="30" ry="43" fill="#130e1c" opacity=".48"/>`
  + `<rect x="11" y="18" width="48" height="76" rx="20" fill="#30253a" stroke="#171020" stroke-width="3"/>`
  + `<rect x="18" y="24" width="34" height="48" rx="12" fill="#615975" stroke="#211a31" stroke-width="3"/>`
  + `<path d="M35 32 v27 M25 42 h20" stroke="#332c43" stroke-width="4" stroke-linecap="round"/>`
  + `<path d="M12 78 q10 -8 20 0 M38 86 q10 -8 20 0" fill="none" stroke="#4d6b46" stroke-width="4" stroke-linecap="round"/>`);

const treeCanopy = svg(150, 150, radial('tc', '#3c3156', '#171225', 0.42, 0.36),
  `<ellipse cx="76" cy="80" rx="57" ry="54" fill="#0d0a15" opacity=".45"/>`
  + `<circle cx="75" cy="75" r="18" fill="#21172c" stroke="#100b17" stroke-width="5"/>`
  + `<circle cx="48" cy="48" r="34" fill="url(#tc)" stroke="#171020" stroke-width="4"/>`
  + `<circle cx="96" cy="45" r="38" fill="url(#tc)" stroke="#171020" stroke-width="4"/>`
  + `<circle cx="112" cy="87" r="34" fill="url(#tc)" stroke="#171020" stroke-width="4"/>`
  + `<circle cx="67" cy="103" r="39" fill="url(#tc)" stroke="#171020" stroke-width="4"/>`
  + `<circle cx="35" cy="87" r="29" fill="url(#tc)" stroke="#171020" stroke-width="4"/>`
  + `<circle cx="70" cy="66" r="20" fill="#554069" opacity=".6"/>`);

const turretTop = svg(104, 104, radial('tt', '#615879', '#302943', 0.42, 0.36),
  `<circle cx="52" cy="58" r="40" fill="#181321" stroke="${INK}" stroke-width="5"/>`
  + `<circle cx="52" cy="58" r="31" fill="url(#tt)" stroke="#211a31" stroke-width="4"/>`
  + `<path d="M43 54 L45 7 Q46 2 52 2 Q58 2 59 7 L61 54 Z" fill="#736987" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
  + `<path d="M47 17 h10" stroke="#aaa0bd" stroke-width="3" stroke-linecap="round"/>`
  + `<circle cx="52" cy="59" r="13" fill="#ff9e2c" stroke="${INK}" stroke-width="4"/><circle cx="52" cy="59" r="5" fill="#fff0a8"/>`
  + `<path d="M24 82 Q52 98 80 82" fill="none" stroke="#817791" stroke-width="5" stroke-linecap="round"/>`);

const icon = () => {
  const inner = zombie('walker', false, 0).replace(/<svg[^>]*>/, '').replace('</svg>\n', '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="bg" cx=".5" cy=".3" r=".9"><stop offset="0" stop-color="#5a1f7a"/><stop offset="1" stop-color="#120a24"/></radialGradient></defs>`
    + `<rect width="512" height="512" rx="110" fill="url(#bg)"/><circle cx="380" cy="130" r="54" fill="#ff9a3c"/>`
    + `<svg x="92" y="70" width="330" height="440" viewBox="0 0 104 140">${inner}</svg></svg>\n`;
};

// ---------------------------------------------------------------------------------------------
function write(rel, content) {
  const path = join(OUT, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

let count = 0;
for (const variant of ZOMBIE_VARIANTS) {
  for (const danger of [false, true]) {
    for (const frame of [0, 1]) { write(zombieFile(variant, danger, frame), zombie(variant, danger, frame)); count++; }
  }
}
for (const danger of [false, true]) {
  for (const frame of [0, 1]) { write(zombieFile(BOSS_VARIANT, danger, frame), brute(danger, frame)); count++; }
}
const propSvg = {
  moon, tree, tree2, tomb1: tomb(false), tomb2: tomb(true), tomb3, tomb4,
  pumpkin, bat, 'hill-far': hillFar, village, cloud, turret,
  'grave-plot': gravePlot, 'tree-canopy': treeCanopy, 'turret-top': turretTop,
};
for (const p of PROPS) { write(p.file, propSvg[p.key]); count++; }
writeFileSync(join(OUT, '..', 'icon.svg'), icon());
console.log(`Generated ${count} SVGs in public/assets (+ public/icon.svg). Sprite sizes: ${JSON.stringify(SPRITE)}`);
