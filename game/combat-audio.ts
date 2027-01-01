import bank from "./sfx-index.json";
import { isBoss } from "./data";
import { flight } from "./travel";

export type DemonAction = "spawn" | "skill" | "death";
type Layer = DemonAction | "fire" | "impact";

const cadence = [.045, .105, .14, .09, .09, .13, .1, .071, .15, .19, .089, .075, .085, .13, .18, .14, .16, .1, .18, .11];
const shotGain = [.35, .27, .4, .34, .29, .43, .34, .205, .36, .36, .30, .32, .32, .43, .38, .38, .40, .31, .42, .31];
const hitGain = [.14, .245, .56, 0, .14, 0, .244, 0, .42, .51, 0, .20, .24, .35, .44, .32, .38, .26, 0, .24];

/** One decoded buffer shared by all locally rendered sounds. */
export class CombatAudio {
  private buffer?: AudioBuffer;
  private loading = false;
  private retryAt = 0;
  private pending?: () => void;
  private readonly bus: GainNode;
  private readonly voices = new Set<AudioBufferSourceNode>();
  private readonly last = new Map<string, number>();
  private readonly variants = new Map<string, number>();
  private active = false;

  constructor(private readonly ctx: AudioContext) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.ratio.value = 9;
    limiter.knee.value = 7;
    limiter.attack.value = .002;
    limiter.release.value = .13;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    limiter.connect(this.bus).connect(ctx.destination);
    this.input = limiter;
  }

  private readonly input: DynamicsCompressorNode;

  enable(enabled: boolean) {
    if (this.active === enabled) return;
    this.active = enabled;
    const now = this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(enabled ? .83 : 0, now, .006);
    if (enabled) {
      void this.prepare();
    } else {
      this.pending = undefined;
      this.last.clear();
      for (const source of this.voices) source.stop(now + .025);
    }
  }

  private async prepare() {
    if (this.buffer || this.loading || this.ctx.currentTime < this.retryAt) return;
    this.loading = true;
    try {
      const res = await fetch("/battle.wav");
      if (!res.ok) throw new Error("Missing battle sound bank");
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      if (Math.abs(buffer.duration - bank.frames / bank.rate) > .002) {
        throw new Error("Mismatched battle sounds and cue sheet");
      }
      this.buffer = buffer;
      this.pending?.();
    } catch (error) {
      this.retryAt = this.ctx.currentTime + 5;
      console.warn("Combat effects unavailable", error);
    } finally {
      this.pending = undefined;
      this.loading = false;
    }
  }

  // A selection in the Codex can be the player's first interaction. Only
  // queue the newest sound while the buffer loads, never a backlog of shots.
  private ready(replay: () => void) {
    if (!this.active) return false;
    if (this.buffer) return true;
    this.pending = replay;
    void this.prepare();
    return false;
  }

  private accept(id: string, delay: number) {
    const now = this.ctx.currentTime;
    if (now - (this.last.get(id) ?? -10) < delay) return false;
    this.last.set(id, now);
    return true;
  }

  private play(layer: Layer, kind: number, pan: number, volume: number, rate: number, start: number) {
    const clip = bank[layer][kind];
    if (!this.buffer || !clip?.length) return;
    const id = layer + kind;
    const variation = ((this.variants.get(id) ?? -1) + 1) % (clip.length - 1);
    this.variants.set(id, variation);
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    const crowd = Math.sqrt(1 + this.voices.size * .061);
    gain.gain.value = volume * (.95 + Math.random() * .1) / crowd;
    panner.pan.value = Math.max(-1, Math.min(1, pan)) * .68;
    source.buffer = this.buffer;
    source.playbackRate.value = rate;
    source.connect(gain).connect(panner).connect(this.input);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    source.start(start, clip[1 + variation] / bank.rate, clip[0] / bank.rate);
  }

  weapon = (kind: number, pan: number, level: number, speed = 1, impactPan = pan) => {
    if (!bank.fire[kind] || this.voices.size >= 18) return;
    if (!this.ready(() => this.weapon(kind, pan, level, speed, impactPan))) return;
    if (!this.accept("fire" + kind, cadence[kind])) return;
    const now = this.ctx.currentTime;
    const rate = 1 + (Math.random() - .5) * .095 - (level - 1) * .042;
    this.play("fire", kind, pan, shotGain[kind], rate, now);
    if (hitGain[kind]) {
      // Fast-forward moves the hit earlier without changing its pitch.
      const impactAt = now + flight[kind] / Math.max(1, speed);
      this.play("impact", kind, impactPan, hitGain[kind], rate, impactAt);
    }
  };

  demon = (kind: number, action: DemonAction, pan: number) => {
    // Leave capacity for a boss entrance or a summoning call in crowded waves.
    const boss = isBoss(kind);
    const cap = boss ? 24 : action === "spawn" ? 14 : 20;
    if (!bank[action][kind] || this.voices.size >= cap) return;
    if (!this.ready(() => this.demon(kind, action, pan))) return;
    const delay = action === "death" ? .12 : action === "skill" ? .42 : 1.08;
    if (!this.accept(action + kind, delay)) return;
    const gain = action === "death" ? .36 : action === "skill" ? .3 : .24;
    const rate = 1 + (Math.random() - .5) * (boss ? .075 : .225);
    this.play(action, kind, pan, boss ? .57 : gain, rate, this.ctx.currentTime);
  };
}
