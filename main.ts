// news-image-20261128 — one image summing up the world news of
// Saturday 28 November 2026. Node 22+, standard library only.
// Draws a 1024x1024 PNG with a hand-rolled encoder (node:zlib) and a
// built-in 5x7 bitmap font. No network, fully deterministic.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;

// ---------- tiny canvas ----------
const px = new Uint8Array(W * H * 4);
function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function fill(x: number, y: number, w: number, h: number, hex: string): void {
  const [r, g, b] = rgb(hex);
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 4;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  }
}
function dot(x: number, y: number, s: number, hex: string): void {
  fill(Math.round(x), Math.round(y), s, s, hex);
}
function line(x0: number, y0: number, x1: number, y1: number, t: number, hex: string): void {
  const dx = x1 - x0, dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    fill(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, hex);
  }
}
function circle(cx: number, cy: number, r: number, hex: string): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) dot(cx + x, cy + y, 1, hex);
    }
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, hex: string): void {
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) fill(Math.round(Math.min(...xs)), y, Math.round(Math.max(...xs) - Math.min(...xs)), 1, hex);
  }
}

// ---------- 5x7 bitmap font (uppercase) ----------
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "\u2022": ["00000", "00100", "01110", "01110", "01110", "00100", "00000"],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, hex: string): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (g[r][c] === "1") fill(cx + c * scale, y + r * scale, scale, scale, hex);
      }
    }
    cx += 6 * scale;
  }
}
function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, scale) <= maxW) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- pictograms (drawn in a ~110x110 box at ox, oy) ----------
function picSchool(ox: number, oy: number): void {
  fill(ox + 14, oy + 48, 82, 46, "#8a5a2b");
  tri(ox + 8, oy + 50, ox + 55, oy + 18, ox + 102, oy + 50, "#b3541e");
  fill(ox + 24, oy + 62, 14, 32, "#f4e3c2");
  fill(ox + 72, oy + 62, 14, 32, "#f4e3c2");
  fill(ox + 48, oy + 66, 14, 28, "#3d2b1f");
  // blast starburst above the roof
  const cx = ox + 55, cy = oy + 6;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    line(cx, cy, cx + Math.round(Math.cos(ang) * 26), cy + Math.round(Math.sin(ang) * 26), 5, "#f5b301");
  }
  circle(cx, cy, 9, "#ff5a1f");
}
function picDrone(ox: number, oy: number): void {
  // quadcopter seen from above, large and legible
  line(ox + 26, oy + 26, ox + 84, oy + 84, 6, "#64748b");
  line(ox + 84, oy + 26, ox + 26, oy + 84, 6, "#64748b");
  circle(ox + 26, oy + 26, 11, "#0ea5e9");
  circle(ox + 84, oy + 26, 11, "#0ea5e9");
  circle(ox + 26, oy + 84, 11, "#0ea5e9");
  circle(ox + 84, oy + 84, 11, "#0ea5e9");
  fill(ox + 38, oy + 40, 34, 30, "#1e293b");
  circle(ox + 55, oy + 55, 7, "#f43f5e");
  line(ox + 55, oy + 70, ox + 55, oy + 92, 4, "#f43f5e");
  line(ox + 42, oy + 92, ox + 68, oy + 92, 4, "#f43f5e");
}
function picBallot(ox: number, oy: number): void {
  fill(ox + 18, oy + 42, 74, 52, "#2563eb");
  fill(ox + 18, oy + 34, 74, 10, "#1e40af");
  fill(ox + 42, oy + 36, 26, 6, "#0f172a");
  line(ox + 26, oy + 78, ox + 40, oy + 90, 6, "#16a34a");
  line(ox + 40, oy + 90, ox + 82, oy + 44, 6, "#16a34a");
  fill(ox + 88, oy + 8, 10, 10, "#f5b301");
  fill(ox + 12, oy + 14, 8, 8, "#f5b301");
}
function picParliament(ox: number, oy: number): void {
  tri(ox + 10, oy + 34, ox + 55, oy + 8, ox + 100, oy + 34, "#0f766e");
  fill(ox + 14, oy + 36, 82, 8, "#115e59");
  fill(ox + 20, oy + 46, 12, 44, "#e2e8f0");
  fill(ox + 49, oy + 46, 12, 44, "#e2e8f0");
  fill(ox + 78, oy + 46, 12, 44, "#e2e8f0");
  fill(ox + 14, oy + 90, 82, 8, "#115e59");
  circle(ox + 55, oy + 22, 5, "#f5b301");
}
function picMedics(ox: number, oy: number): void {
  circle(ox + 55, oy + 52, 44, "#ffffff");
  circle(ox + 55, oy + 52, 44, "#dc2626");
  fill(ox + 47, oy + 24, 16, 56, "#ffffff");
  fill(ox + 27, oy + 44, 56, 16, "#ffffff");
  line(ox + 14, oy + 96, ox + 96, oy + 96, 4, "#94a3b8");
}
function picScales(ox: number, oy: number): void {
  line(ox + 55, oy + 12, ox + 55, oy + 88, 5, "#78350f");
  line(ox + 18, oy + 24, ox + 92, oy + 24, 5, "#78350f");
  line(ox + 18, oy + 24, ox + 18, oy + 52, 3, "#78350f");
  line(ox + 92, oy + 24, ox + 92, oy + 52, 3, "#78350f");
  tri(ox + 6, oy + 52, ox + 30, oy + 52, ox + 18, oy + 66, "#b45309");
  tri(ox + 80, oy + 52, ox + 104, oy + 52, ox + 92, oy + 66, "#b45309");
  fill(ox + 36, oy + 88, 38, 8, "#78350f");
  circle(ox + 55, oy + 12, 6, "#b45309");
}

// ---------- stories: verified 28 Nov 2026 ----------
type Story = { tag: string; head: string; sub: string; accent: string; pic: (x: number, y: number) => void };
const STORIES: Story[] = [
  { tag: "AFGHANISTAN", head: "BLAST BY AFGHAN SCHOOL KILLS 10", sub: "KUNAR: DEPOT BLAST WOUNDS 110, MOSTLY CHILDREN", accent: "#b3541e", pic: picSchool },
  { tag: "UKRAINE", head: "DRONE WAR AT RECORD SCALE", sub: "RUSSIA SAYS 1,246 DRONES DOWNED; KYIV OFFERS BLACK SEA CEASEFIRE", accent: "#0ea5e9", pic: picDrone },
  { tag: "TAIWAN", head: "TAIWAN VOTES UNDER CHINA'S SHADOW", sub: "KMT HOLDS TAIPEI; RULING PARTY GAINS SEATS AS WARPLANES CIRCLE", accent: "#2563eb", pic: picBallot },
  { tag: "AUSTRALIA", head: "LABOR LOSES VICTORIA", sub: "AFTER 12 YEARS IN POWER; JESS WILSON FIRST WOMAN ELECTED PREMIER", accent: "#0f766e", pic: picParliament },
  { tag: "GAZA", head: "STRIKE KILLS TWO MSF GUARDS", sub: "ISRAELI STRIKE HITS AID CLINIC IN GAZA CITY; MSF NOW LOST 17 STAFF", accent: "#dc2626", pic: picMedics },
  { tag: "KENYA", head: "CULT LEADER GUILTY OF 123 DEATHS", sub: "PASTOR MACKENZIE TOLD FOLLOWERS TO FAST TO DEATH", accent: "#b45309", pic: picScales },
];

// ---------- compose ----------
fill(0, 0, W, H, "#eef2f7");
// header
fill(0, 0, W, 148, "#0f2a4a");
fill(0, 148, W, 6, "#f5b301");
drawText("SATURDAY, 28 NOVEMBER 2026", 32, 26, 5, "#ffffff");
drawText("THE WORLD IN ONE DAY  •  SIX STORIES THAT DEFINED IT", 32, 96, 3, "#f5b301");

// grid: 2 cols x 3 rows
const MX = 16, MY = 168, CW = 488, CH = 258, GX = 16, GY = 12;
STORIES.forEach((s, i) => {
  const col = i % 2, row = Math.floor(i / 2);
  const x = MX + col * (CW + GX), y = MY + row * (CH + GY);
  fill(x, y, CW, CH, "#ffffff");
  fill(x, y, CW, 10, s.accent);
  // pictogram panel
  fill(x + 14, y + 30, 118, 118, "#eef2f7");
  s.pic(x + 14, y + 30);
  // tag + headline + sub
  const tx = x + 146;
  drawText(s.tag, tx, y + 30, 2, s.accent);
  const headLines = wrap(s.head, CW - 160, 3);
  headLines.slice(0, 2).forEach((ln, li) => drawText(ln, tx, y + 58 + li * 26, 3, "#0f172a"));
  const subLines = wrap(s.sub, CW - 160, 2);
  subLines.slice(0, 3).forEach((ln, li) => drawText(ln, tx, y + 118 + li * 18, 2, "#475569"));
  // bottom strip inside panel: region line
  fill(x, y + CH - 34, CW, 34, "#f1f5f9");
  drawText("28 NOV 2026", x + 14, y + CH - 24, 2, "#64748b");
});

// footer
const FY = MY + 3 * CH + 2 * GY + 4;
fill(0, FY, W, 1024 - FY, "#0f2a4a");
drawText("ALSO: SPAIN VOTES SUNDAY  •  RIYADH MISSILE STOPPED  •  UGANDA EBOLA VACCINE TRIAL", 16, FY + 16, 2, "#ffffff");

// ---------- PNG encode ----------
function crc32(buf: Buffer): number {
  let table = (crc32 as unknown as { t?: Int32Array }).t;
  if (!table) {
    table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    (crc32 as unknown as { t: Int32Array }).t = table;
  }
  let c = 0xffffffff;
  for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.MAKEFUN_BOT_DIR ?? "out";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, encodePNG());
console.log("wrote " + outPath);
