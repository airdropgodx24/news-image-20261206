// news-image-20261206: Sunday 6 December 2026 world news as one front page.
// Deterministic: no Date, no Math.random, fixed zlib level, no PNG timestamps.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const buf = new Uint8Array(W * H * 3);

const PAPER: RGB = [246, 241, 230];
const INK: RGB = [18, 18, 20];
const RED: RGB = [178, 34, 52];
const NAVY: RGB = [18, 52, 96];
const BLUE: RGB = [38, 102, 168];
const SKY: RGB = [150, 198, 232];
const GREEN: RGB = [28, 122, 62];
const DGREEN: RGB = [16, 84, 44];
const GOLD: RGB = [232, 176, 32];
const ORANGE: RGB = [240, 110, 24];
const GREY: RGB = [110, 110, 116];
const LGREY: RGB = [205, 200, 188];
const WHITE: RGB = [255, 255, 255];
const TAN: RGB = [214, 182, 124];
const TEAL: RGB = [16, 128, 128];
const PURPLE: RGB = [96, 52, 140];
const BROWN: RGB = [120, 74, 40];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}
function outlineRect(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c); fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c); fillRect(x + w - t, y, t, h, c);
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPx(x, y, c);
}
function outlineCircle(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d <= r * r && d > (r - t) * (r - t)) setPx(x, y, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const steps = Math.max(dx, dy, 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    fillRect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}
function fillTri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (den === 0) return;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
}
function fillPoly(pts: [number, number][], c: RGB): void {
  const ys = pts.map((p) => p[1]);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y))
        xs.push(Math.round(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = xs[i]; x <= xs[i + 1]; x++) setPx(x, y, c);
  }
}

// 5x7 bitmap font, authored for this entry.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '....#', '....#', '....#', '....#', '#...#', '.###.'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#..##', '#.#.#', '##..#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.#...', '#....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '>': ['#....', '.#...', '..#..', '...#.', '..#..', '.#...', '#....'],
  '<': ['....#', '...#.', '..#..', '.#...', '..#..', '...#.', '....#'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
};
function textW(s: string, scale: number): number { return s.length * 6 * scale - scale; }
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === '#') fillRect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function centerText(y: number, s: string, scale: number, c: RGB): void {
  drawText(Math.round((W - textW(s, scale)) / 2), y, s, scale, c);
}

// ---- background and frame ----
fillRect(0, 0, W, H, PAPER);
outlineRect(10, 10, W - 20, H - 20, 5, INK);
outlineRect(22, 22, W - 44, H - 44, 2, INK);

// ---- masthead ----
fillRect(34, 34, 956, 4, INK);
centerText(46, 'THE WORLD IN ONE IMAGE', 6, INK);
centerText(100, 'SUNDAY 6 DECEMBER 2026', 4, RED);
centerText(140, "ALL THE DAY'S NEWS - ONE FRONT PAGE", 2, INK);
fillRect(34, 168, 956, 7, INK);

// ---- lead story ----
const leadY = 188, leadH = 238;
outlineRect(34, leadY, 956, leadH, 3, INK);
fillRect(34, leadY, 956, 12, RED);
drawText(50, leadY + 22, 'LEAD STORY - FORT HOOD, TEXAS', 2, RED);
drawText(50, leadY + 42, 'FORT HOOD', 5, INK);
drawText(50, leadY + 80, 'SHOOTER EXECUTED', 5, INK);
drawText(50, leadY + 118, 'BY FIRING SQUAD', 5, INK);
drawText(50, leadY + 160, 'NIDAL HASAN, 56 - DEAD 1:17 PM CT', 2, INK);
drawText(50, leadY + 178, 'FIRST US FIRING SQUAD SINCE WWII', 2, INK);
drawText(50, leadY + 196, '55 WITNESSES - APPEAL REJECTED', 2, INK);
drawText(50, leadY + 214, 'TRUMP: ACT OF JUSTICE FOR 13 KILLED', 2, RED);
// lead visual: Texas + clock + flag
const vx = 688, vy = leadY + 22, vw = 286, vh = 196;
fillRect(vx, vy, vw, vh, WHITE);
outlineRect(vx, vy, vw, vh, 3, INK);
const tx: [number, number][] = [
  [vx + 18, vy + 62], [vx + 58, vy + 34], [vx + 128, vy + 28], [vx + 172, vy + 44],
  [vx + 214, vy + 36], [vx + 252, vy + 66], [vx + 236, vy + 108], [vx + 202, vy + 146],
  [vx + 158, vy + 172], [vx + 118, vy + 150], [vx + 84, vy + 162], [vx + 58, vy + 118],
  [vx + 28, vy + 98], [vx + 14, vy + 78],
];
fillPoly(tx, TAN);
for (let i = 0; i < tx.length; i++) {
  const a = tx[i], b = tx[(i + 1) % tx.length];
  line(a[0], a[1], b[0], b[1], 3, BROWN);
}
drawText(vx + 86, vy + 84, 'TEXAS', 3, INK);
// clock 1:17
const ccx = vx + 238, ccy = vy + 44;
fillCircle(ccx, ccy, 30, WHITE);
outlineCircle(ccx, ccy, 30, 4, INK);
line(ccx, ccy, ccx + 8, ccy - 16, 4, INK);
line(ccx, ccy, ccx + 18, ccy + 10, 3, RED);
fillCircle(ccx, ccy, 4, INK);
drawText(vx + 196, vy + 82, '1:17 PM', 2, INK);
// US flag strip
const fx = vx + 18, fy = vy + 168;
for (let i = 0; i < 5; i++) fillRect(fx, fy + i * 5, 92, 3, i % 2 === 0 ? RED : WHITE);
fillRect(fx, fy, 38, 14, NAVY);
drawText(vx + 122, vy + 168, '2009 ATTACK', 2, INK);

// ---- icon painters (50x50 box) ----
function iconTankers(x: number, y: number): void {
  fillRect(x, y + 32, 50, 18, BLUE);
  fillRect(x + 4, y + 24, 30, 10, INK);
  fillRect(x + 12, y + 16, 10, 8, GREY);
  fillTri(x + 30, y + 24, x + 38, y + 4, x + 46, y + 24, ORANGE);
  fillTri(x + 34, y + 24, x + 39, y + 12, x + 44, y + 24, GOLD);
}
function iconMine(x: number, y: number): void {
  fillTri(x + 2, y + 48, x + 20, y + 10, x + 38, y + 48, GREY);
  fillTri(x + 22, y + 48, x + 38, y + 20, x + 50, y + 48, LGREY);
  fillRect(x + 14, y + 36, 12, 12, INK);
  fillRect(x + 18, y + 40, 4, 8, GOLD);
}
function iconDam(x: number, y: number): void {
  fillRect(x + 2, y + 30, 46, 8, GREY);
  fillRect(x + 2, y + 38, 46, 12, BLUE);
  fillTri(x + 30, y + 28, x + 40, y + 4, x + 50, y + 28, DGREEN);
  fillRect(x + 38, y + 28, 4, 6, BROWN);
  fillCircle(x + 40, y + 14, 3, RED);
}
function iconTunnel(x: number, y: number): void {
  fillRect(x + 4, y + 8, 42, 42, GREY);
  fillCircle(x + 25, y + 30, 16, INK);
  fillRect(x + 9, y + 30, 32, 20, INK);
  fillRect(x + 18, y + 38, 14, 8, ORANGE);
  fillTri(x + 20, y + 38, x + 25, y + 26, x + 30, y + 38, GOLD);
}
function iconSkyline(x: number, y: number): void {
  fillRect(x + 4, y + 18, 10, 32, NAVY);
  fillRect(x + 16, y + 8, 12, 42, NAVY);
  fillRect(x + 30, y + 22, 9, 28, NAVY);
  fillRect(x + 41, y + 14, 7, 36, NAVY);
  line(x + 6, y + 8, x + 44, y + 2, 2, RED);
  fillCircle(x + 44, y + 2, 3, GOLD);
}
function iconBrazil(x: number, y: number): void {
  fillRect(x + 2, y + 6, 46, 30, GREEN);
  fillPoly([[x + 25, y + 10], [x + 44, y + 21], [x + 25, y + 32], [x + 6, y + 21]], GOLD);
  fillCircle(x + 25, y + 21, 6, BLUE);
  fillRect(x + 20, y + 38, 10, 12, WHITE);
  fillRect(x + 23, y + 40, 4, 8, RED);
  fillRect(x + 21, y + 42, 8, 3, RED);
}
function iconWhiteHouse(x: number, y: number): void {
  fillTri(x + 4, y + 18, x + 25, y + 6, x + 46, y + 18, GREY);
  fillRect(x + 6, y + 18, 38, 4, GREY);
  for (let i = 0; i < 4; i++) fillRect(x + 9 + i * 10, y + 22, 5, 20, WHITE);
  outlineRect(x + 6, y + 18, 38, 28, 2, INK);
  fillRect(x + 4, y + 46, 42, 4, GREY);
}
function iconLaptop(x: number, y: number): void {
  fillRect(x + 6, y + 8, 38, 28, INK);
  fillRect(x + 10, y + 12, 30, 20, SKY);
  fillRect(x + 4, y + 36, 42, 6, GREY);
  fillCircle(x + 20, y + 20, 3, INK);
  fillCircle(x + 30, y + 20, 3, INK);
  fillRect(x + 19, y + 27, 12, 3, INK);
}
function iconSatellite(x: number, y: number): void {
  fillRect(x + 18, y + 18, 14, 14, GREY);
  fillRect(x + 2, y + 20, 14, 10, BLUE);
  fillRect(x + 34, y + 20, 14, 10, BLUE);
  line(x + 25, y + 32, x + 38, y + 46, 3, RED);
  fillCircle(x + 40, y + 47, 3, GOLD);
  fillCircle(x + 10, y + 8, 2, INK);
  fillCircle(x + 42, y + 6, 2, INK);
}

// ---- story panels ----
type Panel = {
  accent: RGB; kicker: string; head: [string, string];
  details: [string, string, string]; icon: (x: number, y: number) => void;
};
const panels: Panel[] = [
  { accent: BLUE, kicker: 'HORMUZ', head: ['FIVE TANKERS', 'ABLAZE'],
    details: ['IRAN SAYS 5 HIT', 'EAST OF FUJAIRAH', 'SHIP TRANSFERS'], icon: iconTankers },
  { accent: BROWN, kicker: 'PAKISTAN', head: ['MINE RESCUE', 'ENDS IN DEATH'],
    details: ['REKO DIQ CAMP', '8 HOSTAGES KILLED', '1000+ EVACUATED'], icon: iconMine },
  { accent: [184, 134, 11], kicker: 'UKRAINE', head: ['12 KILLED IN', 'RUSSIAN STRIKES'],
    details: ['DNIPRO DAM HIT', '25 MISSILES DOWN', '123 DRONES'], icon: iconDam },
  { accent: RED, kicker: 'CHINA', head: ['26 DEAD IN', 'TUNNEL FIRE'],
    details: ['FUJIAN TUNNEL', '58 VEHICLES TRAPPED', '10 INJURED'], icon: iconTunnel },
  { accent: TEAL, kicker: 'SAUDI ARABIA', head: ['MISSILE AND', 'DRONE STOPPED'],
    details: ['RIYADH TARGETED', 'DECISIVE RESPONSE', 'FARASAN PIER HIT'], icon: iconSkyline },
  { accent: GREEN, kicker: 'BRAZIL', head: ['LULA, 81, HAS', 'LESION REMOVED'],
    details: ['SAO PAULO HOSPITAL', 'NO COMPLICATIONS', 'BACK MONDAY'], icon: iconBrazil },
  { accent: NAVY, kicker: 'WASHINGTON', head: ['WALTZ TO WHITE', 'HOUSE PODIUM'],
    details: ['UN AMBASSADOR', 'PRESS SECRETARY', 'FROM JAN 1'], icon: iconWhiteHouse },
  { accent: PURPLE, kicker: 'FBI - TECH', head: ['AI HACKERS AT', 'MACHINE SPEED'],
    details: ['ARTEX FRAMEWORK', 'TARGETS GOVT', 'AND INFRASTRUCTURE'], icon: iconLaptop },
  { accent: INK, kicker: 'SPACE', head: ['CHINA SPACE', 'WEAPON TEST'],
    details: ['SATELLITE FIRED', 'AT MISSILE - OCT', 'US CALLS IT BRAZEN'], icon: iconSatellite },
];
const gridY = 438, pw = 312, ph = 156, gapX = 12, gapY = 10;
panels.forEach((p, i) => {
  const col = i % 3, row = Math.floor(i / 3);
  const x = 34 + col * (pw + gapX), y = gridY + row * (ph + gapY);
  fillRect(x, y, pw, ph, WHITE);
  outlineRect(x, y, pw, ph, 3, INK);
  fillRect(x, y, pw, 10, p.accent);
  drawText(x + 12, y + 18, p.kicker, 2, p.accent);
  drawText(x + 12, y + 38, p.head[0], 3, INK);
  drawText(x + 12, y + 62, p.head[1], 3, INK);
  drawText(x + 12, y + 94, p.details[0], 2, INK);
  drawText(x + 12, y + 112, p.details[1], 2, INK);
  drawText(x + 12, y + 130, p.details[2], 2, INK);
  const ix = x + pw - 62, iy = y + ph - 62;
  fillRect(ix, iy, 50, 50, PAPER);
  outlineRect(ix, iy, 50, 50, 2, LGREY);
  p.icon(ix, iy);
});

// ---- footer ----
const footY = gridY + 3 * ph + 2 * gapY + 14;
fillRect(34, footY, 956, 5, INK);
centerText(footY + 14, 'LONDON: 150 CORGIS IN CHRISTMAS JUMPERS PARADE TO BUCKINGHAM PALACE', 2, INK);
centerText(footY + 34, 'JAPAN WEIGHS $18.8B A YEAR HOUSEHOLD AID FROM 2029', 2, NAVY);

// ---- PNG encoder (CRC32 + fixed-level deflate, filter 0 rows) ----
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
const ihdr = new Uint8Array(13);
{
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, W); v.setUint32(4, H);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
}
const raw = new Uint8Array(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const idat = deflateSync(raw, { level: 9 });
const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
{
  let off = 0;
  for (const p of parts) { png.set(p, off); off += p.length; }
}
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);
