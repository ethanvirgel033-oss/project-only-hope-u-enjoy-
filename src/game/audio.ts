import { WeaponId } from './types';

class TacticalAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(1.4);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private createNoiseBuffer(duration: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private ready(): boolean {
    return !!(this.ctx && this.masterGain && this.noiseBuffer && !this.muted && this.ctx.state === 'running');
  }

  public playShot(weapon: WeaponId, distanceAtten = 1, suppressed = false) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const gainScale = Math.max(0.06, Math.min(1, distanceAtten));

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer!;

    const filter = ctx.createBiquadFilter();
    const nGain = ctx.createGain();

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();

    if (suppressed) {
      // Punchy tactical suppressed thwip + muted bolt click
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        weapon === 'ksr50' || weapon === 'dlq33' || weapon === 'dmr14' ? 980 : 1280,
        now,
      );
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      filter.Q.value = 1.6;
      const vol =
        weapon === 'ksr50' || weapon === 'dlq33'
          ? 0.36
          : weapon === 'breach12' || weapon === 'krm262'
          ? 0.44
          : 0.24;
      nGain.gain.setValueAtTime(vol * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'ksr50' || weapon === 'dlq33' ? 0.15 : 0.085));

      osc.type = 'sine';
      osc.frequency.setValueAtTime(weapon === 'ak47x' || weapon === 'mg240' || weapon === 'dlq33' ? 150 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
      oGain.gain.setValueAtTime(0.28 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    } else if (weapon === 'm4v' || weapon === 'm4a1') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(weapon === 'm4a1' ? 1580 : 1450, now);
      filter.Q.value = weapon === 'm4a1' ? 0.65 : 0.7;
      nGain.gain.setValueAtTime((weapon === 'm4a1' ? 0.52 : 0.5) * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weapon === 'm4a1' ? 205 : 190, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.075);
      oGain.gain.setValueAtTime(0.45 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    } else if (weapon === 'ak47x') {
      // Heavy booming 7.62 crack
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.17);
      nGain.gain.setValueAtTime(0.64 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      oGain.gain.setValueAtTime(0.54 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (weapon === 'vx9') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.Q.value = 1.1;
      nGain.gain.setValueAtTime(0.36 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.type = 'square';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.045);
      oGain.gain.setValueAtTime(0.22 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    } else if (weapon === 'mp5k' || weapon === 'mp5') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(weapon === 'mp5' ? 1620 : 1750, now);
      filter.Q.value = 0.88;
      nGain.gain.setValueAtTime((weapon === 'mp5' ? 0.44 : 0.4) * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'mp5' ? 0.095 : 0.088));
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weapon === 'mp5' ? 210 : 225, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.055);
      oGain.gain.setValueAtTime((weapon === 'mp5' ? 0.34 : 0.3) * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    } else if (weapon === 'mg240') {
      // Metallic heavy LMG thump
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2100, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.15);
      nGain.gain.setValueAtTime(0.6 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(132, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.1);
      oGain.gain.setValueAtTime(0.5 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (weapon === 'dmr14') {
      // Sharp crisp marksman snap
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.21);
      filter.Q.value = 0.55;
      nGain.gain.setValueAtTime(0.66 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      oGain.gain.setValueAtTime(0.54 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else if (weapon === 'ksr50' || weapon === 'dlq33') {
      // DLQ-33 has an even deeper thunderous crack!
      const isDlq = weapon === 'dlq33';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isDlq ? 3900 : 3400, now);
      filter.frequency.exponentialRampToValueAtTime(isDlq ? 210 : 260, now + (isDlq ? 0.39 : 0.34));
      nGain.gain.setValueAtTime((isDlq ? 0.88 : 0.75) * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (isDlq ? 0.39 : 0.36));
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isDlq ? 128 : 145, now);
      osc.frequency.exponentialRampToValueAtTime(isDlq ? 28 : 34, now + 0.24);
      oGain.gain.setValueAtTime((isDlq ? 0.74 : 0.62) * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (weapon === 'raygun') {
      // Iconic retro-futuristic plasma "PEW-WUB!"
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.16);
      nGain.gain.setValueAtTime(0.28 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1280, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.17);
      oGain.gain.setValueAtTime(0.46 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    } else if (weapon === 'rayshotgun') {
      // Heavy booming plasma scatter blast
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(360, now + 0.24);
      nGain.gain.setValueAtTime(0.55 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      oGain.gain.setValueAtTime(0.56 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (weapon === 'lasergun') {
      // Crisp high-energy piercing rail zap
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, now);
      nGain.gain.setValueAtTime(0.2 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.085);
      oGain.gain.setValueAtTime(0.38 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else if (weapon === 'deagle') {
      // Heavy .50 AE hand-cannon boom
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3100, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.22);
      nGain.gain.setValueAtTime(0.76 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.16);
      oGain.gain.setValueAtTime(0.62 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    } else if (weapon === 'scar') {
      // Deep chunky .308 battle rifle punch
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2300, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.16);
      nGain.gain.setValueAtTime(0.62 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.11);
      oGain.gain.setValueAtTime(0.55 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (weapon === 'famas') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1680, now);
      filter.Q.value = 0.72;
      nGain.gain.setValueAtTime(0.46 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.065);
      oGain.gain.setValueAtTime(0.38 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    } else if (weapon === 'p90') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2050, now);
      filter.Q.value = 1.05;
      nGain.gain.setValueAtTime(0.38 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
      osc.type = 'square';
      osc.frequency.setValueAtTime(248, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.048);
      oGain.gain.setValueAtTime(0.24 * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    } else {
      // breach12 / krm262 shotgun
      const isKrm = weapon === 'krm262';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isKrm ? 2500 : 2100, now);
      filter.frequency.exponentialRampToValueAtTime(isKrm ? 280 : 340, now + (isKrm ? 0.28 : 0.22));
      nGain.gain.setValueAtTime((isKrm ? 0.9 : 0.8) * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + (isKrm ? 0.29 : 0.24));
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isKrm ? 115 : 130, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.19);
      oGain.gain.setValueAtTime((isKrm ? 0.72 : 0.6) * gainScale, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }

    noise.connect(filter).connect(nGain).connect(this.masterGain!);
    osc.connect(oGain).connect(this.masterGain!);

    noise.start(now);
    noise.stop(now + 0.4);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playHitmarker(kind: 'hit' | 'head' | 'break' | 'kill') {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1850, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.04);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    } else if (kind === 'head') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.setValueAtTime(3100, now + 0.025);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    } else if (kind === 'break') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer!;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 2600;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.35, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      n.connect(f).connect(ng).connect(this.masterGain!);
      n.start(now);
      n.stop(now + 0.14);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.06);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(46, now + 0.15);
      sg.gain.setValueAtTime(0.34, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      sub.connect(sg).connect(this.masterGain!);
      sub.start(now);
      sub.stop(now + 0.17);
    }

    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playReloadClick(stage: 'start' | 'end') {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    if (stage === 'start') {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);
    } else {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(980, now + 0.045);
    }
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playKnifeDraw() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(3400, now + 0.11);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.17);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2200, now);
    f.frequency.exponentialRampToValueAtTime(5200, now + 0.14);
    f.Q.value = 3;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    n.connect(f).connect(ng).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.16);
  }

  public playKnifeSlash() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1400, now);
    f.frequency.exponentialRampToValueAtTime(360, now + 0.14);
    f.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    n.connect(f).connect(ng).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.16);
  }

  public playKnifeHit() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playBlastJump() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.29);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(500, now);
    f.frequency.exponentialRampToValueAtTime(2200, now + 0.26);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    n.connect(f).connect(ng).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.3);
  }

  public playArmorInsert() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.11);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playSlide() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(750, now);
    f.frequency.exponentialRampToValueAtTime(380, now + 0.34);
    f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    n.connect(f).connect(g).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.38);
  }

  public playFootstep(sprint = false) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = sprint ? 620 : 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(sprint ? 0.09 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    n.connect(f).connect(g).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.065);
  }

  public playGrenadeBounce() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.06);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playGrenadeExplosion(distanceAtten = 1) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const a = Math.max(0.18, Math.min(1, distanceAtten));

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1200, now);
    f.frequency.exponentialRampToValueAtTime(95, now + 0.72);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.95 * a, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    n.connect(f).connect(ng).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.8);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    og.gain.setValueAtTime(0.85 * a, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(og).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playFlashbang(distanceAtten = 1, ringStrength = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const a = Math.max(0.15, Math.min(1, distanceAtten));

    // Sharp supersonic stun crack
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer!;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(1100, now);
    f.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.95 * a, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    n.connect(f).connect(ng).connect(this.masterGain!);
    n.start(now);
    n.stop(now + 0.4);

    const punch = ctx.createOscillator();
    const pg = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(340, now);
    punch.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    pg.gain.setValueAtTime(0.55 * a, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    punch.connect(pg).connect(this.masterGain!);
    punch.start(now);
    punch.stop(now + 0.21);

    // Subtle ear-ring sine if player gets mildly flashed
    if (ringStrength > 0.08) {
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(4200, now);
      rg.gain.setValueAtTime(0.09 * Math.min(1, ringStrength), now);
      rg.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
      ring.connect(rg).connect(this.masterGain!);
      ring.start(now);
      ring.stop(now + 1.18);
    }
  }

  public playUavPulse() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);
    osc.frequency.exponentialRampToValueAtTime(1960, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  public playPickup() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.setValueAtTime(1080, now + 0.055);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPlayerHurt() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playMysteryBoxSpin() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const notes = [440, 554, 659, 880, 740, 987, 1174];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playWonderWin() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.56);
    });
  }

  public playZombieGrowl(distanceAtten = 0.6) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const a = Math.max(0.08, Math.min(1, distanceAtten));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
    g.gain.setValueAtTime(0.14 * a, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public playParachuteOpen() {
    if (!this.ready() || !this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(220, now);
    filt.frequency.exponentialRampToValueAtTime(1100, now + 0.08);
    filt.frequency.exponentialRampToValueAtTime(340, now + 0.42);
    filt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    src.connect(filt).connect(g).connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.48);

    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(140, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    tg.gain.setValueAtTime(0.26, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    thump.connect(tg).connect(this.masterGain!);
    thump.start(now);
    thump.stop(now + 0.22);
  }

  public playParachuteCut() {
    if (!this.ready() || !this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(950, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filt).connect(g).connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.17);
  }

  public playPlaneJump() {
    if (!this.ready() || !this.noiseBuffer) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(340, now);
    filt.frequency.exponentialRampToValueAtTime(780, now + 0.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filt).connect(g).connect(this.masterGain!);
    src.start(now);
    src.stop(now + 0.36);
  }

  public playSupplyBoxOpen() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playMantle() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(this.masterGain!);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playGasWarning() {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    [520, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.18;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }
}

export const tacticalAudio = new TacticalAudio();
