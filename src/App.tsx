import { useCallback, useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import { Engine, type Hud, type Input, type Result, type ToastTone } from "./game/engine";
import { LEVELS } from "./game/levels";
import { sound } from "./game/audio";

type Screen = "menu" | "play" | "paused" | "clear" | "over";

const SAVE = "balik-kampung";
interface Save { best: number; open: number; muted: boolean }
function readSave(): Save {
  const d: Save = { best: 0, open: 1, muted: false };
  try {
    return { ...d, ...JSON.parse(localStorage.getItem(SAVE) || "{}") };
  } catch {
    return d;
  }
}

const fmt = (n: number) => n.toLocaleString("en-MY");

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ArrowDown: "brake", KeyS: "brake", ArrowUp: "turbo", KeyW: "turbo", Space: "turbo",
};

function Icon({ d, size = 26 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const I = {
  left: "M15 4 7 12l8 8", right: "m9 4 8 8-8 8", pause: "M8 5v14M16 5v14",
  lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  sound: "M4 9.5v5h4l5 4v-13l-5 4zM17 9a4.5 4.5 0 0 1 0 6", mute: "M4 9.5v5h4l5 4v-13l-5 4zM17 10l4 4M21 10l-4 4",
};

function Panel({ children, label, dim = true }: { children: ReactNode; label: string; dim?: boolean }) {
  return (
    <div role="dialog" aria-label={label} className={`absolute inset-0 flex overflow-y-auto p-4 ${dim ? "bg-tar/60" : ""}`}>
      <div className="drop m-auto w-full max-w-sm">{children}</div>
    </div>
  );
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [screen, setScreen] = useState<Screen>("menu");
  const screenRef = useRef<Screen>("menu");
  screenRef.current = screen;
  const [save, setSave] = useState(readSave);
  const [level, setLevel] = useState(() => Math.min(readSave().open, LEVELS.length) - 1);
  const [loop, setLoop] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [finalScore, setFinal] = useState(0);
  const [record, setRecord] = useState(false);
  const levelRef = useRef(level);
  levelRef.current = level;
  const saveRef = useRef(save);

  // HUD is written straight to the DOM so React never re-renders mid-drive.
  const el = {
    score: useRef<HTMLSpanElement>(null), combo: useRef<HTMLSpanElement>(null), kmh: useRef<HTMLSpanElement>(null),
    turbo: useRef<HTMLDivElement>(null), prog: useRef<HTMLDivElement>(null), lives: useRef<HTMLDivElement>(null), toast: useRef<HTMLDivElement>(null),
  };
  const elRef = useRef(el);

  const persist = useCallback((p: Partial<Save>) => {
    const s = { ...saveRef.current, ...p };
    saveRef.current = s;
    setSave(s);
    try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* private mode */ }
  }, []);

  useEffect(() => {
    const r = elRef.current;
    const put = (n: HTMLElement | null, v: string) => { if (n && n.textContent !== v) n.textContent = v; };
    const noteScore = (s: number) => {
      const isBest = s > saveRef.current.best;
      if (isBest) persist({ best: s });
      return isBest;
    };
    const cb = {
      hud(h: Hud) {
        put(r.score.current, fmt(h.score));
        put(r.kmh.current, String(h.kmh));
        put(r.combo.current, h.combo > 1 ? `x${h.combo}` : "");
        if (r.turbo.current) r.turbo.current.style.transform = `scaleX(${h.turbo / 100})`;
        if (r.prog.current) r.prog.current.style.transform = `scaleX(${h.progress})`;
        const L = r.lives.current;
        if (L && L.dataset.n !== String(h.lives)) {
          L.dataset.n = String(h.lives);
          L.setAttribute("aria-label", `${h.lives} of 3 cars left`);
          [...L.children].forEach((c, i) => ((c as SVGElement).style.opacity = i < h.lives ? "1" : ".25"));
        }
      },
      toast(t: string, tone: ToastTone) {
        const n = r.toast.current;
        if (!n) return;
        n.textContent = t;
        n.style.background = tone === "good" ? "#0b6b3f" : tone === "bad" ? "#c22a20" : "#ffd21f";
        n.style.color = tone === "info" ? "#17191d" : "#fff";
        n.getAnimations?.().forEach((a) => a.cancel());
        n.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none", offset: 0.1 }, { opacity: 1, transform: "none", offset: 0.8 }, { opacity: 0, transform: "none" }], { duration: tone === "info" ? 2200 : 1300 });
      },
      clear(res: Result) {
        const next = levelRef.current + 2;
        if (next > saveRef.current.open && next <= LEVELS.length) persist({ open: next });
        setRecord(noteScore(res.score));
        setResult(res);
        setScreen("clear");
      },
      over(s: number) {
        setRecord(noteScore(s));
        setFinal(s);
        setScreen("over");
      },
    };
    const e = new Engine(canvas.current!, cb);
    engine.current = e;
    sound.muted = saveRef.current.muted;

    const ro = new ResizeObserver(() => e.resize());
    ro.observe(canvas.current!);
    const pause = () => {
      if (e.mode === "play") {
        e.pause(true);
        setScreen("paused");
      }
    };
    const vis = () => { if (document.hidden) pause(); };
    const key = (ev: KeyboardEvent) => {
      const down = ev.type === "keydown";
      if (down && !ev.repeat && (ev.code === "KeyP" || ev.code === "Escape")) {
        if (screenRef.current === "play") pause();
        else if (screenRef.current === "paused") {
          e.pause(false);
          setScreen("play");
        }
        return;
      }
      const k = KEYS[ev.code];
      if (!k) return;
      if (!down) e.input[k] = false;
      else if (e.mode === "play") {
        ev.preventDefault();
        e.input[k] = true;
      }
    };
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    addEventListener("blur", pause);
    document.addEventListener("visibilitychange", vis);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
      removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", vis);
      ro.disconnect();
      e.destroy();
    };
  }, [persist]);

  const begin = (lv: number, score: number, lp: number) => {
    sound.unlock();
    sound.play("click");
    (document.activeElement as HTMLElement | null)?.blur();
    setLevel(lv);
    setLoop(lp);
    setScreen("play");
    engine.current?.start(lv, score, lp);
  };
  const menu = () => {
    engine.current?.demo();
    setLoop(0);
    setScreen("menu");
  };
  const resume = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    engine.current?.pause(false);
    setScreen("play");
  };
  const mute = () => {
    sound.unlock();
    sound.setMuted(!save.muted);
    persist({ muted: !save.muted });
  };

  const L = LEVELS[level];
  const last = level === LEVELS.length - 1;
  const driving = screen === "play" || screen === "paused";
  const rows = result && ([
    ["Distance", result.distance], ["Durian and close passes", result.bonus], ["Time bonus", result.time],
    [`Cars left (${result.lives / 500})`, result.lives], ["Toll reached", result.clear],
  ] as [string, number][]);

  return (
    <main className="game font-sans" onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvas} aria-label="Driving game view" />

      {/* HUD */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 p-3 pt-[max(.75rem,env(safe-area-inset-top))] ${driving ? "" : "invisible"}`}>
        <div className="mx-auto flex max-w-4xl items-start justify-between gap-3">
          <div className="sign min-w-[112px] px-3.5 pt-2.5 pb-1.5 leading-none">
            <span ref={el.score} className="text-2xl font-extrabold tabular-nums">0</span>
            <span ref={el.combo} className="ml-1.5 text-lg font-extrabold text-signal" />
            <div ref={el.lives} role="img" aria-label="3 of 3 cars left" className="mt-1 flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <svg key={i} width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
                  <path fill="#fff" d="M5 1h12l3 6 1 1v5h-3v2h-3v-2H7v2H4v-2H1V8l1-1z" />
                  <path fill="#0b6b3f" d="M6.5 3h9l1.8 4H4.700zM3.500 9h3v2h-3zM15.500 9h3v2h-3z" />
                </svg>
              ))}
            </div>
          </div>
          <div className="max-w-xs flex-1 rounded-lg bg-tar/70 px-3 pt-2 pb-2.5 text-sm font-bold text-white">
            <div className="flex justify-between leading-tight"><span>{L.route}</span><span>Toll</span></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/25"><div ref={el.prog} className="h-full origin-left bg-white" style={{ transform: "scaleX(0)" }} /></div>
            <div className="mt-1.5 leading-tight">Turbo</div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/25"><div ref={el.turbo} className="h-full origin-left bg-signal" /></div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-[62px] rounded-lg bg-tar/70 pt-2 pb-1 text-center leading-none text-white">
              <span ref={el.kmh} className="text-2xl font-extrabold tabular-nums">0</span>
              <div className="text-sm font-semibold">km/h</div>
            </div>
            <button type="button" aria-label="Pause" className="pointer-events-auto grid size-12 place-items-center rounded-lg bg-tar/70 text-white"
              onClick={() => { engine.current?.pause(true); setScreen("paused"); }}>
              <Icon d={I.pause} />
            </button>
          </div>
        </div>
        <div className="mt-3 flex justify-center [@media(max-height:480px)]:justify-start">
          <div ref={el.toast} aria-live="polite" className="rounded-lg px-4 pt-2 pb-1 text-lg font-extrabold opacity-0" />
        </div>
      </div>

      {screen === "play" && <TouchPads input={() => engine.current?.input} />}

      {screen === "menu" && (
        <div className="absolute inset-0 flex overflow-y-auto p-3">
          <div className="sign drop m-auto grid w-full max-w-md gap-4 p-5 landscape:max-w-3xl landscape:grid-cols-[1fr_1.15fr] landscape:gap-6 [@media(max-height:480px)]:py-3">
            <div className="flex flex-col">
              <h1 className="pt-1 text-[clamp(2.4rem,12vw,3.4rem)] leading-[.92] font-black tracking-tight landscape:text-[clamp(2.2rem,6.4vw,3.6rem)]">Balik Kampung</h1>
              <p className="mt-2 text-[17px] leading-snug font-medium">Drive home from Kedah to Terengganu. Dodge the traffic and grab the durian.</p>
              <p className="mt-2 text-[17px] font-bold text-signal">Best score {fmt(save.best)}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" autoFocus className="btn btn-go flex-1" onClick={() => begin(level, 0, 0)}>Start driving</button>
                <button type="button" aria-label={save.muted ? "Turn sound on" : "Turn sound off"} className="btn btn-line !px-3.5 !pt-0" onClick={mute}><Icon d={save.muted ? I.mute : I.sound} /></button>
              </div>
            </div>
            <div>
              <ul className="grid gap-0.5">
                {LEVELS.map((l, i) => {
                  const locked = i >= save.open;
                  const on = i === level;
                  return (
                    <li key={l.name}>
                      <button type="button" disabled={locked} aria-pressed={on} onClick={() => setLevel(i)}
                        className={`flex min-h-11 w-full [@media(max-height:480px)]:min-h-9 items-center gap-3 rounded-lg px-2.5 text-left ${on ? "bg-white text-sign-deep" : locked ? "text-white/70" : "cursor-pointer hover:bg-white/15"}`}>
                        <span className={`w-11 shrink-0 rounded border-2 pt-0.5 text-center text-sm font-extrabold ${on ? "border-sign-deep" : "border-current"}`}>{l.route}</span>
                        <span className="flex-1 pt-0.5 text-[17px] leading-tight font-bold">{l.place}</span>
                        {locked ? <span aria-label="Locked"><Icon d={I.lock} size={19} /></span> : <span className="pt-0.5 text-sm font-semibold">{l.speed} km/h</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="keys-only mt-3 text-[15px] leading-snug">Arrow keys or A and D steer. Up or Space is turbo, Down brakes, P pauses.</p>
              <p className="touch-only mt-3 text-[15px] leading-snug">Your car drives itself forward. Use the buttons to steer, brake and boost.</p>
            </div>
          </div>
        </div>
      )}

      {screen === "paused" && (
        <Panel label="Paused">
          <div className="sign grid gap-3 p-6">
            <h2 className="text-3xl font-black">Paused</h2>
            <p className="text-[17px] leading-snug"><b>{L.place}.</b> {L.tip}</p>
            <button type="button" autoFocus className="btn btn-go" onClick={resume}>Keep driving</button>
            <div className="flex gap-2">
              <button type="button" className="btn btn-line flex-1 !px-2" onClick={menu}>Quit to menu</button>
              <button type="button" aria-label={save.muted ? "Turn sound on" : "Turn sound off"} className="btn btn-line !px-3.5 !pt-0" onClick={mute}><Icon d={save.muted ? I.mute : I.sound} /></button>
            </div>
          </div>
        </Panel>
      )}

      {screen === "clear" && rows && result && (
        <Panel label="Level complete">
          <div className="receipt px-6 pt-6 pb-8">
            <h2 className="text-3xl leading-none font-black">{last ? "Home at last!" : "Toll reached"}</h2>
            <p className="mt-1 text-[17px]">{L.name}, {L.place}</p>
            <dl className="mt-3 border-y-2 border-dashed border-tar/40 py-2 text-[17px]">
              {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 leading-7"><dt>{k}</dt><dd className="font-bold tabular-nums">{fmt(v)}</dd></div>)}
            </dl>
            <div className="mt-2 flex items-baseline justify-between text-2xl font-black"><span>Score</span><span className="tabular-nums">{fmt(result.score)}</span></div>
            {record && <p className="font-bold text-sign">New best score</p>}
            <p className="mt-2 text-[16px] leading-snug">{last ? "Drive it all again with everyone 12% faster?" : <><b>Next: {LEVELS[level + 1].place}.</b> {LEVELS[level + 1].tip}</>}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" autoFocus className="btn btn-go flex-1 !px-3" onClick={() => begin(last ? 0 : level + 1, result.score, last ? loop + 1 : loop)}>{last ? "Go again, faster" : "Next level"}</button>
              <button type="button" className="btn btn-line !px-4" onClick={menu}>Menu</button>
            </div>
          </div>
        </Panel>
      )}

      {screen === "over" && (
        <Panel label="Game over">
          <div className="sign grid gap-2 p-6">
            <h2 className="text-3xl font-black">Car's in the workshop</h2>
            <p className="text-[17px]">You made it as far as {L.place}.</p>
            <p className="text-5xl leading-none font-black tabular-nums">{fmt(finalScore)}</p>
            <p className="font-bold text-signal">{record ? "New best score" : `Best score ${fmt(save.best)}`}</p>
            <button type="button" autoFocus className="btn btn-go mt-2" onClick={() => begin(level, 0, loop)}>Retry this level</button>
            <button type="button" className="btn btn-line" onClick={menu}>Menu</button>
          </div>
        </Panel>
      )}
    </main>
  );
}

function TouchPads({ input }: { input: () => Input | undefined }) {
  const l = useRef<HTMLDivElement>(null);
  const r = useRef<HTMLDivElement>(null);
  const steer = (e: PE<HTMLDivElement>, on: boolean) => {
    const i = input();
    if (!i) return;
    const b = e.currentTarget.getBoundingClientRect();
    const left = e.clientX < b.left + b.width / 2;
    i.left = on && left;
    i.right = on && !left;
    if (l.current) l.current.dataset.on = String(i.left);
    if (r.current) r.current.dataset.on = String(i.right);
  };
  const hold = (k: "brake" | "turbo") => {
    const set = (on: boolean) => (e: PE<HTMLDivElement>) => {
      const i = input();
      if (i) i[k] = on;
      e.currentTarget.dataset.on = String(on);
    };
    return { onPointerDown: set(true), onPointerUp: set(false), onPointerCancel: set(false), onLostPointerCapture: set(false) };
  };
  return (
    <div className="touch-only pointer-events-none absolute inset-x-0 bottom-0 items-end justify-between gap-3 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {/* one pad, so a thumb can slide from left to right without lifting */}
      <div className="pad pointer-events-auto flex h-24 w-[46vw] max-w-[230px] overflow-hidden rounded-2xl" role="group" aria-label="Steering"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); steer(e, true); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) steer(e, true); }}
        onPointerUp={(e) => steer(e, false)} onPointerCancel={(e) => steer(e, false)} onLostPointerCapture={(e) => steer(e, false)}>
        <div ref={l} className="grid flex-1 place-items-center"><Icon d={I.left} size={42} /></div>
        <div className="w-0.5 bg-white/60" />
        <div ref={r} className="grid flex-1 place-items-center"><Icon d={I.right} size={42} /></div>
      </div>
      <div className="flex max-w-[210px] flex-1 justify-end gap-2.5 font-extrabold">
        <div role="button" aria-label="Brake" className="pad pointer-events-auto grid h-20 min-w-0 flex-1 place-items-center self-end rounded-2xl pt-1" {...hold("brake")}>Brake</div>
        <div role="button" aria-label="Turbo" className="pad pointer-events-auto grid h-24 min-w-0 flex-1 place-items-center rounded-2xl pt-1" {...hold("turbo")}>Turbo</div>
      </div>
    </div>
  );
}
