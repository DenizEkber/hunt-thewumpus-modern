class AudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceNodes: { osc: OscillatorNode, gain: GainNode, lfo?: OscillatorNode }[] = [];
  private rhythmInterval: number | null = null;
  private isMuted: boolean = false;
  private isAmbiencePlaying: boolean = false;

  constructor() {
    try {
      // Defer initialization to first interaction if strict autoplay policy
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
        this.masterGain = this.ctx!.createGain();
        this.masterGain.connect(this.ctx!.destination);
        this.masterGain.gain.value = 0.25; // Lower default volume to prevent clipping
      }
    } catch (e) {
      console.warn("AudioContext not supported");
    }
  }

  public init() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public toggleMute() {
    if (!this.masterGain || !this.ctx) return;
    this.isMuted = !this.isMuted;
    const targetVol = this.isMuted ? 0 : 0.25;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(targetVol, this.ctx.currentTime + 0.1);
  }

  public startAmbience() {
    if (!this.ctx || !this.masterGain || this.isAmbiencePlaying) return;
    
    this.isAmbiencePlaying = true;
    const now = this.ctx.currentTime;

    // --- 1. AURA PAD (Deep Drone) ---
    // Two oscillators slightly detuned for chorus effect
    const freqs = [55, 55.5]; // Low A
    freqs.forEach(f => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        
        // Lowpass filter to make it "dark" and ambient
        const filter = this.ctx!.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 200;

        gain.gain.value = 0;
        gain.gain.linearRampToValueAtTime(0.08, now + 4); // Slow fade in

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain!);
        osc.start();

        this.ambienceNodes.push({ osc, gain });
    });

    // --- 2. ENERGY RHYTHM (Sequencer) ---
    // Simple 16th note pattern
    let step = 0;
    const tempo = 120; // BPM
    const stepTime = (60 / tempo) * 1000 / 4; // 16th notes

    this.rhythmInterval = window.setInterval(() => {
        if (this.isMuted) return;
        
        const time = this.ctx!.currentTime;
        
        // Kick / Bass Pulse on 1, 5, 9, 13 (Quarter notes)
        if (step % 4 === 0) {
            this.playKick(time);
        }

        // Hi-hat / Tick on off-beats
        if (step % 2 !== 0) {
            this.playTick(time);
        }

        // Bass Arp on specific steps
        if ([0, 3, 6, 10, 12].includes(step % 16)) {
           this.playBassNote(time, 110); // A2
        }

        step = (step + 1) % 16;
    }, stepTime);
  }

  public stopAmbience() {
    if (this.rhythmInterval) {
        clearInterval(this.rhythmInterval);
        this.rhythmInterval = null;
    }

    const now = this.ctx?.currentTime || 0;
    this.ambienceNodes.forEach(node => {
        try {
            // Fade out
            node.gain.gain.cancelScheduledValues(now);
            node.gain.gain.setValueAtTime(node.gain.gain.value, now);
            node.gain.gain.linearRampToValueAtTime(0, now + 1);
            node.osc.stop(now + 1);
            setTimeout(() => {
                node.osc.disconnect();
                node.gain.disconnect();
            }, 1100);
        } catch(e) {}
    });
    this.ambienceNodes = [];
    this.isAmbiencePlaying = false;
  }

  // --- SYNTH INSTRUMENTS ---

  private playKick(time: number) {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
      
      gain.gain.setValueAtTime(1.0, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
      
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.5);
  }

  private playTick(time: number) {
      if (!this.ctx || !this.masterGain) return;
      // White noise buffer for hi-hat
      const bufferSize = this.ctx.sampleRate * 0.05; // 50ms
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5000;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.1, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(time);
  }

  private playBassNote(time: number, freq: number) {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(200, time);
      filter.frequency.linearRampToValueAtTime(100, time + 0.1);

      // Envelope to prevent clicking
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.15, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.2);
  }

  private createOscillator(type: OscillatorType, freq: number, duration: number, startTime: number = 0, volume: number = 0.5) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime + startTime;
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    
    // Smooth Envelope
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.02); // 20ms attack
    gain.gain.exponentialRampToValueAtTime(0.01, t + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + duration);
  }

  // --- SFX Presets ---

  public playPing() {
    // Pure sine for UI feedback
    this.createOscillator('sine', 800, 0.1, 0, 0.2);
    this.createOscillator('sine', 1200, 0.2, 0.05, 0.1);
  }

  public playMove() {
    // Low mechanical thud
    this.createOscillator('triangle', 100, 0.2, 0, 0.3);
  }

  public playAlert() {
    if (!this.ctx) return;
    // Two tones for alarm
    this.createOscillator('sawtooth', 600, 0.3, 0, 0.2);
    this.createOscillator('sawtooth', 400, 0.3, 0.3, 0.2);
  }

  public playShoot() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(100, t + 0.2);
    
    // Fast attack to avoid click
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.3, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playExplosion() {
    if (!this.ctx || !this.masterGain) return;
    // White noise explosion
    const bufferSize = this.ctx.sampleRate * 0.5; 
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    filter.frequency.linearRampToValueAtTime(100, this.ctx.currentTime + 0.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.8, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
  }

  public playVictory() {
    const t = 0;
    this.createOscillator('triangle', 440, 0.3, t);
    this.createOscillator('triangle', 554, 0.3, t + 0.1);
    this.createOscillator('triangle', 659, 0.6, t + 0.2);
    this.createOscillator('sine', 880, 1.0, t + 0.3);
  }

  public playError() {
    this.createOscillator('sawtooth', 150, 0.3, 0, 0.3);
  }
  
  public playCombatHit() {
      // Punchy noise
      this.createOscillator('square', 100, 0.1, 0, 0.3);
  }

  public playCombatDodge() {
      // Whoosh
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime;
      
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.linearRampToValueAtTime(600, t + 0.2);
      
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.1);
      gain.gain.linearRampToValueAtTime(0, t + 0.2);
      
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
  }

  public playRoar() {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    
    // Low frequency roar with pitch slide down
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 1.5);
    
    // Flutter
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 15;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 50;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + 1.5);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 1.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start(t);
    osc.stop(t + 1.5);
  }

  public playCharge() {
    this.createOscillator('triangle', 200, 0.5, 0, 0.4);
  }

  public playSlam() {
     if (!this.ctx || !this.masterGain) return;
     const t = this.ctx.currentTime;
     
     // Low impact
     const osc = this.ctx.createOscillator();
     osc.frequency.setValueAtTime(60, t);
     osc.frequency.exponentialRampToValueAtTime(20, t + 0.5);
     
     const gain = this.ctx.createGain();
     gain.gain.setValueAtTime(0, t);
     gain.gain.linearRampToValueAtTime(0.8, t + 0.05);
     gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
     
     osc.connect(gain);
     gain.connect(this.masterGain);
     osc.start(t);
     osc.stop(t + 0.5);
  }
}

export const audioService = new AudioService();