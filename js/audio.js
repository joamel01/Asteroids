/**
 * ASTEROIDS - Web Audio API Synthesizer
 * Genererar alla 8-bitars arkadljudeffekter direkt i webbläsaren utan externa ljudfiler.
 */

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.masterGain = null;
    this.thrustNode = null;
    this.thrustGain = null;
    this.saucerOsc = null;
    this.saucerGain = null;
    this.isThrustPlaying = false;
    this.isSaucerPlaying = false;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn("Web Audio API stöds inte i denna webbläsare", e);
    }
  }

  ensureContext() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.3, this.ctx.currentTime);
    }
    return this.isMuted;
  }

  /**
   * Skapar vitt brus för explosioner och motorljud
   */
  createNoiseBuffer(duration = 1.0) {
    if (!this.ctx) return null;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /**
   * Laserskott (Klassisk snabb frekvenssänkning)
   */
  laser() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    const now = this.ctx.currentTime;

    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Fiendens laserskott (Djupare och vassare ton)
   */
  enemyLaser() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    const now = this.ctx.currentTime;

    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.18);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.18);
  }

  /**
   * Motorbrum (Loopas när spelaren gasar)
   */
  setThrust(active) {
    if (this.isMuted) active = false;
    this.ensureContext();
    if (!this.ctx) return;

    if (active && !this.isThrustPlaying) {
      this.isThrustPlaying = true;
      const noiseBuffer = this.createNoiseBuffer(2.0);
      if (!noiseBuffer) return;

      this.thrustNode = this.ctx.createBufferSource();
      this.thrustNode.buffer = noiseBuffer;
      this.thrustNode.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, this.ctx.currentTime);

      this.thrustGain = this.ctx.createGain();
      this.thrustGain.gain.setValueAtTime(0.01, this.ctx.currentTime);
      this.thrustGain.gain.linearRampToValueAtTime(0.4, this.ctx.currentTime + 0.05);

      this.thrustNode.connect(filter);
      filter.connect(this.thrustGain);
      this.thrustGain.connect(this.masterGain);

      this.thrustNode.start();
    } else if (!active && this.isThrustPlaying) {
      this.isThrustPlaying = false;
      if (this.thrustGain && this.thrustNode) {
        const now = this.ctx.currentTime;
        this.thrustGain.gain.linearRampToValueAtTime(0.01, now + 0.05);
        setTimeout(() => {
          if (this.thrustNode && !this.isThrustPlaying) {
            try { this.thrustNode.stop(); } catch(e){}
            this.thrustNode = null;
          }
        }, 60);
      }
    }
  }

  /**
   * Explosion för asteroider och skepp
   */
  explosion(size = 'large') {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const noiseBuffer = this.createNoiseBuffer(1.2);
    if (!noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    let duration = 0.5;
    let freq = 300;

    if (size === 'large' || size === 'ship') {
      duration = 0.8;
      freq = 220;
      gain.gain.setValueAtTime(0.8, now);
    } else if (size === 'medium') {
      duration = 0.45;
      freq = 450;
      gain.gain.setValueAtTime(0.6, now);
    } else { // small
      duration = 0.25;
      freq = 700;
      gain.gain.setValueAtTime(0.4, now);
    }

    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(40, now + duration);

    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + duration);
  }

  /**
   * Klassisk stigande 'Hjärtpuls' (Thump-Thump) som ökar takten
   */
  heartbeat(beatLow) {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'triangle';
    const freq = beatLow ? 60 : 75; // Skiftande låg bas

    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.12);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * UFO-siren
   */
  setSaucerSound(active, isSmall = false) {
    if (this.isMuted) active = false;
    this.ensureContext();
    if (!this.ctx) return;

    if (active && !this.isSaucerPlaying) {
      this.isSaucerPlaying = true;
      this.saucerOsc = this.ctx.createOscillator();
      this.saucerGain = this.ctx.createGain();

      this.saucerOsc.type = 'sawtooth';
      const baseFreq = isSmall ? 600 : 350;

      // Skapa en LFO för modulerande vibrato
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 5.0; // 5 Hz svängning
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 50;

      lfo.connect(this.saucerOsc.frequency);
      this.saucerOsc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);

      this.saucerGain.gain.setValueAtTime(0.15, this.ctx.currentTime);

      this.saucerOsc.connect(this.saucerGain);
      this.saucerGain.connect(this.masterGain);

      lfo.start();
      this.saucerOsc.start();
      this.saucerOsc._lfo = lfo;
    } else if (!active && this.isSaucerPlaying) {
      this.isSaucerPlaying = false;
      if (this.saucerOsc) {
        try {
          this.saucerOsc.stop();
          if (this.saucerOsc._lfo) this.saucerOsc._lfo.stop();
        } catch(e){}
        this.saucerOsc = null;
      }
    }
  }

  /**
   * Hyperspace teleport-ljud
   */
  hyperspace() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.25);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Power-up upplockad (Uppiggande stigande arpeggio)
   */
  powerUpPickup() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + (idx * 0.05);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.1);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.1);
    });
  }

  /**
   * Smart Bomb / EMP detonationsljud (Djup bas + vitt brus)
   */
  smartBomb() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    // Sub-bas sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.8);

    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.8);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.8);

    // Brus explosion
    this.explosion('large');
  }

  /**
   * Sköld som absorberar en smäll
   */
  shieldHit() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(350, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.2);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  /**
   * Extra liv / Fanfar
   */
  extraLife() {
    if (this.isMuted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startTime = this.ctx.currentTime + (idx * 0.08);

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.12);
    });
  }
}

// Global instans
window.sounds = new SoundSystem();
