import { LEVELS, type Level } from "./levels";
import { buildSprites, CARS, type Sprite, type SpriteSet } from "./sprites";
import { buildBackdrop, BG_W, BG_H } from "./backdrop";
import { sound } from "./audio";

const SEG = 200;
const PZ = 1000; // distance from camera to the player's car
const KMH = 65; // world units per second for 1 km/h
const LANE = 667;
const LANES = [-LANE, 0, LANE];
const POOL = 48;
const MAX_DRAW = 90;

export type Kind = "vehicle" | "oncoming" | "static" | "pothole" | "durian" | "teh" | "repair";
export type ToastTone = "good" | "bad" | "info";

export interface Hud {
  score: number;
  kmh: number;
  turbo: number;
  progress: number;
  lives: number;
  combo: number;
}
export interface Result {
  distance: number;
  bonus: number;
  time: number;
  lives: number;
  clear: number;
  total: number;
  score: number;
}
export interface Callbacks {
  hud(h: Hud): void;
  toast(text: string, tone: ToastTone): void;
  clear(r: Result): void;
  over(score: number): void;
}

interface Ent {
  on: boolean;
  kind: Kind;
  sprite: Sprite;
  x: number;
  z: number;
  v: number;
  vx: number;
  passed: boolean;
  hit: boolean;
  cow: boolean;
}
interface Prop { s: Sprite; x: number }

export interface Input { left: boolean; right: boolean; brake: boolean; turbo: boolean }

const mix = (a: string, b: string, t: number) => {
  const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const m = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t);
  return `rgb(${m(1)},${m(3)},${m(5)})`;
};

export class Engine {
  readonly input: Input = { left: false, right: false, brake: false, turbo: false };
  mode: "demo" | "play" | "paused" | "done" = "demo";

  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private scale = 1;
  private draw = MAX_DRAW;
  private raf = 0;
  private last = 0;
  private slow = 0;
  private frames = 0;
  private hudT = 0;

  private L: Level = LEVELS[0];
  private spr!: SpriteSet;
  private bg!: HTMLCanvasElement;
  private curve = new Float32Array(0);
  private gy = new Float32Array(0);
  private props: (Prop[] | undefined)[] = [];
  private cams: number[] = [];
  private col: Record<"grass" | "road" | "kerb", string[][]> = { grass: [], road: [], kerb: [] };
  private line: string[] = [];

  private pos = 0;
  private v = 0;
  private px = 0;
  private steer = 0;
  private sky = 0;
  private lift = 0;
  private liftV = 0;
  private shake = 0;
  private safe = 0;
  private time = 0;
  private t = 0;
  private lives = 3;
  private combo = 1;
  private comboT = 0;
  private turbo = 50;
  private boosting = false;
  private score = 0;
  private distScore = 0;
  private bonus = 0;
  private camIdx = 0;
  private camWarned = false;
  private speedMul = 1;

  private nextRow = 0;
  private rows = 0;
  private phase: "traffic" | "rest" | "hazard" = "traffic";
  private nextOncoming = 0;

  private ents: Ent[] = [];
  private head = new Int16Array(MAX_DRAW);
  private next = new Int16Array(POOL);
  private cx = new Float32Array(MAX_DRAW + 1);
  private cy = new Float32Array(MAX_DRAW + 1);
  private sx = new Float32Array(MAX_DRAW + 1);
  private sy = new Float32Array(MAX_DRAW + 1);
  private ss = new Float32Array(MAX_DRAW + 1);

  constructor(private canvas: HTMLCanvasElement, private cb: Callbacks) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.load(0);
    for (let i = 0; i < POOL; i++) {
      this.ents.push({ on: false, kind: "vehicle", sprite: this.spr.bus, x: 0, z: 0, v: 0, vx: 0, passed: false, hit: false, cow: false });
    }
    this.resize();
    this.v = 60 * KMH;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    sound.engine(0);
  }

  resize() {
    const w = this.canvas.clientWidth || 360;
    const h = this.canvas.clientHeight || 640;
    const touch = matchMedia("(any-pointer: coarse)").matches;
    const budget = touch ? 420_000 : 1_000_000;
    const k = Math.min(devicePixelRatio || 1, Math.sqrt(budget / (w * h))) * this.scale;
    this.W = this.canvas.width = Math.max(200, Math.round(w * k));
    this.H = this.canvas.height = Math.max(200, Math.round(h * k));
    if (this.mode === "paused" || this.mode === "done") this.render();
  }

  // ------------------------------------------------------------ setup

  private load(i: number) {
    const L = (this.L = LEVELS[i]);
    this.spr = buildSprites(L.tint, L.place.toUpperCase());
    this.bg = buildBackdrop(L);
    const fade = (cs: string[]) => cs.map((c) => Array.from({ length: MAX_DRAW }, (_, n) => mix(c, L.fog, Math.min(0.94, Math.pow(n / MAX_DRAW, 1.35)))));
    this.col = { grass: fade(L.grass), road: fade(L.road), kerb: fade(L.kerb) };
    this.line = fade(["#f5f3e8"])[0];
    this.buildTrack(L, i);
  }

  private buildTrack(L: Level, seed: number) {
    let r = 7919 * (seed + 3);
    const rnd = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646;
    const N = L.length;
    const total = N + MAX_DRAW + 80;
    this.curve = new Float32Array(total);
    this.gy = new Float32Array(total + 1);
    let i = 0;
    while (i < total) {
      const len = 38 + Math.floor(rnd() * 50);
      const calm = i < 30 || i > N - 90;
      const straight = rnd() < 0.22;
      const cv = calm || straight ? 0 : (rnd() < 0.5 ? -1 : 1) * L.curve * (0.45 + rnd() * 0.55);
      // steer the average height back towards zero
      const dir = this.gy[i] > 1200 ? -1 : this.gy[i] < -1200 ? 1 : rnd() < 0.5 ? -1 : 1;
      const slope = calm ? 0 : dir * L.hill * (0.4 + rnd() * 0.6);
      for (let k = 0; k < len && i < total; k++, i++) {
        const e = Math.sin((k / len) * Math.PI);
        this.curve[i] = cv * e;
        this.gy[i + 1] = this.gy[i] + slope * SEG * e;
      }
    }

    // roadside scenery
    const S = this.spr;
    const sets: Record<Level["theme"], [string, number][]> = {
      paddy: [["coconut", 5], ["banana", 4], ["house", 2], ["hibiscus", 3], ["raintree", 1.5], ["stall", 1], ["mosque", 0.4]],
      highway: [["oilpalm", 9], ["raintree", 2], ["lamp", 2], ["hibiscus", 2]],
      city: [["towerA", 3], ["towerB", 3], ["shoplot", 3], ["lamp", 3], ["raintree", 1], ["mosque", 0.4]],
      bridge: [["lamp", 1]],
      tea: [["tea", 10], ["pine", 3], ["hibiscus", 1], ["stall", 0.7], ["house", 0.5]],
      monsoon: [["coconut", 6], ["house", 2], ["lamp", 3], ["stall", 1], ["banana", 2], ["mosque", 0.4]],
    };
    const set = sets[L.theme];
    const sum = set.reduce((a, b) => a + b[1], 0);
    const pick = () => {
      let t = rnd() * sum;
      for (const [n, w] of set) if ((t -= w) <= 0) return n;
      return set[0][0];
    };
    this.props = new Array(total);
    const add = (at: number, name: string, x: number) => (this.props[at] ??= []).push({ s: S[name], x });
    const bridge = L.theme === "bridge";
    const step = bridge ? 8 : 4;
    for (let k = 4; k < total; k += step) {
      for (const side of [-1, 1]) {
        if (Math.abs(k - N) < 8) continue;
        if (bridge) {
          add(k, "lamp", side * 1230);
          if (rnd() < 0.16) add(k + 2, "boat", side * (2600 + rnd() * 3500));
          continue;
        }
        const name = pick();
        add(k + (side > 0 ? 2 : 0), name, side * (1360 + S[name].w / 2 + (name === "lamp" ? 0 : rnd() * 700)));
      }
      if (!bridge && Math.abs(this.curve[k]) > 1.8 && k % 24 === 4) add(k, "warning", -1420);
    }
    for (const f of [0.3, 0.72]) add(Math.round(N * f), "gantry", 0);
    add(N, "toll", 0);
    this.cams = [];
    for (let k = 0; k < L.cameras; k++) {
      const at = Math.round((N * (k + 0.6)) / (L.cameras + 0.2));
      this.cams.push(at);
      add(at, "camera", -1330);
    }
  }

  start(level: number, score: number, loop: number) {
    this.load(level);
    for (const e of this.ents) e.on = false;
    this.speedMul = 1 + loop * 0.12;
    this.pos = 0;
    this.v = 0;
    this.px = 0;
    this.steer = this.lift = this.liftV = this.shake = this.time = 0;
    this.safe = 2;
    this.lives = 3;
    this.combo = 1;
    this.comboT = 0;
    this.turbo = 50;
    this.score = score;
    this.distScore = this.bonus = 0;
    this.camIdx = 0;
    this.camWarned = false;
    this.phase = "traffic";
    this.rows = 5;
    this.nextRow = 1500;
    this.nextOncoming = 6000;
    this.clearInput();
    this.mode = "play";
    this.hudT = 0;
    this.toast(this.L.twoWay ? "Two-way road: keep left" : "Selamat jalan!", "info");
  }

  demo() {
    if (this.L !== LEVELS[0]) this.load(0);
    for (const e of this.ents) e.on = false;
    this.pos = 0;
    this.px = 0;
    this.steer = this.lift = this.liftV = this.shake = this.safe = 0;
    this.v = 60 * KMH;
    this.boosting = false;
    this.mode = "demo";
    sound.engine(0);
  }

  pause(p: boolean) {
    if (p && this.mode === "play") {
      this.mode = "paused";
      sound.engine(0);
    } else if (!p && this.mode === "paused") {
      this.clearInput();
      this.mode = "play";
    }
  }

  clearInput() {
    this.input.left = this.input.right = this.input.brake = this.input.turbo = false;
  }

  private toast(t: string, tone: ToastTone) {
    this.cb.toast(t, tone);
  }

  // ------------------------------------------------------------ loop

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    this.last = now;
    if (this.mode === "paused" || (this.mode === "done" && this.v < 40)) return;
    const dt = Math.min(0.05, ms / 1000);
    const n = Math.ceil(dt / 0.0175);
    for (let i = 0; i < n; i++) this.update(dt / n);
    this.render();

    // Slow phone? Trade resolution, then view distance, for frame rate.
    if (ms < 200) {
      this.slow += ms;
      if (++this.frames >= 75) {
        if (this.slow / this.frames > 23) {
          if (this.scale > 0.6) {
            this.scale *= 0.82;
            this.resize();
          } else if (this.draw > 60) this.draw -= 15;
        }
        this.slow = this.frames = 0;
      }
    }
  };

  private update(dt: number) {
    const { L, input } = this;
    const N = L.length * SEG;
    this.t += dt;
    const cruise = L.speed * KMH * this.speedMul;
    const playing = this.mode === "play";

    if (this.mode === "done") {
      this.v *= Math.exp(-2.6 * dt);
      this.pos += this.v * dt;
      return;
    }

    // speed
    let target = playing ? cruise : 60 * KMH;
    this.boosting = playing && input.turbo && this.turbo > 0 && !input.brake;
    if (this.boosting) {
      this.turbo = Math.max(0, this.turbo - 30 * dt);
      target *= 1.38;
    }
    const off = Math.abs(this.px) > 1010;
    if (off) target = Math.min(target, cruise * 0.45);
    if (playing && input.brake) target = cruise * 0.28;
    const rate = target > this.v ? cruise * (this.boosting ? 0.95 : 0.5) : cruise * (input.brake ? 1.5 : 0.9);
    this.v += Math.max(-rate * dt, Math.min(rate * dt, target - this.v));
    this.pos += this.v * dt;

    if (!playing) {
      this.px += (-LANE - this.px) * Math.min(1, dt * 2);
      if (this.pos > N - 110 * SEG) this.pos = 0;
      this.scrollSky(dt);
      return;
    }

    // steering
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.steer += (dir - this.steer) * Math.min(1, dt * 11);
    const sp = Math.min(1, this.v / cruise);
    this.px += this.steer * 2150 * Math.min(1, 0.25 + sp) * dt;
    const seg = Math.floor((this.pos + PZ) / SEG);
    this.px -= this.curve[seg] * 72 * sp * sp * dt;
    const lim = L.theme === "bridge" ? 890 : 1330;
    if (Math.abs(this.px) > lim) this.px = Math.sign(this.px) * lim;
    if (off && this.v > 1500) this.shake = Math.max(this.shake, 0.12);
    this.scrollSky(dt);

    this.liftV -= 2600 * dt;
    this.lift += this.liftV * dt;
    if (this.lift < 0) this.lift = this.liftV = 0;
    this.shake = Math.max(0, this.shake - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.time += dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 1;

    const ds = (this.v * dt) / 100;
    this.distScore += ds;
    this.score += ds;

    this.spawn(cruise);
    this.move(dt);
    this.cameras();
    if (this.mode !== "play") return;

    sound.engine(0.15 + (this.v / cruise) * 0.75);
    if ((this.hudT -= dt) <= 0) {
      this.hudT = 0.1;
      this.pushHud();
    }
    if (this.pos + PZ >= N) this.finish();
  }

  private scrollSky(dt: number) {
    const c = this.curve[Math.floor((this.pos + PZ) / SEG)];
    this.sky = (this.sky + c * this.v * dt * 0.0022 + BG_W) % BG_W;
  }

  private pushHud() {
    this.cb.hud({
      score: Math.floor(this.score),
      kmh: Math.round(this.v / KMH),
      turbo: this.turbo,
      progress: Math.min(1, (this.pos + PZ) / (this.L.length * SEG)),
      lives: this.lives,
      combo: this.combo,
    });
  }

  private finish() {
    const par = (this.L.length * SEG) / (this.L.speed * KMH * this.speedMul);
    const clear = 1000 * (LEVELS.indexOf(this.L) + 1);
    const time = Math.max(0, Math.round((par * 1.15 - this.time) * 60));
    const lives = this.lives * 500;
    this.score = Math.floor(this.score) + clear + time + lives;
    this.pushHud();
    this.mode = "done";
    this.boosting = false;
    sound.engine(0);
    sound.play("clear");
    const distance = Math.floor(this.distScore);
    this.cb.clear({ distance, bonus: this.bonus, time, lives, clear, total: distance + this.bonus + time + lives + clear, score: this.score });
  }

  // ------------------------------------------------------------ traffic

  private put(kind: Kind, name: string, x: number, z: number, v: number, vx = 0) {
    const e = this.ents.find((q) => !q.on);
    if (!e) return;
    e.on = true;
    e.kind = kind;
    e.sprite = this.spr[name];
    e.x = x;
    e.z = z;
    e.v = v;
    e.vx = vx;
    e.passed = e.hit = false;
    e.cow = name === "cow";
  }

  private spawn(cruise: number) {
    const L = this.L;
    const D = (MAX_DRAW - 2) * SEG;
    const z = this.pos + D;
    const end = (L.length - 12) * SEG;
    const own = L.twoWay ? 2 : 3;
    const R = Math.random;
    const lane = () => Math.floor(R() * own);

    if (L.twoWay && this.pos > this.nextOncoming && z < end) {
      this.nextOncoming = this.pos + L.gap * (1.1 + R() * 1.3);
      const r = R();
      const n = r < 0.2 ? "busF" : r < 0.4 ? "lorryF" : CARS[Math.floor(R() * CARS.length)] + "F";
      this.put("oncoming", n, LANE, z, -cruise * 0.42);
    }
    if (this.pos < this.nextRow || z > end) return;

    if (this.phase === "traffic") {
      // All traffic in a level shares one speed, so an open lane stays open.
      const v = cruise * 0.5;
      const free = lane();
      const blocked = [0, 1, 2].filter((l) => l < own && l !== free);
      if (own === 3 && R() > L.dense) blocked.splice(Math.floor(R() * 2), 1);
      for (const l of blocked) {
        const r = R();
        const n = r < 0.17 ? "bus" : r < 0.36 ? "lorry" : CARS[Math.floor(R() * CARS.length)];
        this.put("vehicle", n, LANES[l], z + R() * 260, v);
      }
      if (R() < L.dense * 0.55) {
        const side = own === 2 || R() < 0.5 ? -1 : 1;
        this.put("vehicle", R() < 0.5 ? "bikeA" : "bikeB", side * 333, z - L.gap * 0.22, v);
      }
      if (R() < 0.36) for (let i = 0; i < 3; i++) this.put("durian", "durian", LANES[free], z + i * 420, 0);
      else if (R() < 0.14 + L.dense * 0.3) this.put("pothole", "pothole", LANES[lane()], z + 500, 0);
      this.nextRow = this.pos + L.gap * (0.85 + R() * 0.35);
      if (--this.rows <= 0) {
        this.phase = "rest";
        this.rows = 2;
      }
    } else if (this.phase === "rest") {
      // Breather with treats while the traffic ahead clears.
      const l = lane();
      if (this.rows === 2) {
        if (this.lives < 3 && R() < 0.5) this.put("repair", "repair", LANES[l], z, 0);
        else this.put("teh", "teh", LANES[l], z, 0);
      } else for (let i = 0; i < 4; i++) this.put("durian", "durian", LANES[l], z + i * 420, 0);
      this.nextRow = this.pos + D * 0.5;
      if (--this.rows <= 0) {
        this.phase = "hazard";
        this.rows = 1 + Math.floor(R() * 2);
      }
    } else {
      const l = lane();
      const r = R();
      const drift = own === 3 ? (l === 0 ? 55 : l === 2 ? -55 : 0) : 0;
      const animals = L.theme !== "bridge" && L.theme !== "city";
      if (animals && r < 0.42) this.put("static", "cow", LANES[l], z, 0, drift);
      else if (animals && r < 0.6) this.put("static", "lizard", LANES[l], z, 0, drift);
      else this.put("static", "works", LANES[l], z, 0);
      if (own === 3 && L.dense > 0.5) this.put("pothole", "pothole", LANES[(l + 1) % 3], z + 200, 0);
      this.nextRow = this.pos + L.gap * 1.5;
      if (--this.rows <= 0) {
        this.phase = "traffic";
        this.rows = 5 + Math.floor(R() * 4);
      }
    }
  }

  private move(dt: number) {
    const zP = this.pos + PZ;
    for (const e of this.ents) {
      if (!e.on) continue;
      e.z += e.v * dt;
      e.x += e.vx * dt;
      const dz = e.z - zP;
      if (dz < -PZ) {
        e.on = false;
        continue;
      }
      if (e.passed || dz > 200) continue;
      const gap = Math.abs(e.x - this.px) - 170 - e.sprite.w * 0.43;
      if (dz < -120) {
        e.passed = true;
        if (!e.hit && gap < 110 && this.safe <= 0 && (e.kind === "vehicle" || e.kind === "oncoming" || e.kind === "static")) this.nearMiss();
        continue;
      }
      if (gap > 0 || e.hit) continue;
      if (e.kind === "durian" || e.kind === "teh" || e.kind === "repair") {
        e.on = false;
        this.collect(e.kind);
      } else if (e.kind === "pothole") {
        e.hit = true;
        if (this.lift < 20) {
          this.liftV = 620;
          this.v *= 0.72;
          this.shake = 0.25;
          this.combo = 1;
          sound.play("bump");
          this.toast("Pothole!", "bad");
        }
      } else if (this.safe <= 0) {
        this.crash(e);
        if (this.mode !== "play") return;
      }
    }
  }

  private award(pts: number) {
    this.score += pts;
    this.bonus += pts;
  }

  private nearMiss() {
    const pts = 100 * this.combo;
    this.award(pts);
    this.toast(`Close pass +${pts}`, "good");
    this.combo = Math.min(5, this.combo + 1);
    this.comboT = 5;
    this.turbo = Math.min(100, this.turbo + 6);
    sound.play("near");
  }

  private collect(k: "durian" | "teh" | "repair") {
    if (k === "durian") {
      const pts = 50 * this.combo;
      this.award(pts);
      this.toast(`Durian +${pts}`, "good");
      sound.play("pick");
    } else if (k === "teh") {
      this.turbo = Math.min(100, this.turbo + 50);
      this.toast("Teh tarik! Turbo filled", "good");
      sound.play("teh");
    } else {
      this.lives = Math.min(3, this.lives + 1);
      this.toast("Car repaired", "good");
      sound.play("teh");
    }
  }

  private crash(e: Ent) {
    e.hit = true;
    this.lives--;
    this.combo = 1;
    this.v *= 0.22;
    this.shake = 0.5;
    this.safe = 2.4;
    this.liftV = 380;
    if (e.kind === "vehicle" || e.kind === "oncoming") {
      e.vx = (e.x >= this.px ? 1 : -1) * 900;
      e.v = Math.abs(e.v) * 1.1;
    }
    sound.play("crash");
    if (e.cow) sound.play("moo");
    try { navigator.vibrate?.(120); } catch { /* not supported */ }
    this.pushHud();
    if (this.lives <= 0) {
      this.mode = "done";
      this.boosting = false;
      sound.engine(0);
      sound.play("over");
      this.cb.over(Math.floor(this.score));
      return;
    }
    this.toast(e.cow ? "Moo! Mind the cow" : "Crash!", "bad");
  }

  private cameras() {
    const at = this.cams[this.camIdx];
    if (at === undefined) return;
    const d = at * SEG - this.pos - PZ;
    if (!this.camWarned && d < this.v * 2.3) {
      this.camWarned = true;
      this.toast("AES camera: no turbo!", "info");
    }
    if (d <= 0) {
      if (this.boosting) {
        const fine = Math.min(300, this.score);
        this.award(-fine);
        this.toast("Saman! -300", "bad");
        sound.play("saman");
      }
      this.camIdx++;
      this.camWarned = false;
    }
  }

  // ------------------------------------------------------------ drawing

  private quad(x1: number, y1: number, w1: number, x2: number, y2: number, w2: number, fill: string) {
    const c = this.ctx;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(x1 - w1, y1);
    c.lineTo(x1 + w1, y1);
    c.lineTo(x2 + w2, y2);
    c.lineTo(x2 - w2, y2);
    c.fill();
  }

  private render() {
    const { ctx: c, W, H, cx, cy, sx, sy, ss, L } = this;
    const D = this.draw;
    const tall = H > W;
    const hor = Math.round(H * (tall ? 0.36 : 0.42));
    const py = H * (tall ? 0.7 : 0.88);
    const roadPx = tall ? W * 1.15 : Math.min(W * 0.72, H * 1.55);
    const s0 = roadPx / 2000;
    const F = s0 * PZ;
    const camH = (py - hor) / s0;

    const base = Math.floor(this.pos / SEG);
    const pct = this.pos / SEG - base;
    const pSeg = Math.floor(pct + PZ / SEG);
    const pT = pct + PZ / SEG - pSeg;

    // project
    let x = 0;
    let dx = -this.curve[base] * pct;
    for (let n = 0; n <= D; n++) {
      cx[n] = x;
      cy[n] = this.gy[base + n];
      x += dx;
      dx += this.curve[base + n];
    }
    const pcx = cx[pSeg] + (cx[pSeg + 1] - cx[pSeg]) * pT;
    const pcy = cy[pSeg] + (cy[pSeg + 1] - cy[pSeg]) * pT;
    const camX = pcx + this.px * (tall ? 0.62 : 0.75);
    const camY = pcy + camH;
    const jx = this.shake > 0 ? Math.sin(this.t * 90) * this.shake * W * 0.02 : 0;
    const jy = this.shake > 0 ? Math.cos(this.t * 70) * this.shake * H * 0.012 : 0;
    const mx = W / 2 + jx;
    for (let n = 0; n <= D; n++) {
      const z = Math.max(70, (n - pct) * SEG);
      const s = F / z;
      ss[n] = s;
      sx[n] = mx + (cx[n] - camX) * s;
      sy[n] = Math.round(hor + jy - (cy[n] - camY) * s); // whole pixels: no seams
    }

    // sky
    const bh = hor + 8;
    const bw = Math.round((bh * BG_W) / BG_H);
    let bx = -Math.round((this.sky / BG_W) * bw);
    for (; bx < W; bx += bw) if (bx + bw > 0) c.drawImage(this.bg, bx, 0, bw + 1, bh);
    c.fillStyle = L.fog;
    c.fillRect(0, bh, W, H - bh);

    // bucket moving things by segment
    this.head.fill(-1);
    if (this.mode !== "demo") {
      for (let i = 0; i < POOL; i++) {
        const e = this.ents[i];
        if (!e.on) continue;
        const n = Math.floor(e.z / SEG) - base;
        if (n < 1 || n >= D) continue;
        this.next[i] = this.head[n];
        this.head[n] = i;
      }
    }

    const { grass, road, kerb } = this.col;
    for (let n = D - 1; n >= 0; n--) {
      const y1 = sy[n], y2 = sy[n + 1];
      const x1 = sx[n], x2 = sx[n + 1];
      const s1 = ss[n], s2 = ss[n + 1];
      if (y1 > y2 && y2 < H) {
        const at = base + n;
        const b = Math.floor(at / 3) & 1;
        const yy = y2;
        c.fillStyle = grass[b][n];
        c.fillRect(0, yy, W, Math.min(H, y1) - yy + 1);
        this.quad(x1, y1 + 1, 1075 * s1, x2, y2, 1075 * s2, kerb[b][n]);
        this.quad(x1, y1 + 1, 1000 * s1, x2, y2, 1000 * s2, road[b][n]);
        const lc = this.line[n];
        if (n < 60) {
          if (L.twoWay) {
            // solid double line between our side and oncoming traffic
            this.quad(x1 + 316 * s1, y1 + 1, 9 * s1, x2 + 316 * s2, y2, 9 * s2, lc);
            this.quad(x1 + 350 * s1, y1 + 1, 9 * s1, x2 + 350 * s2, y2, 9 * s2, lc);
          }
          if (b) {
            this.quad(x1 - 333 * s1, y1 + 1, 13 * s1, x2 - 333 * s2, y2, 13 * s2, lc);
            if (!L.twoWay) this.quad(x1 + 333 * s1, y1 + 1, 13 * s1, x2 + 333 * s2, y2, 13 * s2, lc);
          }
        }
        if (L.theme === "bridge") {
          for (const side of [-1100, 1100]) {
            c.fillStyle = kerb[1][n];
            c.beginPath();
            c.moveTo(x1 + side * s1, y1 + 1);
            c.lineTo(x2 + side * s2, y2);
            c.lineTo(x2 + side * s2, y2 - 170 * s2);
            c.lineTo(x1 + side * s1, y1 - 170 * s1);
            c.fill();
          }
        }
      }
      const fade = n > D - 12 ? (D - n) / 12 : 1;
      c.globalAlpha = fade;
      const props = this.props[base + n];
      if (props && n > 0) for (const p of props) this.blit(p.s, x1 + p.x * s1, y1, s1);
      for (let i = this.head[n]; i >= 0; i = this.next[i]) {
        const e = this.ents[i];
        const t = e.z / SEG - base - n;
        const z = e.z - this.pos;
        if (z < 260) continue;
        const s = F / z;
        const ex = mx + (cx[n] + (cx[n + 1] - cx[n]) * t + e.x - camX) * s;
        const ey = hor + jy - (cy[n] + (cy[n + 1] - cy[n]) * t - camY) * s;
        const pickup = e.kind === "durian" || e.kind === "teh" || e.kind === "repair";
        const bob = pickup ? 60 + Math.sin(this.t * 5 + e.z) * 22 : e.kind === "pothole" ? -35 : 0;
        this.blit(e.sprite, ex, ey - bob * s, s);
      }
      if (fade < 1) c.globalAlpha = 1;
      if (n === pSeg) this.drawPlayer(mx + (pcx + this.px - camX) * s0, py + jy, s0);
    }

    if (L.theme === "monsoon") {
      c.strokeStyle = "rgba(190,208,255,.4)";
      c.lineWidth = Math.max(1, W / 500);
      c.beginPath();
      const len = H * 0.05;
      for (let i = 0; i < 46; i++) {
        const rx = (i * 137.5 + this.t * 60) % W;
        const ry = (i * 97.3 + this.t * H * (1.7 + (i % 4) * 0.2)) % H;
        c.moveTo(rx, ry);
        c.lineTo(rx - len * 0.2, ry + len);
      }
      c.stroke();
    }
    if (this.boosting) {
      c.strokeStyle = "rgba(255,255,255,.5)";
      c.lineWidth = Math.max(1, W / 320);
      c.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * 0.524 + 0.26;
        const k = ((this.t * 2.6 + i * 0.37) % 1) * 0.5 + 0.42;
        const ca = Math.cos(a) * W * 0.62, sa = Math.sin(a) * H * 0.62;
        c.moveTo(W / 2 + ca * k, hor + sa * k);
        c.lineTo(W / 2 + ca * (k + 0.13), hor + sa * (k + 0.13));
      }
      c.stroke();
    }
  }

  private blit(s: Sprite, x: number, y: number, k: number) {
    const w = s.w * k;
    const h = s.h * k;
    if (w < 1 || x + w / 2 < 0 || x - w / 2 > this.W || y - h > this.H) return;
    this.ctx.drawImage(s.c, x - w / 2, y - h, w, h);
  }

  private drawPlayer(x: number, y: number, k: number) {
    if (this.safe > 0 && this.mode === "play" && this.time > 2 && Math.floor(this.t * 12) & 1) return;
    const c = this.ctx;
    const s = this.input.brake && this.mode === "play" ? this.spr.playerBrake : this.spr.player;
    const w = s.w * k;
    const h = s.h * k;
    const bob = this.v > 500 ? Math.sin(this.t * 34) * 3 * k : 0;
    c.save();
    c.translate(x, y - this.lift * k + bob);
    c.rotate(this.steer * 0.055);
    if (this.boosting) {
      const f = (70 + Math.sin(this.t * 60) * 26) * k;
      for (const o of [-0.27, 0.27]) {
        c.fillStyle = "#ff8a1e";
        c.beginPath(); c.ellipse(w * o, -h * 0.05, f * 0.55, f, 0, 0, 7); c.fill();
        c.fillStyle = "#ffe36b";
        c.beginPath(); c.ellipse(w * o, -h * 0.06, f * 0.28, f * 0.6, 0, 0, 7); c.fill();
      }
    }
    c.drawImage(s.c, -w / 2, -h, w, h);
    c.restore();
  }
}
