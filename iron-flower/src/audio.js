/**
 * 纯 Web Audio API 一次性触发音效引擎（零外部音频文件、零持续循环流、支持左右立体声道定位）
 * - 非遗打铁花：高频千度铁花噼啪爆裂星雨声
 * - 国风烟花：升空呼啸声 + 低频闷雷绽放 + 二次细碎爆裂星雨
 * - 孔明灯：古风五声清脆风铃泛音
 */

class IronFlowerAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.volume = 0.76;
    this.noiseBuffer = null;
    this.lastCrackleAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
      this._buildNoiseBuffer();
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
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.02);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  _ready() {
    return this.enabled && this.ctx && this.ctx.state === 'running';
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _panNode(pan = 0) {
    if (!this.ctx) return this.masterGain;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.88, Math.min(0.88, pan));
      p.connect(this.masterGain);
      return p;
    }
    return this.masterGain;
  }

  /**
   * 非遗打铁花：炽热铁水泼洒 + 细密火星噼啪爆裂声
   */
  playIronSplash(intensity = 0.7, pan = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrackleAt < 0.075) return; // 节流避免连滑爆音
    this.lastCrackleAt = now;

    const out = this._panNode(pan);
    const power = Math.max(0.25, Math.min(1, intensity));

    // 1. 铁水冲刷炽热嘶鸣
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 + power * 1800, now);
    bp.frequency.exponentialRampToValueAtTime(950, now + 0.22);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * power, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.3, 0.26);

    // 2. 清脆火星二次噼啪爆点（2~4颗）
    const pops = 2 + Math.floor(power * 3);
    for (let i = 0; i < pops; i++) {
      const t = now + 0.02 + Math.random() * 0.22;
      const popOsc = this.ctx.createOscillator();
      const popG = this.ctx.createGain();
      popOsc.type = 'triangle';
      const f = 1800 + Math.random() * 2400;
      popOsc.frequency.setValueAtTime(f, t);
      popOsc.frequency.exponentialRampToValueAtTime(320, t + 0.028);
      popG.gain.setValueAtTime(0.09 * power, t);
      popG.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      popOsc.connect(popG);
      popG.connect(out);
      popOsc.start(t);
      popOsc.stop(t + 0.035);
    }
  }

  /**
   * 烟花升空呼啸声
   */
  playRocketLaunch(pan = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.32);
    filter.Q.value = 3.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.2, 0.38);
  }

  /**
   * 烟花空中绽放闷雷 + 漫天星雨声
   */
  playFireworkBurst(pan = 0, big = false) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);

    // 1. 空气震荡低频闷响
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(big ? 132 : 112, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (big ? 0.42 : 0.3));
    subG.gain.setValueAtTime(big ? 0.38 : 0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.46 : 0.33));
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + 0.48);

    // 2. 绽放气浪沙沙星雨
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(big ? 2800 : 2100, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + (big ? 0.72 : 0.52));

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.3 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.76 : 0.56));

    src.connect(lp);
    lp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.1, 0.8);
  }

  /**
   * 放飞孔明灯：温暖古风五声风铃泛音
   */
  playLanternChime(pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);
    // 宫商角徵羽五声音阶
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const baseIdx = Math.floor(Math.random() * 4);
    const notes = [pentatonic[baseIdx], pentatonic[baseIdx + 2]];

    notes.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  /**
   * 轻巧 UI 点击反馈
   */
  playUiTap() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.045);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const audio = new IronFlowerAudio();
