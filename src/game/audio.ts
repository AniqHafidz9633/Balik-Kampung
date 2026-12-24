type Sfx = "pick" | "teh" | "near" | "crash" | "bump" | "saman" | "clear" | "over" | "moo" | "click";

/** Tiny synth: no audio files to download or decode. */
class Sound {
  private ac: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private eng: GainNode | null = null;
  muted = false;

  unlock() {
    try {
      if (!this.ac) {
        this.ac = new AudioContext();
        this.osc = this.ac.createOscillator();
        this.osc.type = "triangle";
        this.eng = this.ac.createGain();
        this.eng.gain.value = 0;
        this.osc.connect(this.eng).connect(this.ac.destination);
        this.osc.start();
      }
      if (this.ac.state === "suspended") void this.ac.resume();
    } catch {
      this.ac = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (m) this.engine(0);
  }

  /** ratio 0 silences the engine */
  engine(ratio: number) {
    if (!this.ac || !this.osc || !this.eng) return;
    const t = this.ac.currentTime;
    this.osc.frequency.setTargetAtTime(48 + ratio * 95, t, 0.08);
    this.eng.gain.setTargetAtTime(this.muted || ratio <= 0 ? 0 : 0.05, t, 0.08);
  }

  private tone(f: number, to: number, at: number, len: number, type: OscillatorType, vol: number) {
    const ac = this.ac!;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + len);
  }

  play(s: Sfx) {
    if (!this.ac || this.muted) return;
    switch (s) {
      case "pick": this.tone(660, 660, 0, 0.08, "square", 0.05); this.tone(990, 990, 0.07, 0.14, "square", 0.05); break;
      case "teh": this.tone(300, 900, 0, 0.3, "triangle", 0.14); break;
      case "near": this.tone(520, 780, 0, 0.1, "triangle", 0.1); break;
      case "crash": this.tone(170, 40, 0, 0.4, "sawtooth", 0.16); this.tone(90, 30, 0.03, 0.5, "square", 0.1); break;
      case "bump": this.tone(120, 50, 0, 0.16, "square", 0.1); break;
      case "saman": this.tone(880, 860, 0, 0.12, "square", 0.05); this.tone(590, 570, 0.13, 0.22, "square", 0.05); break;
      case "moo": this.tone(170, 110, 0, 0.7, "sawtooth", 0.09); break;
      case "clear": [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, i * 0.11, 0.2, "triangle", 0.13)); break;
      case "over": [440, 349, 262].forEach((f, i) => this.tone(f, f * 0.97, i * 0.18, 0.3, "triangle", 0.13)); break;
      case "click": this.tone(420, 420, 0, 0.05, "triangle", 0.08);
    }
  }
}

export const sound = new Sound();
