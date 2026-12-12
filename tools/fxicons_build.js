// Builds app/src/main/assets/os/js/core/app-icons.js — WindowsFX icon set in the Fluent UI (Windows 11 colour) style,
// made matte (flattened gradients, softer saturation, toned-down highlights), with a light and a dark variant per icon.
// Sources: Fluent UI System Icons 1.1.348 (Microsoft, MIT): *_color.svg and *_24_filled.svg; plus a few shapes drawn here
// (folders, drives, recycle bin, app tiles) in the same style.
// usage: node fxicons_build.js <fluent icons dir> <out file>
const fs = require('fs');
const path = require('path');
const [DIR, OUT] = process.argv.slice(2);

// ---------- colour helpers ----------
const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
const rgb2hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
function rgb2hsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  return [h, s, l];
}
function hsl2rgb([h, s, l]) {
  if (!s) return [l, l, l];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Matte + theme colour transform
function tone(hex, v) {
  let [h, s, l] = rgb2hsl(hex2rgb(hex));
  s *= .8;                                         // matte: less saturated
  if (v === 'l') { l = .07 + l * .9; }             // light theme: a bit softer and lighter
  else {                                           // dark theme: deeper colours, paper turns soft grey
    if (l > .88 && s < .5) l = .78 + (l - .88) * .6;
    else l = l * .86;
    s = Math.min(1, s * 1.05);
  }
  return rgb2hex(hsl2rgb([h, s, l]));
}

// ---------- SVG processing ----------
let uid = 0;
const NAMED = { white: '#ffffff', black: '#000000' };
function processSVG(svg, v) {
  let inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  // unique ids per variant
  const ids = [...inner.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  for (const id of ids) {
    const nid = `fi${(uid++).toString(36)}`;
    inner = inner.split(`id="${id}"`).join(`id="${nid}"`).split(`url(#${id})`).join(`url(#${nid})`).split(`href="#${id}"`).join(`href="#${nid}"`);
  }
  // matte: pull each gradient's stops 40% towards their mean colour
  inner = inner.replace(/<(linearGradient|radialGradient)[\s\S]*?<\/\1>/g, g => {
    const cols = [...g.matchAll(/stop-color="(#[0-9a-fA-F]{3,6})"/g)].map(m => hex2rgb(m[1]));
    if (cols.length < 2) return g;
    const mean = cols.reduce((a, c) => a.map((x, i) => x + c[i] / cols.length), [0, 0, 0]);
    return g.replace(/stop-color="(#[0-9a-fA-F]{3,6})"/g, (_, c) => `stop-color="${rgb2hex(mix(hex2rgb(c), mean, .4))}"`);
  });
  // highlights / glows softer
  inner = inner.replace(/(fill|stop)-opacity="([\d.]+)"/g, (m, k, o) => `${k}-opacity="${(+o * (k === 'fill' ? .7 : 1)).toFixed(2).replace(/^0/, '')}"`);
  inner = inner.replace(/(fill|stroke|stop-color)="(white|black)"/g, (m, k, c) => `${k}="${NAMED[c]}"`);
  inner = inner.replace(/(fill|stroke|stop-color)="(#[0-9a-fA-F]{3,6})"/g, (m, k, c) => `${k}="${tone(c, v)}"`);
  const defs = [...inner.matchAll(/<defs>([\s\S]*?)<\/defs>/g)].map(m => m[1]).join('');
  const body = inner.replace(/<defs>[\s\S]*?<\/defs>/g, '');
  return { defs, body };
}

const read = f => fs.readFileSync(path.join(DIR, f), 'utf8');
function fluentColor(name) {
  for (const sz of [48, 32, 28, 24, 20]) { const f = `${name}_${sz}_color.svg`; if (fs.existsSync(path.join(DIR, f))) return { svg: read(f), sz }; }
  throw new Error('no colour icon ' + name);
}
function glyph(name, sz = 24) {
  const s = read(`${name}_${sz}_filled.svg`);
  return [...s.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]).join(' ');
}

// An "item": raw SVG in some viewBox + where to place it inside the 48 box
const place = (x, y, s) => `translate(${x} ${y}) scale(${s})`;
function fluentItem(name, box = [0, 0, 48]) {
  const { svg, sz } = fluentColor(name);
  return { svg, tf: place(box[0], box[1], box[2] / sz) };
}

// ---------- shapes drawn here (same palette language as Fluent colour) ----------
const G = (id, a, b, x1 = 0, y1 = 0, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const svg48 = (defs, body) => `<svg viewBox="0 0 48 48">${body}<defs>${defs}</defs></svg>`;

// Windows 11 style folder: back flap + front sheet
const FOLDER = svg48(G('a', '#ffd257', '#f2a91e', 0, 0, 0, 1) + G('b', '#ffe48a', '#ffc53d', 0, 0, .2, 1),
  '<path fill="url(#a)" d="M4 12.5A4.5 4.5 0 0 1 8.5 8h9.6c1 0 2 .4 2.8 1.1L24.5 12.5H39.5A4.5 4.5 0 0 1 44 17v18.5a4.5 4.5 0 0 1-4.5 4.5h-31A4.5 4.5 0 0 1 4 35.5z"/>' +
  '<path fill="url(#b)" d="M4 19.5A3.5 3.5 0 0 1 7.5 16h33a3.5 3.5 0 0 1 3.5 3.5v16a4.5 4.5 0 0 1-4.5 4.5h-31A4.5 4.5 0 0 1 4 35.5z"/>');
const DRIVE = (led = '#5fd38d', stripe = '') => svg48(G('a', '#e6eaef', '#aeb6c0', 0, 0, 0, 1) + G('b', '#9aa3ad', '#6e7781', 0, 0, 0, 1),
  '<rect x="4" y="14" width="40" height="21" rx="4.5" fill="url(#a)"/><rect x="4" y="28" width="40" height="7" rx="3.5" fill="url(#b)"/>' +
  `<circle cx="37.5" cy="31.5" r="1.7" fill="${led}"/>${stripe}`);
const WINLOGO = '<g transform="translate(9 17.5) scale(.5)"><path fill="#3b8dde" d="M0 0h10v10H0zM11 0h10v10H11zM0 11h10v10H0zM11 11h10v10H11z"/></g>';
const TRASH = (full) => svg48(G('a', '#e8edf2', '#b4bec8', 0, 0, 1, 1) + G('b', '#c6ced6', '#8f99a4', 0, 0, 0, 1) + G('c', '#7fd0ff', '#3b8dde') + G('d', '#ffd36b', '#f4a52a'),
  (full ? '<path fill="url(#c)" d="M13 13l7-6.5 6 4.5 6-3 4 5z"/><path fill="url(#d)" d="M16 10.5l9-1.5-1 4.5h-9z"/>' : '') +
  '<path fill="url(#a)" d="M10.5 15h27l-2.4 25.4a3.5 3.5 0 0 1-3.5 3.1H16.4a3.5 3.5 0 0 1-3.5-3.1z"/>' +
  '<rect x="8" y="11.5" width="32" height="5.5" rx="2.75" fill="url(#b)"/>' +
  '<path d="M19 22v15M24 22v15M29 22v15" stroke="#8f99a4" stroke-width="2" stroke-linecap="round" opacity=".55"/>');
// rounded tile with a white Fluent filled glyph — for apps that have no Fluent colour icon
const TILE = (a, b, g, glyphColor = '#ffffff', gs = 1.15) => svg48(G('a', a, b, 0, 0, .4, 1),
  `<rect x="3" y="3" width="42" height="42" rx="9.5" fill="url(#a)"/><rect x="3" y="3" width="42" height="21" rx="9.5" fill="#ffffff" fill-opacity=".08"/>` +
  `<g transform="translate(${24 - 12 * gs} ${24 - 12 * gs}) scale(${gs})"><path fill="${glyphColor}" d="${glyph(g)}"/></g>`);
// page with a coloured label (file types)
const PAGE_DEFS = G('p', '#ffffff', '#e8edf3', 0, 0, 0, 1) + G('f', '#dfe5ec', '#c2cbd5');
const PAGE_BODY = '<path fill="url(#p)" d="M12 4h16l11 11v26a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><path fill="url(#f)" d="M28 4v8a3 3 0 0 0 3 3h8z"/><path fill="none" stroke="#9aa6b4" stroke-opacity=".35" d="M12 4.5h15.8L38.5 15.2V41a2.5 2.5 0 0 1-2.5 2.5H12A2.5 2.5 0 0 1 9.5 41V7A2.5 2.5 0 0 1 12 4.5z"/>';
const PAGE = svg48(PAGE_DEFS, PAGE_BODY);
const LABEL = (txt, a, b) => svg48(G('l', a, b, 0, 0, 1, 1),
  `<rect x="4" y="23" width="27" height="14" rx="3" fill="url(#l)"/><text x="17.5" y="33.2" text-anchor="middle" font-family="Segoe UI Variable Display, Segoe UI, Roboto, sans-serif" font-weight="700" font-size="9" fill="#ffffff">${txt}</text>`);
const LINES = svg48('', '<path d="M15 21h18M15 26h18M15 31h18M15 36h11" stroke="#8e9bab" stroke-width="2" stroke-linecap="round"/>');
const PHONE = svg48(G('a', '#5a6470', '#2c333b', 0, 0, 0, 1) + G('s', '#7cc6ff', '#3b74de'),
  '<rect x="13" y="4" width="22" height="40" rx="5" fill="url(#a)"/><rect x="15.5" y="8" width="17" height="30" rx="2" fill="url(#s)"/><circle cx="24" cy="41" r="1.3" fill="#ffffff" fill-opacity=".7"/>');
const SDCARD = svg48(G('a', '#5a6470', '#2c333b', 0, 0, 0, 1),
  '<path fill="url(#a)" d="M15 5h15l7 7v28a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/><path d="M18 8v7M22 8v7M26 8v7M30 9.5v5.5" stroke="#f4c04e" stroke-width="2"/><rect x="16" y="27" width="16" height="10" rx="2" fill="#ffffff" fill-opacity=".85"/>');
const DOTS = svg48(G('a', '#3a4a7a', '#1d2647', 0, 0, .4, 1) + G('r', '#ff8a7a', '#e2443a') + G('g', '#7be09a', '#22a35a') + G('b', '#7cc6ff', '#3b74de') + G('y', '#ffe07a', '#f4a52a'),
  '<rect x="3" y="3" width="42" height="42" rx="9.5" fill="url(#a)"/><path d="M4 17.3h40M4 30.6h40M17.3 4v40M30.6 4v40" stroke="#ffffff" stroke-opacity=".12"/>' +
  '<circle cx="10.7" cy="10.7" r="4.4" fill="url(#r)"/><circle cx="24" cy="24" r="4.4" fill="url(#g)"/><circle cx="37.3" cy="10.7" r="4.4" fill="url(#b)"/><circle cx="37.3" cy="37.3" r="4.4" fill="url(#y)"/><circle cx="10.7" cy="37.3" r="4.4" fill="url(#b)"/>');
const T2048 = svg48(G('a', '#ffb36b', '#ec6a2c', 0, 0, .4, 1),
  '<rect x="3" y="3" width="42" height="42" rx="9.5" fill="url(#a)"/><text x="24" y="29.5" text-anchor="middle" font-family="Segoe UI Variable Display, Segoe UI, Roboto, sans-serif" font-weight="700" font-size="12.5" fill="#ffffff">2048</text>');
const DOOM = svg48(G('a', '#6b2316', '#260a06', 0, 0, .3, 1) + G('t', '#ffd85a', '#e2401a', 0, 0, 0, 1),
  '<rect x="3" y="3" width="42" height="42" rx="9.5" fill="url(#a)"/><text x="24" y="30" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="12" fill="url(#t)">DOOM</text>');
const MONITOR = svg48(G('a', '#5a6470', '#2c333b', 0, 0, 0, 1) + G('s', '#86cfff', '#3b74de', 0, 0, 1, 1) + G('st', '#b4bec8', '#8f99a4', 0, 0, 0, 1),
  '<rect x="4" y="7" width="40" height="27" rx="4" fill="url(#a)"/><rect x="6.5" y="9.5" width="35" height="22" rx="2" fill="url(#s)"/><path fill="#ffffff" fill-opacity=".25" d="M6.5 26c9-7 20-10 35-8v11.5a2 2 0 0 1-2 2h-31a2 2 0 0 1-2-2z"/><path fill="url(#st)" d="M19 34h10l1.5 6h-13z"/><rect x="14" y="39.5" width="20" height="3.5" rx="1.75" fill="url(#st)"/>');

// ---------- composition table ----------
// each icon: list of [svgString, transform]
const F = (n, box) => { const it = fluentItem(n, box); return [it.svg, it.tf]; };
const S = (s, tf = '') => [s, tf];
const badge = n => F(n, [24, 24, 21]);           // small Fluent colour badge, bottom-right
const folderWith = n => [S(FOLDER), F(n, [21, 21, 20])];
const pageWith = (...items) => [S(PAGE), ...items];

const ICONS = {
  // приложения
  explorer: [S(FOLDER), S(svg48(G('a', '#5aa8ff', '#2f6bd8'), '<rect x="12" y="27" width="24" height="5" rx="2.5" fill="url(#a)"/>'))],
  browser: [F('globe', [1, 1, 46])],
  notepad: [F('notebook', [1, 1, 46])],
  calculator: [S(TILE('#5a6470', '#2c333b', 'calculator'))],
  paint: [F('paint_brush', [1, 1, 46])],
  terminal: [S(TILE('#46505c', '#1f252c', 'code_block'))],
  taskmgr: [F('data_area', [0, 0, 48])],
  photos: [F('image', [0, 0, 48])],
  music: [F('headphones', [0, 0, 48])],
  fxplayer: [F('video', [0, 0, 48])],
  clock: [F('clock', [0, 0, 48])],
  calendar: [F('calendar', [0, 0, 48])],
  weather: [S(svg48(G('a', '#ffe07a', '#f4a52a'), '<circle cx="18" cy="17" r="10.5" fill="url(#a)"/>')), F('cloud', [10, 12, 36])],
  camera: [F('camera', [0, 0, 48])],
  assistant: [F('bot_sparkle', [0, 0, 48])],
  reminders: [F('alert', [0, 0, 48])],
  things: [F('clipboard_task', [0, 0, 48])],
  timematrix: [F('board', [0, 0, 48])],
  lines: [S(DOTS)],
  minesweeper: [F('flag', [1, 1, 46])],
  game2048: [S(T2048)],
  doom: [S(TILE('#a8341e', '#4a0f08', 'games', '#ffd27a', 1.3))],
  photostore: [F('design_ideas', [0, 0, 48])],
  prism: [F('design_ideas', [0, 0, 48])],
  winarch: [S(TILE('#b98a4a', '#7a5428', 'archive'))],
  tor: [F('globe_shield', [0, 0, 48])],
  pdf: [...pageWith(S(LABEL('PDF', '#f07a6a', '#c8382c')))],
  lexicon: [S(TILE('#5aa0ff', '#2a5bd0', 'document_text'))],
  tabs: [S(TILE('#4fcf86', '#178a4a', 'table'))],
  settings: [F('settings', [0, 0, 48])],
  recycle: [S(TRASH(false))],
  'recycle-full': [S(TRASH(true))],
  thispc: [S(MONITOR)],
  home: [F('home', [0, 0, 48])],
  user: [F('person', [0, 0, 48])],
  // диски
  drive: [S(DRIVE())],
  'drive-local': [S(MONITOR)],
  'drive-win': [S(DRIVE('#5fd38d', WINLOGO))],
  'drive-home': [S(DRIVE()), F('home', [27, 4, 16])],
  'drive-net': [S(DRIVE('#7cc6ff')), F('globe', [27, 4, 16])],
  'drive-cloud': [F('cloud', [0, 0, 48])],
  'drive-cloud-y': [F('cloud', [0, 0, 48])],
  'drive-cloud-m': [F('cloud', [0, 0, 48])],
  'drive-cloud-g': [F('cloud', [0, 0, 48])],
  'drive-phone': [S(PHONE)],
  'drive-sd': [S(SDCARD)],
  // папки
  folder: [S(FOLDER)],
  'folder-docs': folderWith('document_text'),
  'folder-images': folderWith('image'),
  'folder-music': folderWith('headphones'),
  'folder-video': folderWith('video'),
  'folder-downloads': [S(FOLDER), S(svg48(G('a', '#5aa8ff', '#2f6bd8'), `<circle cx="31" cy="31" r="10" fill="url(#a)"/><g transform="translate(24.5 24.5) scale(.55)"><path fill="#ffffff" d="${glyph('arrow_download')}"/></g>`))],
  'folder-desktop': folderWith('laptop'),
  // файлы
  'file-generic': [S(PAGE)],
  'file-text': pageWith(S(LINES)),
  'file-pdf': pageWith(S(LABEL('PDF', '#f07a6a', '#c8382c'))),
  'file-doc': pageWith(S(LABEL('DOC', '#5aa0ff', '#2a5bd0'))),
  'file-sheet': pageWith(S(LABEL('XLS', '#4fcf86', '#178a4a'))),
  'file-psd': pageWith(S(LABEL('PSD', '#a98bff', '#6a45d8'))),
  'file-archive': pageWith(S(TILE('#b98a4a', '#7a5428', 'archive', '#ffffff', 1.15)), ),
  'file-apk': pageWith(S(svg48(G('a', '#7be09a', '#22a35a'), '<path fill="url(#a)" d="M14 34a10 10 0 0 1 20 0z"/><circle cx="20" cy="30.5" r="1.2" fill="#ffffff"/><circle cx="28" cy="30.5" r="1.2" fill="#ffffff"/><path d="M17 24l2 3M31 24l-2 3" stroke="#22a35a" stroke-width="1.6" stroke-linecap="round"/>'))),
  'file-image': pageWith(badge('image')),
  'file-audio': pageWith(badge('headphones')),
  'file-video': pageWith(badge('video')),
  'file-code': pageWith(badge('code_block')),
  'file-html': pageWith(badge('globe')),
};
// archive page: tile is full-size; shrink it into the badge spot
ICONS['file-archive'] = [S(PAGE), [TILE('#b98a4a', '#7a5428', 'archive'), place(20, 20, .52)]];
// cloud brand tints
const CLOUD_HUE = { 'drive-cloud-y': ['#ff8a7a', '#e2443a'], 'drive-cloud-g': ['#7be09a', '#22a35a'] };

// ---------- build ----------
const out = { defs: '', icons: {} };
for (const [name, items] of Object.entries(ICONS)) {
  const parts = { l: '', d: '' };
  for (const v of ['l', 'd']) {
    for (const [svg, tf] of items) {
      let src = svg;
      if (CLOUD_HUE[name] && /cloud/.test(src)) {
        const [a, b] = CLOUD_HUE[name]; let i = 0;
        src = src.replace(/stop-color="#[0-9a-fA-F]{3,6}"/g, () => `stop-color="${i++ % 2 ? b : a}"`);
      }
      const { defs, body } = processSVG(src, v);
      out.defs += defs;
      parts[v] += tf ? `<g transform="${tf}">${body}</g>` : body;
    }
  }
  out.icons[name] = `<g class="ic-l">${parts.l}</g><g class="ic-d">${parts.d}</g>`;
}
const js = `/* Значки WindowsFX в стиле Fluent UI (Windows 11), матовые, со светлым и тёмным вариантом (.ic-l / .ic-d).
   Источник: Fluent UI System Icons 1.1.348 (Microsoft, MIT — LICENSE-fluentui-system-icons.txt): цветные (*_color)
   и залитые глифы; папки, диски, корзина и плитки нарисованы в том же стиле. Файл создан скриптом fxicons_build.js. */
'use strict';

const AppIcons = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};
`;
fs.writeFileSync(OUT, js);
console.log(Object.keys(out.icons).length, 'icons,', (js.length / 1024).toFixed(0), 'KB');
