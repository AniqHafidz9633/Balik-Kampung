/** Every sprite is drawn once to a small canvas, then only blitted during play. */
type C = CanvasRenderingContext2D;

export interface Sprite {
  c: HTMLCanvasElement;
  /** world size */
  w: number;
  h: number;
}

function rr(c: C, x: number, y: number, w: number, h: number, r: number, fill: string) {
  r = Math.min(r, w / 2, h / 2);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.fill();
}
function poly(c: C, fill: string, ...p: number[]) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.fill();
}
function oval(c: C, fill: string, x: number, y: number, rx: number, ry = rx, rot = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, 7);
  c.fill();
}
function rect(c: C, fill: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function text(c: C, s: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = "center") {
  c.fillStyle = fill;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.font = `800 ${size}px "Overpass Variable", Arial, sans-serif`;
  c.fillText(s, x, y);
}

const GLASS = "#21384a";
const TYRE = "#1b1d22";

function make(tint: string | null, w: number, h: number, world: number, res: number, draw: (c: C) => void, lights?: (c: C) => void): Sprite {
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(w * res);
  cv.height = Math.ceil(h * res);
  const c = cv.getContext("2d")!;
  c.scale(res, res);
  draw(c);
  if (tint) {
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "source-over";
  }
  lights?.(c);
  return { c: cv, w: world, h: (world * h) / w };
}

function carBody(c: C, col: string, dark: string, front: boolean, plate: string) {
  oval(c, "rgba(0,0,0,.28)", 50, 80, 49, 5);
  rect(c, TYRE, 9, 64, 18, 18);
  rect(c, TYRE, 73, 64, 18, 18);
  poly(c, col, 20, 6, 80, 6, 93, 42, 7, 42);
  poly(c, GLASS, 25, 11, 75, 11, 84, 37, 16, 37);
  poly(c, "rgba(255,255,255,.2)", 32, 11, 47, 11, 36, 37, 19, 37);
  rr(c, 3, 37, 94, 34, 8, col);
  rr(c, 3, 58, 94, 15, 5, dark);
  rr(c, 0, 33, 8, 7, 3, dark);
  rr(c, 92, 33, 8, 7, 3, dark);
  if (front) {
    rr(c, 32, 45, 36, 8, 3, TYRE);
  }
  rect(c, "#0d0d10", 34, 60, 32, 9);
  text(c, plate, 50, 65, 7, "#fff");
}
function carLights(front: boolean, bright = false) {
  return (c: C) => {
    if (front) {
      rr(c, 7, 43, 19, 11, 4, "#fff8cf");
      rr(c, 74, 43, 19, 11, 4, "#fff8cf");
    } else {
      rr(c, 6, 42, 17, 11, 3, bright ? "#ff5138" : "#c92626");
      rr(c, 77, 42, 17, 11, 3, bright ? "#ff5138" : "#c92626");
      rect(c, "#ffb648", 6, 50, 17, 3);
      rect(c, "#ffb648", 77, 50, 17, 3);
    }
  };
}

function busBody(c: C, front: boolean) {
  oval(c, "rgba(0,0,0,.28)", 50, 126, 49, 5);
  rect(c, TYRE, 8, 108, 19, 20);
  rect(c, TYRE, 73, 108, 19, 20);
  rr(c, 3, 3, 94, 114, 9, "#f4f1e6");
  rect(c, "#1c7fb8", 3, 74, 94, 14);
  rect(c, "#f2b51d", 3, 88, 94, 6);
  rr(c, 10, 22, 80, front ? 46 : 34, 5, GLASS);
  poly(c, "rgba(255,255,255,.18)", 25, 22, 42, 22, 28, 56, 11, 56);
  rr(c, 22, 8, 56, 11, 2, "#18181c");
  text(c, "EKSPRES", 50, 14, 8, "#ffc62e");
  rect(c, "#0d0d10", 35, 103, 30, 9);
  text(c, "BKK 205", 50, 108, 7, "#fff");
}
function lorryBody(c: C, front: boolean) {
  oval(c, "rgba(0,0,0,.28)", 50, 122, 49, 5);
  rect(c, TYRE, 8, 98, 20, 26);
  rect(c, TYRE, 72, 98, 20, 26);
  if (front) {
    rr(c, 2, 2, 96, 60, 3, "#a4703b");
    rr(c, 8, 22, 84, 86, 8, "#e8a21c");
    rr(c, 15, 30, 70, 32, 5, GLASS);
    rr(c, 28, 72, 44, 14, 3, TYRE);
  } else {
    rr(c, 2, 2, 96, 96, 3, "#a4703b");
    for (let i = 0; i < 5; i++) rect(c, i & 1 ? "#d2473a" : "#f0c34a", 7, 9 + i * 16, 86, 10);
    rect(c, "#70481f", 47, 2, 5, 96);
    rect(c, "#33353c", 6, 98, 88, 9);
  }
  rect(c, "#0d0d10", 35, 98, 30, 9);
  text(c, "PJH 818", 50, 103, 7, "#fff");
}
function bikeBody(c: C, shirt: string, box: boolean) {
  oval(c, "rgba(0,0,0,.28)", 26, 97, 18, 3);
  rr(c, 21, 66, 10, 32, 4, TYRE);
  rr(c, 15, 52, 22, 22, 6, "#2766b0");
  rect(c, "#444", 6, 45, 40, 4);
  poly(c, shirt, 13, 24, 39, 24, 45, 46, 36, 60, 16, 60, 7, 46);
  oval(c, "#f1f1ee", 26, 13, 11, 11);
  rect(c, "#d33b2f", 15, 11, 22, 4);
  if (box) {
    rr(c, 8, 34, 36, 30, 3, "#2f9c57");
    text(c, "MAKAN", 26, 49, 9, "#fff");
  }
}

function palmTop(c: C, x: number, y: number, r: number, col: string, dark: string) {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI - 0.45 + (i / 8) * (Math.PI + 0.9);
    const ex = x + Math.cos(a) * r;
    const ey = y + Math.sin(a) * r * 0.62 + r * 0.32;
    c.strokeStyle = i & 1 ? dark : col;
    c.lineWidth = r * 0.17;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.75 - r * 0.16, ex, ey);
    c.stroke();
  }
}

export type SpriteSet = Record<string, Sprite>;

export const CARS = ["carWhite", "carBlue", "carGreen", "carSilver"];

export function buildSprites(tint: string | null, placeSign: string): SpriteSet {
  const night = !!tint && tint.endsWith(".5)");
  const vt = night ? "rgba(10,16,52,.28)" : null;
  const S: SpriteSet = {};
  const car = (name: string, col: string, dark: string, plate: string) => {
    S[name] = make(vt, 100, 86, 390, 1.6, (c) => carBody(c, col, dark, false, plate), carLights(false, night));
    S[name + "F"] = make(vt, 100, 86, 390, 1.6, (c) => carBody(c, col, dark, true, plate), carLights(true));
  };
  car("carWhite", "#f3f2ec", "#c8c9c4", "VHA 31");
  car("carBlue", "#2b74c9", "#1e5597", "PMK 72");
  car("carGreen", "#2f9a80", "#207060", "KDJ 909");
  car("carSilver", "#aeb8bf", "#848f97", "JQB 44");

  const player = (brake: boolean) =>
    make(vt, 100, 86, 400, 2.4, (c) => {
      carBody(c, "#e23b2e", "#ab2620", false, "BLK 57");
      rr(c, 19, 2, 62, 6, 3, "#ab2620");
      // probationary "P" sticker
      rr(c, 65, 21, 13, 14, 2, "#fff");
      text(c, "P", 71.5, 28.6, 12, "#d01f1f");
    }, carLights(false, brake || night));
  S.player = player(false);
  S.playerBrake = player(true);

  const tail = (y: number) => (c: C) => {
    rr(c, 7, y, 13, 10, 2, "#e0362c");
    rr(c, 80, y, 13, 10, 2, "#e0362c");
  };
  const head = (y: number) => (c: C) => {
    oval(c, "#fff8cf", 16, y + 5, 8, 7);
    oval(c, "#fff8cf", 84, y + 5, 8, 7);
  };
  S.bus = make(vt, 100, 132, 480, 1.6, (c) => busBody(c, false), tail(100));
  S.busF = make(vt, 100, 132, 480, 1.6, (c) => busBody(c, true), head(99));
  S.lorry = make(vt, 100, 128, 490, 1.6, (c) => lorryBody(c, false), tail(97));
  S.lorryF = make(vt, 100, 128, 490, 1.6, (c) => lorryBody(c, true), head(88));
  const bl = (c: C) => rr(c, 20, 64, 12, 7, 2, "#ff4a36");
  S.bikeA = make(vt, 52, 101, 165, 1.8, (c) => bikeBody(c, "#f09a2a", false), bl);
  S.bikeB = make(vt, 52, 101, 165, 1.8, (c) => bikeBody(c, "#38434f", true), bl);

  S.cow = make(vt, 120, 92, 430, 1.5, (c) => {
    oval(c, "rgba(0,0,0,.25)", 58, 88, 48, 4);
    for (const x of [22, 36, 74, 88]) rect(c, "#8e5a30", x, 56, 9, 32);
    rr(c, 14, 24, 84, 40, 16, "#b87a45");
    oval(c, "#f3e7d3", 46, 38, 15, 10);
    oval(c, "#f3e7d3", 76, 50, 9, 7);
    c.strokeStyle = "#8e5a30"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(16, 32); c.quadraticCurveTo(4, 44, 8, 62); c.stroke();
    rr(c, 88, 8, 24, 32, 9, "#b87a45");
    rr(c, 92, 28, 24, 14, 6, "#ecd2b2");
    poly(c, "#f6efdd", 91, 10, 86, 0, 97, 8);
    poly(c, "#f6efdd", 107, 10, 113, 0, 112, 12);
    oval(c, "#1b1512", 104, 20, 2.6);
  });
  S.lizard = make(vt, 150, 44, 440, 1.3, (c) => {
    oval(c, "rgba(0,0,0,.25)", 78, 40, 66, 3);
    poly(c, "#55613a", 2, 36, 60, 18, 60, 32);
    oval(c, "#65744a", 78, 25, 34, 11);
    poly(c, "#65744a", 102, 18, 126, 8, 146, 14, 144, 22, 108, 30);
    for (const x of [58, 94]) poly(c, "#55613a", x, 28, x + 10, 28, x + 14, 41, x + 2, 41);
    for (let i = 0; i < 5; i++) oval(c, "#c9c674", 54 + i * 11, 22, 2.6);
    oval(c, "#111", 134, 14, 2);
    rect(c, "#d8486a", 144, 18, 6, 2);
  });
  S.works = make(vt, 120, 84, 470, 1.5, (c) => {
    oval(c, "rgba(0,0,0,.25)", 60, 80, 56, 4);
    rect(c, "#4c4f55", 18, 30, 7, 50);
    rect(c, "#4c4f55", 95, 30, 7, 50);
    rr(c, 2, 14, 116, 40, 3, "#f08a1d");
    rr(c, 5, 17, 110, 34, 2, "#111");
    rr(c, 7, 19, 106, 30, 2, "#f08a1d");
    text(c, "KERJA JALAN", 60, 35, 15, "#111");
    for (let i = 0; i < 6; i++) poly(c, i & 1 ? "#fff" : "#d2382c", 2 + i * 19.3, 60, 21 + i * 19.3, 60, 21 + i * 19.3, 70, 2 + i * 19.3, 70);
    oval(c, "#ffcf3c", 14, 9, 7);
    oval(c, "#ffcf3c", 106, 9, 7);
  });
  S.pothole = make(null, 120, 30, 370, 1, (c) => {
    oval(c, "#8b8781", 60, 15, 59, 14);
    oval(c, "#26231f", 60, 16, 51, 11);
    oval(c, "#4e6b74", 66, 19, 32, 6);
  });

  S.durian = make(null, 80, 84, 230, 1.5, (c) => {
    oval(c, "rgba(255,240,130,.4)", 40, 44, 39);
    rect(c, "#6e4a22", 36, 4, 8, 16);
    c.fillStyle = "#6f8f24";
    c.beginPath();
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = i & 1 ? 25 : 33;
      c.lineTo(40 + Math.cos(a) * r * 0.92, 47 + Math.sin(a) * r);
    }
    c.fill();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) poly(c, "#a3c43f", 21 + x * 11 + (y & 1) * 4, 37 + y * 10, 26 + x * 11 + (y & 1) * 4, 27 + y * 10, 31 + x * 11 + (y & 1) * 4, 37 + y * 10);
  });
  S.teh = make(null, 74, 96, 210, 1.5, (c) => {
    oval(c, "rgba(255,240,170,.42)", 37, 50, 36, 45);
    c.strokeStyle = "#e4f0f2"; c.lineWidth = 6;
    c.beginPath(); c.arc(57, 52, 12, -1.4, 1.4); c.stroke();
    poly(c, "#d8ecef", 12, 18, 60, 18, 55, 86, 17, 86);
    poly(c, "#cd7f3a", 15, 34, 57, 34, 53, 82, 19, 82);
    rr(c, 13, 20, 46, 16, 7, "#fff3dc");
    poly(c, "rgba(255,255,255,.4)", 20, 38, 27, 38, 28, 80, 23, 80);
  });
  S.repair = make(null, 80, 80, 220, 1.4, (c) => {
    oval(c, "#fff", 40, 40, 39);
    oval(c, "#1f8f4e", 40, 40, 34);
    rect(c, "#fff", 33, 17, 14, 46);
    rect(c, "#fff", 17, 33, 46, 14);
  });

  // ---------- roadside ----------
  S.coconut = make(tint, 120, 210, 860, 0.95, (c) => {
    c.strokeStyle = "#a07a50"; c.lineWidth = 9; c.lineCap = "round";
    c.beginPath(); c.moveTo(70, 206); c.quadraticCurveTo(74, 120, 56, 56); c.stroke();
    palmTop(c, 56, 54, 54, "#4faa45", "#35863a");
    for (const [x, y] of [[50, 62], [62, 64], [56, 70]]) oval(c, "#c98a30", x, y, 7);
  });
  S.oilpalm = make(tint, 150, 150, 1050, 0.9, (c) => {
    rr(c, 62, 66, 26, 82, 6, "#6b5136");
    for (let i = 0; i < 5; i++) rect(c, "#533d28", 62, 76 + i * 14, 26, 4);
    palmTop(c, 75, 56, 72, "#2f7f3a", "#23682f");
    oval(c, "#c14a24", 66, 72, 9); oval(c, "#c14a24", 86, 73, 8);
  });
  S.banana = make(tint, 110, 120, 620, 0.9, (c) => {
    rect(c, "#8aa04c", 49, 50, 12, 68);
    for (const [r, x, y] of [[-1, 32, 42], [-0.45, 40, 28], [0.35, 68, 28], [0.95, 78, 44], [0, 55, 24]]) oval(c, x === 40 || x === 78 ? "#5cb046" : "#77c552", x, y, 11, 32, r);
    rr(c, 60, 56, 12, 18, 5, "#f2cb3a");
  });
  S.raintree = make(tint, 200, 170, 1500, 0.8, (c) => {
    poly(c, "#6c4d33", 90, 168, 95, 90, 70, 60, 80, 58, 100, 84, 124, 56, 132, 62, 108, 94, 114, 168);
    oval(c, "#2f8241", 100, 48, 96, 34);
    oval(c, "#3f9a4c", 72, 40, 58, 27);
    oval(c, "#52ad57", 122, 32, 50, 21);
  });
  S.house = make(tint, 200, 140, 1500, 0.85, (c) => {
    for (const x of [28, 66, 104, 142, 168]) rect(c, "#4d3824", x, 98, 7, 40);
    rect(c, "#2e2418", 30, 100, 140, 5);
    rect(c, "#c98f55", 22, 58, 156, 42);
    for (let i = 0; i < 5; i++) rect(c, "#b47d47", 22, 65 + i * 8, 156, 2);
    poly(c, "#8c3f2c", 8, 62, 50, 14, 150, 14, 192, 62);
    poly(c, "#a54d36", 50, 14, 100, 2, 150, 14, 158, 24, 42, 24);
    for (const x of [36, 134]) { rect(c, "#f1ead6", x, 68, 28, 22); rect(c, "#2d8078", x + 3, 71, 10, 17); rect(c, "#2d8078", x + 15, 71, 10, 17); }
    rect(c, "#5f3a20", 88, 66, 24, 34);
    poly(c, "#d9b27c", 88, 100, 112, 100, 120, 138, 80, 138);
    for (let i = 0; i < 4; i++) rect(c, "#8b6337", 83 - i, 108 + i * 8, 34 + i * 2, 3);
  });
  S.stall = make(tint, 150, 110, 1000, 1, (c) => {
    rect(c, "#5b4a3a", 14, 30, 5, 78); rect(c, "#5b4a3a", 131, 30, 5, 78);
    rect(c, "#7d553a", 14, 70, 122, 36);
    rr(c, 24, 74, 102, 26, 2, "#fff3cf");
    text(c, "NASI LEMAK", 75, 88, 16, "#1f7a3e");
    for (let i = 0; i < 6; i++) poly(c, i & 1 ? "#fff" : "#d7382d", 8 + i * 22.4, 38, 18 + i * 19, 12, 37 + i * 19, 12, 30.4 + i * 22.4, 38);
    for (const x of [44, 74, 102]) poly(c, "#3f9447", x, 68, x + 10, 54, x + 20, 68);
  });
  S.mosque = make(tint, 200, 180, 1700, 0.8, (c) => {
    rect(c, "#f2ede0", 164, 40, 16, 138);
    poly(c, "#2a8f9a", 162, 40, 172, 14, 182, 40);
    rect(c, "#d6cfbd", 160, 72, 24, 5);
    oval(c, "#2a8f9a", 86, 72, 40, 42);
    rect(c, "#e0b63a", 84, 14, 4, 18);
    rect(c, "#f2ede0", 14, 78, 146, 100);
    rect(c, "#2a8f9a", 14, 78, 146, 6);
    for (let i = 0; i < 5; i++) { rr(c, 23 + i * 27, 104, 18, 60, 9, "#54707b"); rect(c, "#54707b", 23 + i * 27, 140, 18, 38); }
  });
  S.shoplot = make(tint, 200, 160, 1800, 0.85, (c) => {
    const cols = ["#e5b75f", "#7db3a6", "#d98268"];
    const names = ["KEDAI KOPI", "MAMAK 24J", "KLINIK"];
    for (let i = 0; i < 3; i++) {
      const x = i * 66 + 1;
      rect(c, cols[i], x, 14 - i * 4, 65, 146 + i * 4);
      rect(c, "rgba(255,255,255,.35)", x, 14 - i * 4, 65, 5);
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { rect(c, "#fff4df", x + 8 + k * 27, 28 + j * 34, 22, 24); rect(c, "#3a5561", x + 10 + k * 27, 30 + j * 34, 18, 20); }
      rect(c, i === 1 ? "#b52c25" : "#22613c", x, 96, 65, 16);
      text(c, names[i], x + 32, 105, 10, "#fff");
      rect(c, "#3e3a3c", x + 4, 116, 57, 44);
      rect(c, "#ffd98a", x + 9, 121, 47, 26);
    }
  });
  const tower = (col: string, dark: string, win: string) => make(tint, 110, 260, 1300, 0.75, (c) => {
    rect(c, col, 6, 16, 98, 244);
    rect(c, dark, 74, 16, 30, 244);
    rect(c, dark, 24, 4, 40, 12);
    for (let y = 0; y < 15; y++) for (let x = 0; x < 6; x++) rect(c, (x * 7 + y * 5) % 4 ? win : "#40465c", 13 + x * 15, 26 + y * 15, 9, 8);
  });
  S.towerA = tower("#8c83a3", "#6f6788", "#ffdc96");
  S.towerB = tower("#4f7c90", "#3c6376", "#d6f0ee");
  S.lamp = make(tint, 60, 200, 430, 0.9, (c) => {
    rect(c, "#a4abb0", 8, 12, 5, 188);
    rect(c, "#a4abb0", 8, 10, 40, 5);
  }, (c) => {
    if (night) oval(c, "rgba(255,226,140,.35)", 44, 20, 16, 14);
    rr(c, 34, 14, 20, 6, 3, "#fff0b0");
  });
  S.camera = make(tint, 70, 170, 480, 1, (c) => {
    rect(c, "#8d959b", 31, 60, 8, 110);
    rr(c, 8, 6, 54, 60, 5, "#ffd21f");
    rr(c, 12, 10, 46, 52, 3, "#111");
    oval(c, "#ffd21f", 35, 30, 14);
    oval(c, "#111", 35, 30, 8);
    text(c, "AES", 35, 54, 13, "#ffd21f");
  });
  S.warning = make(tint, 90, 150, 520, 0.95, (c) => {
    rect(c, "#8d959b", 41, 70, 8, 80);
    poly(c, "#111", 45, 2, 88, 45, 45, 88, 2, 45);
    poly(c, "#ffcc1c", 45, 8, 82, 45, 45, 82, 8, 45);
    c.strokeStyle = "#111"; c.lineWidth = 7; c.lineJoin = "round";
    c.beginPath(); c.moveTo(42, 66); c.lineTo(42, 52); c.quadraticCurveTo(42, 44, 50, 42); c.lineTo(50, 30); c.stroke();
    poly(c, "#111", 40, 33, 60, 33, 50, 20);
  });
  S.tea = make(tint, 200, 60, 1500, 0.8, (c) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) oval(c, ["#4a9132", "#60ab3c", "#7cc14b"][r], 14 + i * 24.5, 18 + r * 15, 15, 13);
    rect(c, "#3f7d2c", 2, 54, 196, 6);
  });
  S.pine = make(tint, 90, 180, 700, 0.85, (c) => {
    rect(c, "#5f4630", 40, 140, 10, 40);
    for (let i = 0; i < 4; i++) poly(c, i & 1 ? "#2c6b45" : "#37805a", 45, 6 + i * 32, 84 - (3 - i) * 8, 62 + i * 30, 6 + (3 - i) * 8, 62 + i * 30);
  });
  S.hibiscus = make(tint, 120, 80, 640, 0.95, (c) => {
    oval(c, "#2d7a3a", 60, 52, 56, 27);
    oval(c, "#3d934a", 48, 44, 36, 22);
    for (const [x, y] of [[30, 38], [62, 30], [88, 46], [50, 58]]) {
      for (let i = 0; i < 5; i++) oval(c, "#e02f45", x + Math.cos(i * 1.26) * 6, y + Math.sin(i * 1.26) * 6, 5.5);
      oval(c, "#ffd84a", x, y, 2.6);
    }
  });
  S.boat = make(tint, 140, 70, 1100, 0.8, (c) => {
    poly(c, "#d84a35", 4, 40, 136, 30, 116, 64, 24, 64);
    poly(c, "#f5e7b9", 4, 40, 136, 30, 133, 37, 9, 47);
    rect(c, "#2c7f9a", 48, 18, 40, 20);
    rect(c, "#f3f0e4", 44, 14, 48, 5);
  });
  S.gantry = make(tint, 280, 130, 2700, 1, (c) => {
    rect(c, "#9aa3a8", 6, 20, 7, 110); rect(c, "#9aa3a8", 267, 20, 7, 110);
    rect(c, "#9aa3a8", 6, 20, 268, 6);
    rr(c, 50, 4, 180, 54, 5, "#fff");
    rr(c, 52, 6, 176, 50, 4, "#0b6b3f");
    text(c, placeSign, 140, 24, 19, "#fff");
    text(c, "TOL  ↑", 140, 44, 15, "#ffd21f");
  });
  S.toll = make(tint, 320, 130, 3300, 1.1, (c) => {
    poly(c, "#c5432f", 0, 40, 40, 4, 280, 4, 320, 40);
    rect(c, "#f3efe2", 0, 40, 320, 16);
    text(c, "PLAZA TOL", 160, 24, 21, "#fff");
    for (const x of [62, 127, 193, 258]) {
      rect(c, "#f3efe2", x - 7, 56, 14, 74);
      rect(c, "#2d6f94", x - 5, 74, 10, 20);
      for (let i = 0; i < 3; i++) rect(c, "#ffcb1f", x - 7, 102 + i * 10, 14, 5);
    }
    for (const x of [94, 160, 226]) text(c, "↓", x, 49, 15, "#1b9450");
  });
  return S;
}
