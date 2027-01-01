/**
 * 童趣马林巴 & 彩虹星光 Web Audio 一次性音效引擎
 * - 零外部音频文件、零持续循环音频、零版权风险
 * - 吃星星连续音阶上升（Do Re Mi Fa Sol La Si Do），低龄小朋友超级解压！
 */

const SCALE_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];

class KidArcadeAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.volume = 0.8;
    this.starComboStep = 0;
    this.lastStarAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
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

  _panNode(pan = 0) {
    if (!this.ctx) return this.masterGain;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      p.connect(this.masterGain);
      return p;
    }
    return this.masterGain;
  }

  /**
   * Q 弹跳跃音（一段跳清脆，二段跳更高亮）
   */
  playJump(doubleJump = false, pan = -0.2) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const startF = doubleJump ? 460 : 320;
    const endF = doubleJump ? 920 : 680;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * 吃星环金币：清脆上升马林巴音阶！
   */
  playStarPickup(pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStarAt > 1.2) this.starComboStep = 0;
    this.lastStarAt = now;
    const freq = SCALE_NOTES[this.starComboStep % SCALE_NOTES.length];
    this.starComboStep += 1;

    const out = this._panNode(pan);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * 爸妈架起「星环彩虹桥」：梦幻竖琴上行琶音！
   */
  playBridgeBuild(pan = 0.25) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /**
   * 召唤/弹上「软绵云朵蹦床」：超 Q 弹 Duang 音效！
   */
  playCloudBounce(pan = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(pan);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /**
   * 触发「5C 超充彩虹起飞」大招音效
   */
  playBoost5C() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(0);
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /**
   * 温柔安全云托回音效（绝不吓到低龄宝宝！）
   */
  playGentleRescue() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(0);
    const notes = [392.0, 493.88, 587.33];
    notes.forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  /**
   * 冲线过关盛大欢呼和弦
   */
  playVictory() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const out = this._panNode(0);
    const notes = [
      { f: 523.25, t: 0.0, d: 0.16 },
      { f: 659.25, t: 0.11, d: 0.16 },
      { f: 783.99, t: 0.22, d: 0.18 },
      { f: 1046.5, t: 0.35, d: 0.6 },
      { f: 783.99, t: 0.35, d: 0.6 },
      { f: 659.25, t: 0.35, d: 0.6 },
    ];
    notes.forEach(({ f, t, d }) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.17, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(g);
      g.connect(out);
      osc.start(now + t);
      osc.stop(now + t + d + 0.03);
    });
  }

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

export const audio = new KidArcadeAudio();
