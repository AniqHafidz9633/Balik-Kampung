import type { Level } from "./levels";

export const BG_W = 1024;
export const BG_H = 256;

/** Paints a seamless sky and skyline tile. Its bottom edge sits on the horizon. */
export function buildBackdrop(L: Level): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = BG_W;
  cv.height = BG_H;
  const c = cv.getContext("2d", { alpha: false })!;
  const g = c.createLinearGradient(0, 0, 0, BG_H);
  g.addColorStop(0, L.sky[0]);
  g.addColorStop(1, L.sky[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, BG_W, BG_H);

  const oval = (x: number, y: number, rx: number, ry: number) => {
    for (const o of [-BG_W, 0, BG_W]) {
      c.beginPath();
      c.ellipse(x + o, y, rx, ry, 0, 0, 7);
      c.fill();
    }
  };
  const ridge = (color: string, base: number, a: number, b: number, k: number, ph: number) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, BG_H);
    for (let x = 0; x <= BG_W; x += 8) {
      const t = (x / BG_W) * Math.PI * 2;
      c.lineTo(x, BG_H - base - a * Math.sin(t * k + ph) - b * Math.sin(t * (k * 2 + 1) + ph * 2));
    }
    c.lineTo(BG_W, BG_H);
    c.fill();
  };
  const clouds = (color: string, n: number, y: number) => {
    c.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const x = (i * 397 + 60) % BG_W;
      const yy = y + ((i * 53) % 60);
      const s = 0.7 + ((i * 7) % 5) / 6;
      oval(x, yy, 52 * s, 10 * s);
      oval(x - 14 * s, yy - 8 * s, 24 * s, 13 * s);
      oval(x + 16 * s, yy - 5 * s, 20 * s, 10 * s);
    }
  };
  const R = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, BG_H - y - h, w, h);
  };

  switch (L.theme) {
    case "paddy":
      c.fillStyle = "#fff6c9"; oval(760, 70, 24, 24);
      clouds("rgba(255,255,255,.75)", 6, 50);
      ridge("#9cc9bf", 26, 12, 7, 2, 0.4);
      c.fillStyle = "#6fae95"; // limestone outcrops
      oval(250, 256, 60, 74); oval(310, 256, 46, 48); oval(820, 256, 74, 56);
      ridge("#5fa566", 9, 3, 3, 5, 1);
      break;
    case "highway":
      clouds("rgba(255,255,255,.85)", 7, 40);
      ridge("#8fc0cf", 56, 20, 12, 2, 2);
      ridge("#639fa5", 34, 14, 8, 3, 0.7);
      ridge("#3f8060", 14, 6, 4, 5, 2.4);
      break;
    case "city": {
      c.fillStyle = "#ffd58a"; oval(180, 190, 34, 34);
      clouds("rgba(255,170,140,.35)", 6, 60);
      for (let i = 0; i < 40; i++) R("#8d5a78", i * 26, 0, 24, 24 + ((i * 37) % 48));
      // twin towers and sky bridge
      for (const x of [500, 556]) {
        R("#52406d", x - 15, 0, 30, 116); R("#52406d", x - 11, 116, 22, 24);
        R("#52406d", x - 6, 140, 12, 16); R("#52406d", x - 1.5, 156, 3, 26);
        for (let j = 0; j < 9; j++) R("#ffd89a", x - 11, 12 + j * 12, 22, 2);
      }
      R("#52406d", 512, 66, 32, 6);
      // telecom tower
      R("#5d4774", 750, 0, 8, 128); R("#5d4774", 753, 128, 2, 40);
      c.fillStyle = "#5d4774"; oval(754, 128, 19, 10);
      for (let i = 0; i < 34; i++) {
        const h = 14 + ((i * 29) % 36);
        R("#43355c", i * 31, 0, 28, h);
        for (let j = 0; j < h / 12 - 1; j++) R("#f8c37e", i * 31 + 5 + ((i + j) % 3) * 7, 6 + j * 11, 4, 4);
      }
      break;
    }
    case "bridge":
      c.fillStyle = "#fffbe2"; oval(300, 130, 30, 30);
      clouds("rgba(255,255,255,.8)", 6, 40);
      ridge("#8fc4c0", 14, 34, 10, 1, 4.2);
      ridge("#5ba294", -2, 26, 8, 1, 3.6);
      for (let i = 0; i < 12; i++) R("#eaf3e8", 60 + i * 21, 0, 12, 12 + ((i * 31) % 34));
      for (const x of [640, 760]) { // cable pylons
        R("#f3f0e4", x, 0, 6, 92);
        c.strokeStyle = "rgba(243,240,228,.85)"; c.lineWidth = 1.5;
        for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(x + 3 - k * 10, BG_H - 5); c.lineTo(x + 3, BG_H - 90 + k * 5); c.lineTo(x + 3 + k * 10, BG_H - 5); c.stroke(); }
      }
      R("#f3f0e4", 560, 3, 290, 4);
      break;
    case "tea":
      ridge("#b4d6cb", 74, 24, 12, 2, 1);
      ridge("#8dc09f", 48, 20, 10, 2, 3.6);
      clouds("rgba(255,255,255,.55)", 6, 150);
      ridge("#6aad5c", 20, 12, 6, 3, 0.3);
      break;
    case "monsoon":
      c.fillStyle = "#cfd6f3";
      for (let i = 0; i < 50; i++) c.fillRect((i * 211) % BG_W, (i * 67) % 130, 1.6, 1.6);
      c.fillStyle = "#f4efcf"; oval(330, 66, 20, 20);
      clouds("rgba(20,26,62,.8)", 8, 60);
      ridge("#19224a", 22, 14, 7, 2, 1.4);
      ridge("#131b3b", 8, 5, 4, 5, 0.2);
      for (let i = 0; i < 16; i++) R("#ffcf7a", (i * 83) % BG_W, 4 + (i % 3) * 3, 2, 2);
  }
  return cv;
}
