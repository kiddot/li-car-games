/**
 * 纯 Web Audio API 程序化立体声效合成引擎
 * 零外部音频文件、零版权风险、支持按冰球 X 坐标实时左右声道定位（适配车内多扬声器）
 */

class NeonAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.volume = 0.78;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
      this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume : 0,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  _createNoiseBuffer() {
    if (!this.ctx) return;
    const length = Math.floor(this.ctx.sampleRate * 0.4);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    this.noiseBuffer = buffer;
  }

  _makePanNode(pan = 0) {
    if (!this.ctx) return this.masterGain;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.masterGain);
      return panner;
    }
    return this.masterGain;
  }

  _ready() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  /**
   * 球拍击球音效（力度越大音调越脆、低频越扎实）
   * @param {number} intensity 0..1
   * @param {number} pan -1..1
   * @param {boolean} isSuper
   */
  playPaddleHit(intensity = 0.5, pan = 0, isSuper = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(pan);
    const power = Math.max(0.18, Math.min(1, intensity));

    // 低频打击体
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isSuper ? 'sawtooth' : 'triangle';
    const baseFreq = 165 + power * 180 + (isSuper ? 95 : 0);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + (isSuper ? 0.16 : 0.095));

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32 * power + (isSuper ? 0.16 : 0), now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSuper ? 0.19 : 0.11));

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isSuper ? 2600 : 1400, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + (isSuper ? 0.2 : 0.12));

    // 清脆霓虹击打泛音
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'sine';
    click.frequency.setValueAtTime(720 + power * 680, now);
    click.frequency.exponentialRampToValueAtTime(280, now + 0.055);
    clickGain.gain.setValueAtTime(0.16 * power, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    click.connect(clickGain);
    clickGain.connect(out);
    click.start(now);
    click.stop(now + 0.065);

    if (isSuper) {
      this._playSuperWhoosh(now, out);
    }
  }

  _playSuperWhoosh(now, out) {
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    filter.Q.value = 2.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(now);
    src.stop(now + 0.25);
  }

  /**
   * 边界弹壁音效
   */
  playWallBounce(intensity = 0.4, pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(pan);
    const power = Math.max(0.12, Math.min(1, intensity));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 + power * 260, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.065);

    gain.gain.setValueAtTime(0.17 * power, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /**
   * 门柱金属撞击声 (CLANG!)
   */
  playPostClang(pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(pan);
    const freqs = [980, 1495, 2210];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.22);
      g.gain.setValueAtTime(0.13 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  /**
   * 护盾弹反音效
   */
  playShieldDeflect(pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(pan);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /**
   * 拾取道具闪烁琶音
   */
  playPowerup(type = 'multiball', pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(pan);
    const notes =
      type === 'freeze'
        ? [880, 1174, 1568]
        : type === 'overdrive'
          ? [440, 659, 880, 1318]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /**
   * 进球爆裂欢呼和弦
   */
  playGoal(scorer = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pan = scorer === 1 ? -0.3 : 0.3;
    const out = this._makePanNode(pan);

    // 能量冲击波低音
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.38);
    subG.gain.setValueAtTime(0.42, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + 0.44);

    // 电子合成器胜利和弦
    const chord = scorer === 1 ? [392.0, 493.88, 587.33, 783.99] : [440.0, 554.37, 659.25, 880.0];
    chord.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  /**
   * 终局夺冠号角
   */
  playVictory() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._makePanNode(0);
    const melody = [
      { f: 523.25, t: 0.0, d: 0.16 },
      { f: 659.25, t: 0.12, d: 0.16 },
      { f: 783.99, t: 0.24, d: 0.18 },
      { f: 1046.5, t: 0.38, d: 0.55 },
      { f: 783.99, t: 0.38, d: 0.55 },
      { f: 659.25, t: 0.38, d: 0.55 },
    ];
    melody.forEach(({ f, t, d }) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.16, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(g);
      g.connect(out);
      osc.start(now + t);
      osc.stop(now + t + d + 0.03);
    });
  }

  /**
   * 轻巧 UI 点击声
   */
  playUiTap() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const audio = new NeonAudioEngine();
