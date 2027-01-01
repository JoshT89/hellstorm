// Real-time procedural Chamber Orchestra / Baroque Concerto synthesizer.
// Build phase plays a polite, refined salon waltz; combat escalates into a
// frantic Vivaldi/Mozart-inspired minor-key string storm with timpani & brass.

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

// Polite 3/4 Viennese Salon Waltz in G Major (16 bars, 3 beats per bar = 48 beats)
const waltzMelody: readonly [beat: number, midi: number, dur: number][] = [
  [0, 71, 1.5], [1.5, 74, 0.5], [2, 79, 1],
  [3, 78, 1.5], [4.5, 76, 0.5], [5, 74, 1],
  [6, 72, 1], [7, 74, 1], [8, 76, 1],
  [9, 74, 2], [11, 71, 1],
  [12, 69, 1.5], [13.5, 71, 0.5], [14, 72, 1],
  [15, 74, 1.5], [16.5, 72, 0.5], [17, 71, 1],
  [18, 69, 1], [19, 71, 1], [20, 67, 1],
  [21, 66, 2], [23, 69, 1],
  // Phrase B — soaring upward waltz
  [24, 74, 1], [25, 79, 1], [26, 83, 1],
  [27, 81, 1.5], [28.5, 79, 0.5], [29, 78, 1],
  [30, 76, 1], [31, 79, 1], [32, 81, 1],
  [33, 79, 2], [35, 74, 1],
  [36, 76, 1.5], [37.5, 74, 0.5], [38, 72, 1],
  [39, 74, 1], [40, 71, 1], [41, 69, 1],
  [42, 67, 1], [43, 69, 0.5], [43.5, 71, 0.5], [44, 72, 1],
  [45, 71, 1.5], [46.5, 69, 0.5], [47, 67, 1]
];

// Bar chords for the waltz (root bass + 2-note oom-pah-pah triad)
const waltzChords: readonly [bass: number, chord: readonly number[]][] = [
  [43, [59, 62, 67]], [43, [59, 62, 66]], [48, [60, 64, 67]], [43, [59, 62, 67]],
  [45, [57, 60, 64]], [38, [57, 62, 66]], [43, [59, 62, 67]], [38, [57, 60, 66]],
  [43, [59, 62, 67]], [38, [57, 62, 66]], [48, [60, 64, 67]], [43, [59, 62, 67]],
  [48, [60, 64, 67]], [43, [59, 62, 67]], [45, [57, 60, 64]], [38, [57, 62, 66]]
];

// Dramatic Baroque Concerto Allegro in D Minor (16 bars in 4/4, 16th-note subdivisions)
// Vivaldi-Storm meets Dies Irae dramatic string ostinato!
const baroqueProgression: readonly [bass: number, arp: readonly number[], melody: readonly number[]][] = [
  // Dm - Bb - Gm - A7 (4 bars)
  [38, [62, 65, 69, 74, 69, 65, 62, 65], [74, 74, 77, 76, 74, 73, 74, 77]],
  [34, [62, 65, 70, 74, 70, 65, 62, 65], [77, 76, 74, 72, 70, 72, 74, 70]],
  [43, [58, 62, 67, 70, 67, 62, 58, 62], [79, 77, 76, 74, 72, 74, 76, 72]],
  [45, [61, 64, 69, 73, 69, 64, 61, 64], [73, 74, 76, 79, 77, 76, 73, 69]],
  // Dm - C - Bb - A7 (climactic descending Baroque sequence)
  [38, [62, 65, 69, 74, 77, 74, 69, 65], [81, 81, 79, 77, 76, 74, 77, 74]],
  [36, [60, 64, 67, 72, 76, 72, 67, 64], [79, 79, 77, 76, 74, 72, 76, 72]],
  [34, [58, 62, 65, 70, 74, 70, 65, 62], [77, 77, 76, 74, 72, 70, 74, 70]],
  [45, [57, 61, 64, 69, 73, 76, 73, 69], [76, 77, 76, 74, 73, 71, 69, 73]],
  // Dramatic Dies Irae homage over urgent basso continuo
  [38, [62, 65, 69, 74, 69, 65, 62, 69], [77, 76, 77, 74, 76, 72, 74, 74]],
  [41, [60, 65, 69, 72, 69, 65, 60, 69], [77, 79, 81, 79, 77, 76, 74, 72]],
  [43, [58, 62, 67, 70, 74, 70, 67, 62], [74, 76, 77, 79, 81, 79, 77, 76]],
  [45, [61, 64, 67, 73, 76, 73, 67, 64], [76, 73, 76, 79, 81, 79, 76, 73]],
  // Finale cadential storm!
  [38, [62, 65, 69, 74, 81, 77, 74, 69], [86, 84, 82, 81, 79, 77, 76, 74]],
  [43, [58, 62, 67, 70, 79, 74, 70, 67], [82, 81, 79, 77, 76, 74, 72, 70]],
  [45, [61, 64, 69, 73, 76, 73, 69, 64], [73, 76, 79, 81, 85, 81, 79, 76]],
  [38, [62, 65, 69, 74, 69, 65, 62, 57], [74, 74, 77, 81, 86, 86, 81, 74]]
];

export class ClassicalOrchestra {
  private bus: GainNode;
  private dry: GainNode;
  private wet: GainNode;
  private timer?: number;
  private active = false;
  private fighting = false;
  private intense = false;
  private nextTime = 0;
  private step = 0;
  private noiseBuf: AudioBuffer;

  constructor(private ctx: AudioContext) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;

    // Warm concert hall EQ & compressor
    const eq = ctx.createBiquadFilter();
    eq.type = 'lowshelf';
    eq.frequency.value = 180;
    eq.gain.value = 2.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;

    this.dry = ctx.createGain();
    this.dry.gain.value = 0.72;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.44;

    const reverb = ctx.createConvolver();
    reverb.buffer = this.makeHallIR(ctx, 2.2, 2.8);

    this.dry.connect(eq);
    this.wet.connect(reverb).connect(eq);
    eq.connect(comp).connect(this.bus).connect(ctx.destination);

    // Pre-generate short noise buffer for timpani attack & bow rosin breath
    this.noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
    const ch = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }

  private makeHallIR(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = buf.getChannelData(c);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = (1 - t) ** decay * Math.min(1, i / (ctx.sampleRate * 0.025));
        const white = (Math.random() * 2 - 1) * env;
        // Soft lowpass for warm wooden symphony hall reflections
        prev = prev * 0.78 + white * 0.22;
        data[i] = prev * 0.65;
      }
    }
    return buf;
  }

  setState(audible: boolean, combat: boolean, intense = false) {
    const now = this.ctx.currentTime;
    const modeChanged = this.fighting !== combat;
    this.fighting = combat;
    this.intense = intense;
    this.bus.gain.setTargetAtTime(audible ? (intense && combat ? 0.42 : 0.34) : 0, now, 0.06);

    if (audible && !this.active) {
      this.active = true;
      this.step = 0;
      this.nextTime = now + 0.06;
      this.timer = window.setInterval(() => this.pump(), 45);
    } else if (!audible && this.active) {
      this.active = false;
      if (this.timer !== undefined) clearInterval(this.timer);
      this.timer = undefined;
    } else if (audible && modeChanged) {
      // Snap cleanly into the new movement on the next downbeat
      this.step = 0;
      this.nextTime = Math.max(this.nextTime, now + 0.04);
    }
  }

  private send(node: AudioNode) {
    node.connect(this.dry);
    node.connect(this.wet);
  }

  private violin(at: number, midi: number, dur: number, vol = 0.14, panVal = -0.25, intense = false) {
    const c = this.ctx;
    const freq = midiHz(midi);
    const panner = c.createStereoPanner();
    panner.pan.setValueAtTime(panVal, at);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(intense ? 3400 : 2300, at);
    filter.Q.value = 1.6;

    const env = c.createGain();
    const atk = intense ? Math.min(0.028, dur * 0.22) : Math.min(0.085, dur * 0.32);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + atk);
    env.gain.setValueAtTime(vol * 0.88, Math.max(at + atk, at + dur * 0.78));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.09);

    // Subtle vibrato LFO for genuine string warmth
    const vib = c.createOscillator();
    const vibGain = c.createGain();
    vib.frequency.value = intense ? 6.1 : 5.2;
    vibGain.gain.value = freq * (intense ? 0.0075 : 0.0055);
    vib.connect(vibGain);

    // Dual detuned string ensemble voices
    for (const detune of [-5.5, 5.5]) {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, at);
      osc.detune.setValueAtTime(detune, at);
      vibGain.connect(osc.frequency);
      osc.connect(filter);
      osc.start(at);
      osc.stop(at + dur + 0.12);
    }
    vib.start(at);
    vib.stop(at + dur + 0.12);

    filter.connect(env).connect(panner);
    this.send(panner);
  }

  private harpsichord(at: number, midi: number, dur: number, vol = 0.09, panVal = 0.28) {
    const c = this.ctx;
    const freq = midiHz(midi);
    const panner = c.createStereoPanner();
    panner.pan.setValueAtTime(panVal, at);

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 3.4), at);
    filter.Q.value = 0.9;

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + 0.004);
    env.gain.exponentialRampToValueAtTime(vol * 0.22, at + Math.min(0.16, dur));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.14);

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, at);
    const overtone = c.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, at);

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(env).connect(panner);
    this.send(panner);

    osc.start(at);
    overtone.start(at);
    osc.stop(at + dur + 0.16);
    overtone.stop(at + dur + 0.16);
  }

  private pizzicato(at: number, midi: number, vol = 0.2, panVal = 0.08) {
    const c = this.ctx;
    const freq = midiHz(midi);
    const panner = c.createStereoPanner();
    panner.pan.setValueAtTime(panVal, at);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.4), at + 0.24);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + 0.007);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);

    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    const sub = c.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, at);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env).connect(panner);
    this.send(panner);

    osc.start(at);
    sub.start(at);
    osc.stop(at + 0.38);
    sub.stop(at + 0.38);
  }

  private timpani(at: number, midi: number, vol = 0.36) {
    const c = this.ctx;
    const freq = midiHz(midi);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.62);

    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.28, at);
    osc.frequency.exponentialRampToValueAtTime(freq, at + 0.055);
    osc.connect(env);

    // Mallet thump transient
    const hit = c.createBufferSource();
    hit.buffer = this.noiseBuf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const nGain = c.createGain();
    nGain.gain.setValueAtTime(vol * 0.45, at);
    nGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
    hit.connect(lp).connect(nGain).connect(this.dry);

    this.send(env);
    osc.start(at);
    osc.stop(at + 0.66);
    hit.start(at);
    hit.stop(at + 0.06);
  }

  private horn(at: number, midi: number, dur: number, vol = 0.11, panVal = 0.35) {
    const c = this.ctx;
    const freq = midiHz(midi);
    const panner = c.createStereoPanner();
    panner.pan.setValueAtTime(panVal, at);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, at);
    filter.frequency.linearRampToValueAtTime(1450, at + dur * 0.38);
    filter.frequency.linearRampToValueAtTime(750, at + dur);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(vol, at + Math.min(0.14, dur * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.14);

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, at);
    osc.connect(filter).connect(env).connect(panner);
    this.send(panner);
    osc.start(at);
    osc.stop(at + dur + 0.18);
  }

  private pump() {
    if (!this.active) return;
    const horizon = this.ctx.currentTime + 0.16;
    while (this.nextTime < horizon) {
      if (this.fighting) this.scheduleBaroque(this.nextTime);
      else this.scheduleWaltz(this.nextTime);
    }
  }

  private scheduleWaltz(at: number) {
    // 144 BPM 3/4 waltz, stepped in eighth-notes (6 steps per bar, 96 steps total)
    const eighth = 60 / 144 / 2;
    const beat = (this.step % 96) / 2;
    const bar = Math.floor(beat / 3);
    const inBar = beat % 3;
    const [bass, chord] = waltzChords[bar];

    // Classic oom-pah-pah accompaniment
    if (inBar === 0) {
      this.pizzicato(at, bass, 0.24, 0.04);
      this.harpsichord(at, bass + 12, eighth * 3, 0.065, 0.24);
    } else if (inBar === 1 || inBar === 2) {
      for (const n of chord) {
        this.pizzicato(at, n, 0.085, inBar === 1 ? -0.18 : 0.22);
        this.harpsichord(at, n + 12, eighth * 1.4, 0.045, 0.3);
      }
    }

    // Soaring salon violin melody
    for (const [startBeat, midi, dur] of waltzMelody) {
      if (Math.abs(startBeat - beat) < 0.01) {
        this.violin(at, midi, dur * eighth * 2, 0.145, -0.22, false);
        if (dur >= 1.5) this.harpsichord(at, midi, eighth * 2, 0.05, 0.26);
      }
    }

    this.step = (this.step + 1) % 96;
    this.nextTime += eighth;
  }

  private scheduleBaroque(at: number) {
    // 148 BPM (escalates to 166 BPM during bosses/low hull/streaks!) 4/4 Baroque Concerto Allegro
    const bpm = this.intense ? 166 : 148;
    const eighth = 60 / bpm / 2;
    const idx = this.step % 128;
    const bar = Math.floor(idx / 8);
    const sub = idx % 8;
    const [bass, arp, melody] = baroqueProgression[bar];

    // Relentless Baroque harpsichord 16th-note storm (two plucks per eighth step!)
    this.harpsichord(at, arp[sub], eighth * 0.9, 0.082, 0.34);
    this.harpsichord(at + eighth * 0.5, arp[(sub + 2) % 8] + 12, eighth * 0.7, 0.058, -0.34);

    // Urgent bowed cello / contrabass motor rhythm
    if (sub % 2 === 0) {
      this.pizzicato(at, bass, this.intense ? 0.3 : 0.26, 0.05);
      this.violin(at, bass + 12, eighth * 1.7, 0.095, 0.25, true);
    }

    // Frantic solo violin storm line
    this.violin(at, melody[sub], eighth * 0.96, this.intense ? 0.165 : 0.145, -0.28, true);

    // Dramatic timpani & French horn brass swells on downbeats & turnarounds
    if (sub === 0) {
      this.timpani(at, bass, this.intense ? 0.44 : 0.36);
      this.horn(at, bass + 24, eighth * 5.5, this.intense ? 0.13 : 0.105, 0.36);
      if (this.intense && bar % 2 === 0) {
        this.horn(at, bass + 12, eighth * 5.5, 0.115, -0.36);
      }
    } else if (this.intense && (sub === 2 || sub === 6)) {
      this.timpani(at, bass + (sub === 6 ? 7 : 0), 0.24);
    } else if (sub === 4 && bar % 2 === 1) {
      this.timpani(at, bass + 7, 0.25);
    } else if (sub === 6 && bar % 4 === 3) {
      // Timpani roll into next phrase!
      this.timpani(at, bass, 0.2);
      this.timpani(at + eighth * 0.5, bass, 0.24);
    }

    this.step = (this.step + 1) % 128;
    this.nextTime += eighth;
  }
}
