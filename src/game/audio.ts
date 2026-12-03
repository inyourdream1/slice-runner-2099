// Procedural Web Audio API Synthwave Engine + Hover-Vespa Hum + Preloaded Radio Voice Dispatch
// Zero runtime AI API calls or speechSynthesis.

import type { BossId } from './championship';
import { BossStartTauntSpec, getBossStartTauntSpec } from './bossStartTaunt';
import {
  getDuckedMusicGain,
  getVoiceCommsProfile,
  isGameOverVoiceClip,
  isRivalVoiceClip,
  MUSIC_BASE_GAIN,
  pickRivalVoiceClip,
  RADIO_CLIP_IDS,
  RADIO_CLIP_PATHS,
  RadioClipId,
  RadioVoiceScheduler,
  RivalVoiceCategory,
  VoiceCommsProfile,
} from './radio';
import {
  BOOST_RING_VARIANTS,
  DISTRICT_SHIFT_VARIANTS,
  DUCK_VARIANTS,
  getBossSoundProfile,
  JUMP_VARIANTS,
  LAND_VARIANTS,
  LANE_SWITCH_VARIANTS,
  LAUNCH_RAMP_VARIANTS,
  MUSIC_BAR_PATTERNS,
  NEAR_MISS_VARIANTS,
  pickAntiRepeatIndex,
  RAIL_START_VARIANTS,
  RIVAL_START_VARIANTS,
  RIVAL_WIN_VARIANTS,
  TURBO_PAD_VARIANTS,
} from './soundVariations';

export type { RadioClipId };

function createRadioDistortionCurve(amount = 6): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceInputGain: GainNode | null = null;
  private voiceOutGain: GainNode | null = null;
  private radioBandpassNode: BiquadFilterNode | null = null;
  private radioPresenceNode: BiquadFilterNode | null = null;

  // Continuous rail-grind synth hum
  private grindGain: GainNode | null = null;
  private grindOsc: OscillatorNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;

  // Continuous hover-vespa repulsor turbine hum (warm harmonic core + air resonance)
  private engineGain: GainNode | null = null;
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineOscHarm: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  // Continuous Championship Cup Boss proximity turbine/aura hum
  private bossHumGain: GainNode | null = null;
  private bossHumOscMain: OscillatorNode | null = null;
  private bossHumOscHarm: OscillatorNode | null = null;
  private bossHumFilter: BiquadFilterNode | null = null;
  private activeBossHumType: OscillatorType = 'sawtooth';

  private noiseBuffer: AudioBuffer | null = null;

  // Local pre-generated .wav radio voice buffers (fetched from public/audio/)
  private rawAudioBuffers = new Map<RadioClipId, ArrayBuffer>();
  private decodedVoiceBuffers = new Map<RadioClipId, AudioBuffer>();
  private decodePromises = new Map<RadioClipId, Promise<AudioBuffer | null>>();
  private preloadStarted = false;
  private voiceScheduler = new RadioVoiceScheduler();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeCarrierSource: AudioBufferSourceNode | null = null;
  private activeCarrierGain: GainNode | null = null;
  private radioChorusLfo: OscillatorNode | null = null;
  private activeVoiceId: RadioClipId | null = null;
  private pendingVoiceRequest: {
    id: RadioClipId;
    requestedAtMs: number;
    bypassCooldown?: boolean;
    startDelaySec?: number;
  } | null = null;
  private queuedFollowUpVoice: RadioClipId | null = null;
  private followUpTimer: number | null = null;
  private lastRivalClipByCategory: Record<string, RadioClipId | undefined> = {};
  private lastBoostSfxAt = -Infinity;

  // Championship Cup boss race-start rival taunt tracking (pairs boss intro sting + spoken WAV clip)
  private pendingBossStartTaunt: { bossId: BossId; clipId: RadioClipId; requestedAtMs: number } | null = null;
  private lastBossStartTaunt: BossStartTauntSpec | null = null;

  private isMuted = false;
  private isPaused = false;
  private isRunning = false;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private barIndex = 0;
  private currentIntensity = 0; // 0 = title ambient, 1 = active gameplay, 1.5 = boost

  // Anti-repeat SFX variation cursors
  private lastVariantBySfx: Record<string, number> = {};

  private nextVariantIndex(key: string, count: number): number {
    const prev = this.lastVariantBySfx[key] ?? -1;
    const next = pickAntiRepeatIndex(count, prev);
    this.lastVariantBySfx[key] = next;
    return next;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private fetchPromises = new Map<RadioClipId, Promise<ArrayBuffer | null>>();

  /**
   * Preloads all 16 radio .wav voice clips (HQ dispatcher + rival courier) on startup.
   * Fails gracefully if any file is missing or cannot be decoded.
   */
  public preloadRadioClips(): void {
    if (this.preloadStarted || typeof window === 'undefined' || typeof fetch === 'undefined') {
      return;
    }
    this.preloadStarted = true;

    for (const id of RADIO_CLIP_IDS) {
      void this.fetchRadioClip(id);
    }
  }

  private fetchRadioClip(id: RadioClipId): Promise<ArrayBuffer | null> {
    if (this.rawAudioBuffers.has(id)) {
      return Promise.resolve(this.rawAudioBuffers.get(id) ?? null);
    }
    const inflight = this.fetchPromises.get(id);
    if (inflight) return inflight;
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve(null);
    }

    const url = RADIO_CLIP_PATHS[id];
    const req = fetch(url)
      .then(async (res) => {
        if (!res.ok) return null;
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        // Guard against Vite SPA fallback returning index.html with 200 OK for missing files
        if (contentType.includes('text/html')) return null;
        const arrayBuf = await res.arrayBuffer();
        if (arrayBuf.byteLength < 44) return null;
        // Validate RIFF/WAVE header so corrupt/non-wav files fail silently
        const header = new Uint8Array(arrayBuf, 0, 4);
        const isRiff =
          header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46;
        if (!isRiff) return null;
        this.rawAudioBuffers.set(id, arrayBuf);
        if (this.ctx) {
          void this.decodeClipIfReady(id);
        }
        return arrayBuf;
      })
      .catch(() => null)
      .finally(() => {
        this.fetchPromises.delete(id);
      });

    this.fetchPromises.set(id, req);
    return req;
  }

  private decodeClipIfReady(id: RadioClipId): Promise<AudioBuffer | null> {
    const existing = this.decodedVoiceBuffers.get(id);
    if (existing) return Promise.resolve(existing);

    const inflight = this.decodePromises.get(id);
    if (inflight) return inflight;

    const raw = this.rawAudioBuffers.get(id);
    if (!this.ctx || !raw) return Promise.resolve(null);

    const ctx = this.ctx;
    const p = ctx
      .decodeAudioData(raw.slice(0))
      .then((audioBuf) => {
        this.decodedVoiceBuffers.set(id, audioBuf);
        this.decodePromises.delete(id);
        // If this clip was just requested (e.g., start.wav on Shift Start), fire it now
        if (
          this.pendingVoiceRequest &&
          this.pendingVoiceRequest.id === id &&
          performance.now() - this.pendingVoiceRequest.requestedAtMs < 2500
        ) {
          const bypass = this.pendingVoiceRequest.bypassCooldown ?? false;
          const startDelaySec = this.pendingVoiceRequest.startDelaySec;
          this.pendingVoiceRequest = null;
          this.playVoice(id, bypass, startDelaySec);
        }
        return audioBuf;
      })
      .catch(() => {
        this.decodePromises.delete(id);
        return null;
      });

    this.decodePromises.set(id, p);
    return p;
  }

  private decodeAllFetchedClips(): void {
    for (const id of RADIO_CLIP_IDS) {
      if (this.rawAudioBuffers.has(id) && !this.decodedVoiceBuffers.has(id)) {
        void this.decodeClipIfReady(id);
      }
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.preloadStarted) {
      this.preloadRadioClips();
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = MUSIC_BASE_GAIN;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.68;
      this.sfxGain.connect(this.masterGain);

      // Stylized Cyberpunk Helmet-Comms Voice Chain:
      // Removes dry close-mic human warmth (highpass 520Hz) -> 1400Hz helmet-radio bandpass ->
      // digital comms grit shaper -> tight metallic helmet slapback echo -> compressor -> balanced mix
      this.voiceInputGain = this.ctx.createGain();
      this.voiceInputGain.gain.value = 1.0;

      const radioHighpass = this.ctx.createBiquadFilter();
      radioHighpass.type = 'highpass';
      radioHighpass.frequency.value = 340;
      radioHighpass.Q.value = 0.75;

      const radioBandpass = this.ctx.createBiquadFilter();
      radioBandpass.type = 'bandpass';
      radioBandpass.frequency.value = 1400;
      radioBandpass.Q.value = 1.0;
      this.radioBandpassNode = radioBandpass;

      const radioLowpass = this.ctx.createBiquadFilter();
      radioLowpass.type = 'lowpass';
      radioLowpass.frequency.value = 3900;
      radioLowpass.Q.value = 1.1;

      const radioPresence = this.ctx.createBiquadFilter();
      radioPresence.type = 'peaking';
      radioPresence.frequency.value = 2150;
      radioPresence.Q.value = 1.3;
      radioPresence.gain.value = 4.5;
      this.radioPresenceNode = radioPresence;

      const radioShaper = this.ctx.createWaveShaper();
      radioShaper.curve = createRadioDistortionCurve(7);
      radioShaper.oversample = '2x';

      // Subtle futuristic helmet-visor metallic slapback (19ms + 41ms filtered reflections + holographic chorus)
      const slapDelayA = this.ctx.createDelay(0.1);
      slapDelayA.delayTime.value = 0.019;
      const slapDelayB = this.ctx.createDelay(0.1);
      slapDelayB.delayTime.value = 0.041;

      this.radioChorusLfo = this.ctx.createOscillator();
      this.radioChorusLfo.type = 'sine';
      this.radioChorusLfo.frequency.value = 5.2;
      const chorusDepth = this.ctx.createGain();
      chorusDepth.gain.value = 0.0006;
      this.radioChorusLfo.connect(chorusDepth);
      chorusDepth.connect(slapDelayA.delayTime);
      this.radioChorusLfo.start();

      const slapFilter = this.ctx.createBiquadFilter();
      slapFilter.type = 'bandpass';
      slapFilter.frequency.value = 1900;
      slapFilter.Q.value = 1.4;

      const slapWetGain = this.ctx.createGain();
      slapWetGain.gain.value = 0.14;

      const radioSum = this.ctx.createGain();
      radioSum.gain.value = 1.0;

      const radioCompressor = this.ctx.createDynamicsCompressor();
      radioCompressor.threshold.value = -18;
      radioCompressor.knee.value = 10;
      radioCompressor.ratio.value = 4.5;
      radioCompressor.attack.value = 0.003;
      radioCompressor.release.value = 0.09;

      this.voiceOutGain = this.ctx.createGain();
      this.voiceOutGain.gain.value = 1.65;

      this.voiceInputGain.connect(radioHighpass);
      radioHighpass.connect(radioBandpass);
      radioBandpass.connect(radioLowpass);
      radioLowpass.connect(radioPresence);
      radioPresence.connect(radioShaper);

      // Dry comms path + metallic helmet reflection taps
      radioShaper.connect(radioSum);
      radioShaper.connect(slapDelayA);
      radioShaper.connect(slapDelayB);
      slapDelayA.connect(slapFilter);
      slapDelayB.connect(slapFilter);
      slapFilter.connect(slapWetGain);
      slapWetGain.connect(radioSum);

      radioSum.connect(radioCompressor);
      radioCompressor.connect(this.voiceOutGain);
      this.voiceOutGain.connect(this.masterGain);

      // Shared white noise buffer for snares, air-whooshes, rail sizzle, crash, and radio static
      const sampleRate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 1.5, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Sleek Sci-Fi Hover-Vespa Repulsor Turbine Hum (warm triangle + octave harmonic + detuned air shimmer)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 1.6;

      this.engineOscMain = this.ctx.createOscillator();
      this.engineOscMain.type = 'triangle';
      this.engineOscMain.frequency.value = 84;

      this.engineOscSub = this.ctx.createOscillator();
      this.engineOscSub.type = 'sine';
      this.engineOscSub.frequency.value = 42;

      this.engineOscHarm = this.ctx.createOscillator();
      this.engineOscHarm.type = 'sine';
      this.engineOscHarm.frequency.value = 169;

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.65;

      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.24;

      this.engineOscMain.connect(this.engineFilter);
      this.engineOscSub.connect(subGain);
      subGain.connect(this.engineFilter);
      this.engineOscHarm.connect(harmGain);
      harmGain.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOscMain.start();
      this.engineOscSub.start();
      this.engineOscHarm.start();

      // Continuous neon rail grind electric shimmer
      this.grindGain = this.ctx.createGain();
      this.grindGain.gain.value = 0;
      this.grindFilter = this.ctx.createBiquadFilter();
      this.grindFilter.type = 'bandpass';
      this.grindFilter.frequency.value = 1350;
      this.grindFilter.Q.value = 3.6;
      this.grindOsc = this.ctx.createOscillator();
      this.grindOsc.type = 'sawtooth';
      this.grindOsc.frequency.value = 240;
      this.grindOsc.connect(this.grindFilter);
      this.grindFilter.connect(this.grindGain);
      this.grindGain.connect(this.sfxGain);
      this.grindOsc.start();

      // Championship Cup Boss proximity turbine/aura hum
      this.bossHumGain = this.ctx.createGain();
      this.bossHumGain.gain.value = 0;
      this.bossHumFilter = this.ctx.createBiquadFilter();
      this.bossHumFilter.type = 'lowpass';
      this.bossHumFilter.frequency.value = 1200;
      this.bossHumFilter.Q.value = 2.4;
      this.bossHumOscMain = this.ctx.createOscillator();
      this.bossHumOscMain.type = 'sawtooth';
      this.bossHumOscMain.frequency.value = 140;
      this.bossHumOscHarm = this.ctx.createOscillator();
      this.bossHumOscHarm.type = 'sine';
      this.bossHumOscHarm.frequency.value = 280;
      const bossHarmGain = this.ctx.createGain();
      bossHarmGain.gain.value = 0.35;
      this.bossHumOscMain.connect(this.bossHumFilter);
      this.bossHumOscHarm.connect(bossHarmGain);
      bossHarmGain.connect(this.bossHumFilter);
      this.bossHumFilter.connect(this.bossHumGain);
      this.bossHumGain.connect(this.sfxGain);
      this.bossHumOscMain.start();
      this.bossHumOscHarm.start();

      this.startSequencer();
      this.decodeAllFetchedClips();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      const ctx = this.ctx;
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx !== ctx || this.isMuted) return;
          if (
            this.pendingBossStartTaunt &&
            performance.now() - this.pendingBossStartTaunt.requestedAtMs < 5000
          ) {
            const { bossId, clipId } = this.pendingBossStartTaunt;
            this.pendingBossStartTaunt = null;
            this.fireBossStartTauntAudio(bossId, clipId);
          }
        })
        .catch(() => {});
    }
  }

  private setMusicDucked(ducked: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const target = getDuckedMusicGain(ducked);
    const tau = ducked ? 0.05 : 0.14;
    this.musicGain.gain.setTargetAtTime(target, now, tau);
  }

  private playWalkieStaticClick(
    atTime: number,
    edge: 'open' | 'close',
    profile?: VoiceCommsProfile,
  ): void {
    if (!this.ctx || !this.voiceOutGain || !this.noiseBuffer) return;

    const jitter = 0.94 + Math.random() * 0.12;
    // Crisp filtered squelch burst (walkie-talkie gate click)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const baseStaticFreq = profile ? profile.carrierFreq : edge === 'open' ? 2450 : 1850;
    bp.frequency.value = baseStaticFreq * jitter;
    bp.Q.value = 2.4;

    const env = this.ctx.createGain();
    const dur = edge === 'open' ? 0.042 : 0.05;
    env.gain.setValueAtTime(0.001, atTime);
    env.gain.linearRampToValueAtTime(0.16, atTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, atTime + dur);

    noise.connect(bp);
    bp.connect(env);
    env.connect(this.voiceOutGain);
    noise.start(atTime);
    noise.stop(atTime + dur + 0.01);

    // Cyberpunk Arcade Dual-Tone Comms Roger Beep (unique frequency pair per speaker/boss)
    const noteScale = Math.random() < 0.5 ? 1 : 1.035;
    const rawNotes = profile
      ? edge === 'open'
        ? profile.openBeepNotes
        : profile.closeBeepNotes
      : edge === 'open'
        ? ([1174.66, 1760.0] as const)
        : ([1318.51, 880.0] as const);
    const notes = [rawNotes[0] * noteScale, rawNotes[1] * noteScale];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.voiceOutGain) return;
      const t0 = atTime + idx * 0.028;
      const chirp = this.ctx.createOscillator();
      const chirpEnv = this.ctx.createGain();
      chirp.type = 'triangle';
      chirp.frequency.setValueAtTime(freq, t0);
      chirpEnv.gain.setValueAtTime(0.001, t0);
      chirpEnv.gain.linearRampToValueAtTime(0.085, t0 + 0.004);
      chirpEnv.gain.exponentialRampToValueAtTime(0.001, t0 + 0.036);
      chirp.connect(chirpEnv);
      chirpEnv.connect(this.voiceOutGain);
      chirp.start(t0);
      chirp.stop(t0 + 0.042);
    });
  }

  private startRadioCarrierBed(atTime: number, carrierFreq = 1850): void {
    this.stopRadioCarrierBed();
    if (!this.ctx || !this.voiceOutGain || !this.noiseBuffer) return;

    const carrier = this.ctx.createBufferSource();
    carrier.buffer = this.noiseBuffer;
    carrier.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = carrierFreq;
    bp.Q.value = 1.8;

    const bedGain = this.ctx.createGain();
    bedGain.gain.setValueAtTime(0.001, atTime);
    bedGain.gain.linearRampToValueAtTime(0.022, atTime + 0.03);

    carrier.connect(bp);
    bp.connect(bedGain);
    bedGain.connect(this.voiceOutGain);
    carrier.start(atTime);

    this.activeCarrierSource = carrier;
    this.activeCarrierGain = bedGain;
  }

  private stopRadioCarrierBed(): void {
    if (this.activeCarrierSource) {
      try {
        if (this.ctx && this.activeCarrierGain) {
          const now = this.ctx.currentTime;
          this.activeCarrierGain.gain.cancelScheduledValues(now);
          this.activeCarrierGain.gain.setTargetAtTime(0.0001, now, 0.015);
        }
        this.activeCarrierSource.stop((this.ctx?.currentTime ?? 0) + 0.04);
      } catch {
        // Ignore already-stopped carrier
      }
      this.activeCarrierSource = null;
      this.activeCarrierGain = null;
    }
  }

  /**
   * Plays a randomized non-repeating rival or boss voice snippet (trash talk, victory taunt, or
   * defeat reaction). When `bossId` is passed, routes to that boss's dedicated voice pool and DSP
   * comms profile. When `queueAfterActive` is true and an HQ callout is active, chains cleanly.
   */
  public playRivalVoice(
    category: RivalVoiceCategory,
    options?: { queueAfterActive?: boolean; bossId?: BossId | null },
  ): RadioClipId {
    const scopeKey = `${options?.bossId ?? 'rival'}:${category}`;
    const prev = this.lastRivalClipByCategory[scopeKey] ?? null;
    const clipId = pickRivalVoiceClip(category, prev, Math.random, options?.bossId);
    this.lastRivalClipByCategory[scopeKey] = clipId;

    if (
      options?.queueAfterActive &&
      (this.activeVoiceSource !== null || this.pendingVoiceRequest !== null)
    ) {
      this.queuedFollowUpVoice = clipId;
      return clipId;
    }

    this.playVoice(clipId);
    return clipId;
  }

  /**
   * Plays a radio dispatch .wav clip through the stylized cyberpunk helmet-radio DSP chain
   * (highpass + 1400Hz bandpass + slapback + carrier static + roger beeps), enforcing 2.5s
   * cooldown (bypassed on end-of-run/rival-outcome clips or queued follow-ups) and ~40% music ducking.
   */
  public playVoice(id: RadioClipId, bypassCooldown = false, startDelaySec = 0.015): void {
    if (!this.ctx || !this.voiceInputGain || this.isMuted) return;

    const nowSec = performance.now() / 1000;
    const isPlaying = this.activeVoiceSource !== null;

    if (!bypassCooldown && !this.voiceScheduler.canPlay(id, nowSec, isPlaying)) {
      return;
    }

    const buffer = this.decodedVoiceBuffers.get(id);
    if (!buffer) {
      // Queue request even if fetch or decodeAudioData is still in-flight (e.g., fast Shift Start click)
      this.pendingVoiceRequest = {
        id,
        requestedAtMs: performance.now(),
        bypassCooldown,
        startDelaySec,
      };
      if (!this.preloadStarted) {
        this.preloadRadioClips();
      }
      if (this.rawAudioBuffers.has(id)) {
        void this.decodeClipIfReady(id);
      } else {
        void this.fetchRadioClip(id);
      }
      return;
    }

    if (this.ctx.state === 'suspended') {
      const ctx = this.ctx;
      void ctx
        .resume()
        .then(() => {
          if (this.ctx === ctx && !this.isMuted) {
            this.scheduleVoicePlayback(
              id,
              buffer,
              performance.now() / 1000,
              bypassCooldown,
              startDelaySec,
            );
          }
        })
        .catch(() => {});
      return;
    }

    this.scheduleVoicePlayback(id, buffer, nowSec, bypassCooldown, startDelaySec);
  }

  private clearFollowUpVoice(): void {
    this.queuedFollowUpVoice = null;
    if (this.followUpTimer !== null) {
      window.clearTimeout(this.followUpTimer);
      this.followUpTimer = null;
    }
  }

  private scheduleVoicePlayback(
    id: RadioClipId,
    buffer: AudioBuffer,
    nowSec: number,
    bypassCooldown = false,
    startDelaySec = 0.015,
  ): void {
    if (!this.ctx || !this.voiceInputGain || this.isMuted) return;

    const isPriority = bypassCooldown || isGameOverVoiceClip(id);
    const isPlaying = this.activeVoiceSource !== null;
    if (!bypassCooldown && !this.voiceScheduler.canPlay(id, nowSec, isPlaying)) {
      return;
    }

    // If a priority clip arrives while another callout is playing, interrupt the active callout cleanly
    if (isPriority && this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.stopRadioCarrierBed();
      this.activeVoiceSource = null;
      this.activeVoiceId = null;
    }

    if (this.followUpTimer !== null) {
      window.clearTimeout(this.followUpTimer);
      this.followUpTimer = null;
    }

    const startTime = this.ctx.currentTime + Math.max(0.015, startDelaySec);
    const commsProfile = getVoiceCommsProfile(id);
    if (this.radioBandpassNode) {
      this.radioBandpassNode.frequency.setTargetAtTime(commsProfile.bandpassFreq, startTime, 0.01);
      this.radioBandpassNode.Q.setTargetAtTime(commsProfile.bandpassQ, startTime, 0.01);
    }
    if (this.radioPresenceNode) {
      this.radioPresenceNode.frequency.setTargetAtTime(commsProfile.presenceFreq, startTime, 0.01);
    }

    this.voiceScheduler.markPlayed(nowSec, id);
    this.setMusicDucked(true);
    this.playWalkieStaticClick(startTime, 'open', commsProfile);
    this.startRadioCarrierBed(startTime + 0.02, commsProfile.carrierFreq);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = commsProfile.playbackRate;

    // Rival and boss voice lines are mastered softer than HQ clips; compensate so speech cuts through music
    const clipGain = this.ctx.createGain();
    clipGain.gain.value = isRivalVoiceClip(id) ? 1.65 : 1.0;
    src.connect(clipGain);
    clipGain.connect(this.voiceInputGain);

    this.activeVoiceSource = src;
    this.activeVoiceId = id;

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
        this.activeVoiceId = null;
        this.stopRadioCarrierBed();
        if (this.ctx && !this.isMuted) {
          this.playWalkieStaticClick(this.ctx.currentTime, 'close', commsProfile);
        }
        if (this.queuedFollowUpVoice && this.ctx && !this.isMuted) {
          const nextClip = this.queuedFollowUpVoice;
          this.queuedFollowUpVoice = null;
          this.followUpTimer = window.setTimeout(() => {
            this.followUpTimer = null;
            if (this.ctx && !this.isMuted) {
              this.playVoice(nextClip, true);
            }
          }, 160);
        } else {
          this.setMusicDucked(false);
        }
      }
    };

    try {
      src.start(startTime + 0.045);
    } catch {
      this.stopRadioCarrierBed();
      this.activeVoiceSource = null;
      this.activeVoiceId = null;
      this.setMusicDucked(false);
    }
  }

  private fireBossStartTauntAudio(bossId: BossId, clipId: RadioClipId): void {
    this.playBossEvent('intro', bossId);
    this.playVoice(clipId, true, 0.22);
  }

  /**
   * Immediately plays a Championship Cup boss's signature intro sting followed by a real spoken
   * `.wav` rival taunt clip routed through that boss's dedicated Helmet-Comms DSP channel.
   */
  public playBossStartTaunt(bossId: BossId): BossStartTauntSpec {
    const scopeKey = `${bossId}:taunt`;
    const prev = this.lastRivalClipByCategory[scopeKey] ?? null;
    const clipId = pickRivalVoiceClip('taunt', prev, Math.random, bossId);
    this.lastRivalClipByCategory[scopeKey] = clipId;

    const spec = getBossStartTauntSpec(bossId, clipId);
    this.lastBossStartTaunt = spec;
    this.pendingVoiceRequest = null;
    this.clearFollowUpVoice();

    if (this.isMuted) {
      return spec;
    }
    if (!this.ctx || !this.voiceInputGain) {
      this.pendingBossStartTaunt = { bossId, clipId, requestedAtMs: performance.now() };
      return spec;
    }

    if (this.ctx.state === 'suspended') {
      this.pendingBossStartTaunt = { bossId, clipId, requestedAtMs: performance.now() };
      const ctx = this.ctx;
      void ctx
        .resume()
        .then(() => {
          if (
            this.ctx === ctx &&
            !this.isMuted &&
            this.pendingBossStartTaunt?.bossId === bossId &&
            this.pendingBossStartTaunt?.clipId === clipId
          ) {
            this.pendingBossStartTaunt = null;
            this.fireBossStartTauntAudio(bossId, clipId);
          }
        })
        .catch(() => {});
      return spec;
    }

    this.pendingBossStartTaunt = null;
    this.fireBossStartTauntAudio(bossId, clipId);
    return spec;
  }

  public getLastBossStartTaunt(): BossStartTauntSpec | null {
    return this.lastBossStartTaunt;
  }

  public resetVoiceCooldown(): void {
    this.voiceScheduler.reset();
    this.clearFollowUpVoice();
    this.pendingBossStartTaunt = null;
    this.lastBossStartTaunt = null;
  }

  public getActiveVoiceId(): RadioClipId | null {
    return this.activeVoiceId;
  }

  private startSequencer(): void {
    if (this.stepTimer !== null) return;
    this.isRunning = true;
    const stepMs = 122; // ~123 BPM 16th-note pulse
    this.stepTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.isMuted || this.isPaused) {
        return;
      }
      this.playMusicStep(this.stepIndex, this.barIndex);
      this.stepIndex = (this.stepIndex + 1) % 16;
      if (this.stepIndex === 0) {
        this.barIndex = (this.barIndex + 1) % MUSIC_BAR_PATTERNS.length;
      }
    }, stepMs);
  }

  private playMusicStep(step: number, bar: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const active = this.currentIntensity > 0.2;
    const boost = this.currentIntensity > 1.1;
    const pattern = MUSIC_BAR_PATTERNS[bar % MUSIC_BAR_PATTERNS.length];

    // 1. Driving sawtooth synthwave bassline across 4-bar phrase
    const bassMidi = pattern.bass[step];
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassEnv = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(this.midiToFreq(bassMidi), now);

    const cutoffBase = active ? (boost ? 1250 : 780) : 340;
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(cutoffBase * 1.4, now);
    bassFilter.frequency.exponentialRampToValueAtTime(cutoffBase * 0.45, now + 0.11);
    bassFilter.Q.value = 4.2;

    const bassLevel = active ? (step % 4 === 0 ? 0.14 : 0.24) : 0.11;
    bassEnv.gain.setValueAtTime(0.001, now);
    bassEnv.gain.linearRampToValueAtTime(bassLevel, now + 0.01);
    bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    bassOsc.connect(bassFilter);
    bassFilter.connect(bassEnv);
    bassEnv.connect(this.musicGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.125);

    // 2. Shimmering Cyberpunk Arp (evolves across 4 bars)
    if (active || step % 2 === 0) {
      const arpMidi = pattern.arp[step] + (boost ? 12 : 0);
      const arpOsc = this.ctx.createOscillator();
      const arpEnv = this.ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(this.midiToFreq(arpMidi), now);
      const arpLevel = active ? (boost ? 0.13 : 0.095) : 0.045;
      arpEnv.gain.setValueAtTime(0.001, now);
      arpEnv.gain.linearRampToValueAtTime(arpLevel, now + 0.008);
      arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      arpOsc.connect(arpEnv);
      arpEnv.connect(this.musicGain);
      arpOsc.start(now);
      arpOsc.stop(now + 0.15);
    }

    if (!active) return;

    // 3. Punchy 4-on-the-floor Synthwave Kick (+ turnaround kick on bar 4)
    if (step % 4 === 0 || (pattern.fillStep15 && step === 14)) {
      const kickOsc = this.ctx.createOscillator();
      const kickEnv = this.ctx.createGain();
      kickOsc.type = 'sine';
      kickOsc.frequency.setValueAtTime(step === 14 ? 132 : 145, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      kickEnv.gain.setValueAtTime(step === 14 ? 0.28 : 0.38, now);
      kickEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kickOsc.connect(kickEnv);
      kickEnv.connect(this.musicGain);
      kickOsc.start(now);
      kickOsc.stop(now + 0.13);
    }

    // 4. Punchy Gated Synthwave Snare on 4 & 12 (+ crisp ghost fill on bar 4 step 15)
    if ((step === 4 || step === 12 || (pattern.fillStep15 && step === 15)) && this.noiseBuffer) {
      const isFill = step === 15;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = isFill ? 2250 : 1950;
      filter.Q.value = 1.1;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(isFill ? 0.17 : 0.24, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + (isFill ? 0.095 : 0.145));
      src.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);
      src.start(now);
      src.stop(now + 0.155);

      const body = this.ctx.createOscillator();
      const bodyEnv = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(isFill ? 245 : 215, now);
      body.frequency.exponentialRampToValueAtTime(115, now + 0.07);
      bodyEnv.gain.setValueAtTime(isFill ? 0.11 : 0.16, now);
      bodyEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      body.connect(bodyEnv);
      bodyEnv.connect(this.musicGain);
      body.start(now);
      body.stop(now + 0.095);
    }

    // 5. Lush Cyberpunk Synth Pad Chord Stab on 0 & 8 (progresses across bars)
    if (step === 0 || step === 8) {
      const chord = step === 0 ? pattern.chordA : pattern.chordB;
      chord.forEach((midi) => {
        if (!this.ctx || !this.musicGain) return;
        const pad = this.ctx.createOscillator();
        const padFilter = this.ctx.createBiquadFilter();
        const padEnv = this.ctx.createGain();
        pad.type = 'sawtooth';
        pad.frequency.setValueAtTime(this.midiToFreq(midi), now);
        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(boost ? 1900 : 1200, now);
        padFilter.frequency.exponentialRampToValueAtTime(520, now + 0.55);
        padEnv.gain.setValueAtTime(0.001, now);
        padEnv.gain.linearRampToValueAtTime(0.048, now + 0.03);
        padEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        pad.connect(padFilter);
        padFilter.connect(padEnv);
        padEnv.connect(this.musicGain);
        pad.start(now);
        pad.stop(now + 0.6);
      });
    }

    // 6. Crisp off-beat hi-hat with subtle open-hat lift on step 14
    if ((step % 2 === 1 || (bar % 2 === 1 && step === 14)) && this.noiseBuffer) {
      const openAccent = step === 14;
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = openAccent ? 6800 : 7600;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(boost ? 0.075 : 0.048, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + (openAccent ? 0.07 : 0.032));
      hat.connect(hp);
      hp.connect(env);
      env.connect(this.musicGain);
      hat.start(now);
      hat.stop(now + (openAccent ? 0.078 : 0.038));
    }
  }

  public updateContinuous(
    phase: 'title' | 'playing' | 'paused' | 'gameover',
    speed: number,
    isGrinding: boolean,
    isBoosted: boolean,
    altitude: number,
    bossPresence?: { bossId: BossId; proximity: number; staggered: boolean },
  ): void {
    this.isPaused = phase === 'paused';
    this.currentIntensity =
      phase === 'playing' ? (isBoosted ? 1.45 : 1.0) : phase === 'title' ? 0.15 : 0;

    if (
      !this.ctx ||
      !this.engineGain ||
      !this.engineOscMain ||
      !this.engineOscSub ||
      !this.engineOscHarm ||
      !this.engineFilter ||
      !this.grindGain ||
      !this.grindOsc ||
      !this.grindFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const active = phase === 'playing' && !this.isMuted;

    // Sleek Sci-Fi Hover-Vespa Repulsor Turbine: smooth harmonic rise with speed, boost & altitude
    const speedNorm = Math.max(0, Math.min(1.6, (speed - 20) / 55));
    const targetEngineVol = active
      ? 0.062 + speedNorm * 0.026 + (isBoosted ? 0.022 : 0)
      : phase === 'title' && !this.isMuted
        ? 0.022
        : 0;
    const targetMainFreq = 72 + speed * 1.65 + (isBoosted ? 26 : 0) + Math.min(altitude, 8) * 6.0;
    const targetSubFreq = targetMainFreq * 0.5;
    const targetHarmFreq = targetMainFreq * 2.008; // Gentle futuristic turbine shimmer
    const targetFilterCutoff = 260 + speedNorm * 520 + (isBoosted ? 220 : 0);

    this.engineGain.gain.setTargetAtTime(targetEngineVol, now, 0.06);
    this.engineOscMain.frequency.setTargetAtTime(targetMainFreq, now, 0.05);
    this.engineOscSub.frequency.setTargetAtTime(targetSubFreq, now, 0.05);
    this.engineOscHarm.frequency.setTargetAtTime(targetHarmFreq, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(targetFilterCutoff, now, 0.06);

    // Rail grind electric shimmer
    const targetGrindVol = active && isGrinding ? 0.17 : 0;
    this.grindGain.gain.setTargetAtTime(targetGrindVol, now, 0.03);
    if (active && isGrinding) {
      const wobble = Math.sin(now * 44) * 32;
      this.grindOsc.frequency.setTargetAtTime(210 + speed * 2.5 + wobble, now, 0.02);
      this.grindFilter.frequency.setTargetAtTime(1120 + speed * 15, now, 0.03);
    }

    // Championship Cup Boss proximity turbine/aura hum (distinct per boss)
    if (this.bossHumGain && this.bossHumOscMain && this.bossHumOscHarm && this.bossHumFilter) {
      if (active && bossPresence && bossPresence.proximity > 0.02) {
        const humCfg = getBossSoundProfile(bossPresence.bossId).proximityHum;
        if (this.activeBossHumType !== humCfg.oscType) {
          this.bossHumOscMain.type = humCfg.oscType;
          this.activeBossHumType = humCfg.oscType;
        }
        const prox = Math.max(0, Math.min(1, bossPresence.proximity));
        const staggerFactor = bossPresence.staggered ? 0.35 : 1.0;
        const humGain = prox * 0.058 * staggerFactor;
        const humPitchMod = bossPresence.staggered ? 0.72 : 1 + speedNorm * 0.16;
        this.bossHumGain.gain.setTargetAtTime(humGain, now, 0.08);
        this.bossHumOscMain.frequency.setTargetAtTime(humCfg.baseFreq * humPitchMod, now, 0.06);
        this.bossHumOscHarm.frequency.setTargetAtTime(
          humCfg.baseFreq * humCfg.overtoneRatio * humPitchMod,
          now,
          0.06,
        );
        this.bossHumFilter.frequency.setTargetAtTime(
          humCfg.filterFreq * (0.7 + prox * 0.5),
          now,
          0.08,
        );
      } else {
        this.bossHumGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.clearFollowUpVoice();
    }
    if (muted && this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore
      }
      this.stopRadioCarrierBed();
      this.activeVoiceSource = null;
      this.activeVoiceId = null;
      this.setMusicDucked(false);
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public playSfx(
    kind:
      | 'lane_switch'
      | 'jump'
      | 'land'
      | 'fast_fall'
      | 'duck'
      | 'rail_start'
      | 'boost_ring'
      | 'near_miss'
      | 'heat_low'
      | 'crash'
      | 'cold_fail',
  ): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.96 + Math.random() * 0.08;

    switch (kind) {
      case 'lane_switch': {
        const v = LANE_SWITCH_VARIANTS[this.nextVariantIndex('lane_switch', LANE_SWITCH_VARIANTS.length)];
        // Sleek magnetic hover-strafe air-whoosh (subtle cohesive variant per swipe)
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = v.oscType;
        osc.frequency.setValueAtTime(v.startFreq * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq * pitchJitter, now + 0.068);
        env.gain.setValueAtTime(0.125, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.08);

        if (this.noiseBuffer) {
          const air = this.ctx.createBufferSource();
          air.buffer = this.noiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(v.noiseStartFreq * pitchJitter, now);
          bp.frequency.exponentialRampToValueAtTime(v.noiseEndFreq, now + 0.065);
          bp.Q.value = 1.6;
          const aEnv = this.ctx.createGain();
          aEnv.gain.setValueAtTime(0.085, now);
          aEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          air.connect(bp);
          bp.connect(aEnv);
          aEnv.connect(this.sfxGain);
          air.start(now);
          air.stop(now + 0.08);
        }
        break;
      }
      case 'jump': {
        const v = JUMP_VARIANTS[this.nextVariantIndex('jump', JUMP_VARIANTS.length)];
        // Punchy repulsor thruster burst + rising harmonic lift
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(v.startFreq * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq * pitchJitter, now + 0.14);
        env.gain.setValueAtTime(0.24, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.17);

        if (this.noiseBuffer) {
          const puff = this.ctx.createBufferSource();
          puff.buffer = this.noiseBuffer;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'bandpass';
          hp.frequency.setValueAtTime(v.puffStart * pitchJitter, now);
          hp.frequency.exponentialRampToValueAtTime(v.puffEnd, now + 0.11);
          const pEnv = this.ctx.createGain();
          pEnv.gain.setValueAtTime(0.14, now);
          pEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          puff.connect(hp);
          hp.connect(pEnv);
          pEnv.connect(this.sfxGain);
          puff.start(now);
          puff.stop(now + 0.13);
        }
        break;
      }
      case 'land': {
        const v = LAND_VARIANTS[this.nextVariantIndex('land', LAND_VARIANTS.length)];
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(v.startFreq * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + 0.085);
        env.gain.setValueAtTime(0.24, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.1);

        if (this.noiseBuffer) {
          const tap = this.ctx.createBufferSource();
          tap.buffer = this.noiseBuffer;
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(v.cushionFreq, now);
          const tEnv = this.ctx.createGain();
          tEnv.gain.setValueAtTime(0.075, now);
          tEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
          tap.connect(lp);
          lp.connect(tEnv);
          tEnv.connect(this.sfxGain);
          tap.start(now);
          tap.stop(now + 0.05);
        }
        break;
      }
      case 'fast_fall':
      case 'duck': {
        const v = DUCK_VARIANTS[this.nextVariantIndex('duck', DUCK_VARIANTS.length)];
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(v.startFreq * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + 0.11);
        env.gain.setValueAtTime(0.17, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.13);

        if (this.noiseBuffer) {
          const slice = this.ctx.createBufferSource();
          slice.buffer = this.noiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(v.airFreq, now);
          bp.frequency.exponentialRampToValueAtTime(620, now + 0.09);
          bp.Q.value = 1.4;
          const sEnv = this.ctx.createGain();
          sEnv.gain.setValueAtTime(0.06, now);
          sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
          slice.connect(bp);
          bp.connect(sEnv);
          sEnv.connect(this.sfxGain);
          slice.start(now);
          slice.stop(now + 0.1);
        }
        break;
      }
      case 'rail_start': {
        const v = RAIL_START_VARIANTS[this.nextVariantIndex('rail_start', RAIL_START_VARIANTS.length)];
        // Electric magnetic lock-in + bright spark chime
        v.freqs.forEach((f, idx) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'triangle';
          const t0 = now + idx * 0.025;
          osc.frequency.setValueAtTime(f, t0);
          osc.frequency.exponentialRampToValueAtTime(f * 1.12, t0 + 0.08);
          env.gain.setValueAtTime(0.165, t0);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t0);
          osc.stop(t0 + 0.12);
        });
        if (this.noiseBuffer) {
          const spark = this.ctx.createBufferSource();
          spark.buffer = this.noiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(v.sparkFreq, now);
          bp.Q.value = 3.2;
          const sEnv = this.ctx.createGain();
          sEnv.gain.setValueAtTime(0.075, now);
          sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          spark.connect(bp);
          bp.connect(sEnv);
          sEnv.connect(this.sfxGain);
          spark.start(now);
          spark.stop(now + 0.065);
        }
        break;
      }
      case 'boost_ring': {
        if (now - this.lastBoostSfxAt < 0.45) break;
        this.lastBoostSfxAt = now;
        const notes = BOOST_RING_VARIANTS[this.nextVariantIndex('boost_ring', BOOST_RING_VARIANTS.length)];
        notes.forEach((freq, idx) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = idx === 2 ? 'sine' : 'triangle';
          const t0 = now + idx * 0.032;
          osc.frequency.setValueAtTime(freq, t0);
          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(0.13, t0 + 0.008);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t0);
          osc.stop(t0 + 0.21);
        });
        break;
      }
      case 'near_miss': {
        const v = NEAR_MISS_VARIANTS[this.nextVariantIndex('near_miss', NEAR_MISS_VARIANTS.length)];
        // Crisp futuristic fly-by doppler zip + bright arcade bonus ping
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(v.startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(v.peakFreq, now + 0.06);
        osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + 0.15);
        env.gain.setValueAtTime(0.22, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.18);

        const ding = this.ctx.createOscillator();
        const dEnv = this.ctx.createGain();
        ding.type = 'sine';
        ding.frequency.setValueAtTime(v.dingFreq, now + 0.03);
        dEnv.gain.setValueAtTime(0.11, now + 0.03);
        dEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        ding.connect(dEnv);
        dEnv.connect(this.sfxGain);
        ding.start(now + 0.03);
        ding.stop(now + 0.17);
        break;
      }
      case 'heat_low': {
        const pair = Math.random() < 0.5 ? [740, 698.46] : [783.99, 740];
        for (let i = 0; i < 2; i++) {
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'square';
          const t0 = now + i * 0.13;
          osc.frequency.setValueAtTime(pair[i], t0);
          env.gain.setValueAtTime(0.12, t0);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t0);
          osc.stop(t0 + 0.1);
        }
        break;
      }
      case 'crash': {
        // Heavy crunch + descending synth power-down
        if (this.noiseBuffer) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1750 * pitchJitter, now);
          filter.frequency.exponentialRampToValueAtTime(140, now + 0.42);
          const env = this.ctx.createGain();
          env.gain.setValueAtTime(0.42, now);
          env.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
          src.connect(filter);
          filter.connect(env);
          env.connect(this.sfxGain);
          src.start(now);
          src.stop(now + 0.46);
        }
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.45);
        env.gain.setValueAtTime(0.32, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.5);
        break;
      }
      case 'cold_fail': {
        // Icy descending minor chime
        const freqs = [587.33, 493.88, 392.0, 293.66];
        freqs.forEach((f, i) => {
          if (!this.ctx || !this.sfxGain) return;
          const osc = this.ctx.createOscillator();
          const env = this.ctx.createGain();
          osc.type = 'sine';
          const t0 = now + i * 0.09;
          osc.frequency.setValueAtTime(f, t0);
          env.gain.setValueAtTime(0.18, t0);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
          osc.connect(env);
          env.connect(this.sfxGain);
          osc.start(t0);
          osc.stop(t0 + 0.24);
        });
        break;
      }
    }
  }

  /** Crisp rising-pitch cyberpunk chime on consecutive Tip Coin pickups */
  public playCoinPickup(chainStep: number): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pentatonicSemitones = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
    const idx = Math.max(0, Math.min(pentatonicSemitones.length - 1, chainStep - 1));
    const shimmer = 0.996 + Math.random() * 0.008; // Subtle +/- 7 cents analog warmth
    const baseFreq = 880 * Math.pow(2, pentatonicSemitones[idx] / 12) * shimmer;

    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, now + 0.09);

    const overtoneMult = chainStep % 3 === 0 ? 3.0 : 2.0;
    harm.type = 'sine';
    harm.frequency.setValueAtTime(baseFreq * overtoneMult, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = overtoneMult === 3.0 ? 0.22 : 0.35;

    osc.connect(env);
    harm.connect(harmGain);
    harmGain.connect(env);
    env.connect(this.sfxGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.15);
    harm.stop(now + 0.15);
  }

  /** Distinct procedural synth fanfare for each of the 4 Power-Ups */
  public playPowerUp(kind: 'magnet' | 'sky_overdrive' | 'double_tips' | 'nano_shield'): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (kind === 'magnet') {
      const notes = [440, 659.25, 880, 1318.5];
      notes.forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        const t0 = now + i * 0.04;
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 1.08, t0 + 0.16);
        env.gain.setValueAtTime(0.18, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.23);
      });
    } else if (kind === 'sky_overdrive') {
      const sweep = this.ctx.createOscillator();
      const sweepEnv = this.ctx.createGain();
      sweep.type = 'sawtooth';
      sweep.frequency.setValueAtTime(160, now);
      sweep.frequency.exponentialRampToValueAtTime(980, now + 0.34);
      sweepEnv.gain.setValueAtTime(0.22, now);
      sweepEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      sweep.connect(sweepEnv);
      sweepEnv.connect(this.sfxGain);
      sweep.start(now);
      sweep.stop(now + 0.42);

      [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + 0.05 + i * 0.045;
        osc.frequency.setValueAtTime(f, t0);
        env.gain.setValueAtTime(0.16, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      });
    } else if (kind === 'double_tips') {
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        const t0 = now + i * 0.036;
        osc.frequency.setValueAtTime(f, t0);
        env.gain.setValueAtTime(0.17, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    } else {
      [392.0, 587.33, 783.99, 1174.66].forEach((f, i) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        const t0 = now + i * 0.045;
        osc.frequency.setValueAtTime(f, t0);
        env.gain.setValueAtTime(0.17, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    }
  }

  /** Crystalline energy shatter + punchy recovery chord when Nano-Shield absorbs a crash */
  public playShieldShatter(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(900, now + 0.28);
      filter.Q.value = 1.8;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.36, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.32);
    }

    [1046.5, 783.99, 1318.5].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.035;
      osc.frequency.setValueAtTime(f, t0);
      env.gain.setValueAtTime(0.18, t0);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  /** Bright 4-note ascending gold chord when a delivery contract completes mid-run */
  public playMissionComplete(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = idx === 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  /** Crisp cyber-register confirmation chime when unlocking a skin or upgrading a perk */
  public playPurchase(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [659.25, 987.77, 1318.51].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.038;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.15, t0 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    });
  }

  /** High-voltage surge for Turbo Pads and elastic upward whoosh for Launch Ramps */
  public playSetPiece(kind: 'turbo_pad' | 'launch_ramp'): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (kind === 'turbo_pad') {
      const notes = TURBO_PAD_VARIANTS[this.nextVariantIndex('turbo_pad', TURBO_PAD_VARIANTS.length)];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.025;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.25, t0 + 0.12);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.11, t0 + 0.006);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.16);
      });
    } else {
      const v = LAUNCH_RAMP_VARIANTS[this.nextVariantIndex('launch_ramp', LAUNCH_RAMP_VARIANTS.length)];
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(v.startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(v.endFreq, now + 0.22);
      env.gain.setValueAtTime(0.22, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  /** Atmospheric synth swell when entering a new city district */
  public playDistrictShift(): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = DISTRICT_SHIFT_VARIANTS[this.nextVariantIndex('district_shift', DISTRICT_SHIFT_VARIANTS.length)];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t0 = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      env.gain.setValueAtTime(0.001, t0);
      env.gain.linearRampToValueAtTime(0.13, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  }

  /** Rival Kuro-9 duel siren, victory fanfare, or peel-off tone */
  public playRivalEvent(kind: 'start' | 'win' | 'escape'): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (kind === 'start') {
      const notes = RIVAL_START_VARIANTS[this.nextVariantIndex('rival_start', RIVAL_START_VARIANTS.length)];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.075;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.09, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.08);
      });
    } else if (kind === 'win') {
      const notes = RIVAL_WIN_VARIANTS[this.nextVariantIndex('rival_win', RIVAL_WIN_VARIANTS.length)];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.045;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.34);
      });
    } else {
      [440, 329.63].forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.09;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.12, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.18);
      });
    }
  }

  /**
   * Procedural Championship Cup boss sound cues — each boss (`volt_viper`, `cryo_reaper`,
   * `apex_shogun`) has a distinct sound profile across intro, telegraph, attack, stagger,
   * surge, boss_win, and cup_win.
   */
  public playBossEvent(
    kind: 'intro' | 'telegraph' | 'attack' | 'stagger' | 'surge' | 'boss_win' | 'cup_win',
    bossId: BossId = 'volt_viper',
  ): void {
    if (!this.ctx || !this.sfxGain || this.isMuted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const profile = getBossSoundProfile(bossId);

    if (kind === 'intro') {
      if (profile.intro.subImpact) {
        const sub = this.ctx.createOscillator();
        const subEnv = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(profile.intro.subImpact.startFreq, now);
        sub.frequency.exponentialRampToValueAtTime(profile.intro.subImpact.endFreq, now + 0.36);
        subEnv.gain.setValueAtTime(0.32, now);
        subEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        sub.connect(subEnv);
        subEnv.connect(this.sfxGain);
        sub.start(now);
        sub.stop(now + 0.4);
      }

      profile.intro.chord.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const env = this.ctx.createGain();
        osc.type = idx === 0 ? profile.intro.oscType : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * profile.intro.sweepToRatio, now + 0.55);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, now);
        lp.frequency.exponentialRampToValueAtTime(480, now + 0.55);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.1, now + 0.035);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(lp);
        lp.connect(env);
        env.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.6);
      });

      profile.intro.accentChimeFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + 0.06 + idx * 0.07;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.11, t0 + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    } else if (kind === 'telegraph') {
      const tCfg = profile.telegraph;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const env = this.ctx.createGain();
      osc.type = tCfg.oscType;
      osc.frequency.setValueAtTime(tCfg.startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(tCfg.endFreq, now + 0.96);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(tCfg.modRateHz, now);
      lfoGain.gain.setValueAtTime(tCfg.modDepthHz, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(tCfg.filterStart, now);
      bp.frequency.exponentialRampToValueAtTime(tCfg.filterEnd, now + 0.96);
      bp.Q.value = 3.0;

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.12, now + 0.12);
      env.gain.linearRampToValueAtTime(0.15, now + 0.85);
      env.gain.exponentialRampToValueAtTime(0.001, now + 1.06);

      osc.connect(bp);
      bp.connect(env);
      env.connect(this.sfxGain);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 1.08);
      lfo.stop(now + 1.08);

      tCfg.shimmerFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + 0.14 + idx * 0.22;
        const shim = this.ctx.createOscillator();
        const sEnv = this.ctx.createGain();
        shim.type = 'sine';
        shim.frequency.setValueAtTime(freq, t0);
        sEnv.gain.setValueAtTime(0.001, t0);
        sEnv.gain.linearRampToValueAtTime(0.08, t0 + 0.03);
        sEnv.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
        shim.connect(sEnv);
        sEnv.connect(this.sfxGain);
        shim.start(t0);
        shim.stop(t0 + 0.36);
      });
    } else if (kind === 'attack') {
      const aCfg = profile.attack;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = aCfg.oscType;
      osc.frequency.setValueAtTime(aCfg.startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(aCfg.endFreq, now + 0.28);
      env.gain.setValueAtTime(0.16, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);

      aCfg.secondaryFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.035;
        const sec = this.ctx.createOscillator();
        const sEnv = this.ctx.createGain();
        sec.type = aCfg.secondaryType;
        sec.frequency.setValueAtTime(freq, t0);
        sec.frequency.exponentialRampToValueAtTime(freq * 0.88, t0 + 0.15);
        sEnv.gain.setValueAtTime(0.1, t0);
        sEnv.gain.exponentialRampToValueAtTime(0.001, t0 + 0.17);
        sec.connect(sEnv);
        sEnv.connect(this.sfxGain);
        sec.start(t0);
        sec.stop(t0 + 0.19);
      });

      if (aCfg.subThump) {
        const sub = this.ctx.createOscillator();
        const subEnv = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(aCfg.subThump.startFreq, now);
        sub.frequency.exponentialRampToValueAtTime(aCfg.subThump.endFreq, now + 0.25);
        subEnv.gain.setValueAtTime(0.24, now);
        subEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        sub.connect(subEnv);
        subEnv.connect(this.sfxGain);
        sub.start(now);
        sub.stop(now + 0.29);
      }

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(aCfg.noiseCenterFreq, now);
        hp.Q.value = aCfg.noiseQ;
        const nEnv = this.ctx.createGain();
        nEnv.gain.setValueAtTime(0.15, now);
        nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        noise.connect(hp);
        hp.connect(nEnv);
        nEnv.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.26);
      }
    } else if (kind === 'stagger') {
      const sCfg = profile.stagger;
      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(sCfg.noiseFreq, now);
        bp.Q.value = 1.8;
        const nEnv = this.ctx.createGain();
        nEnv.gain.setValueAtTime(0.2, now);
        nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        noise.connect(bp);
        bp.connect(nEnv);
        nEnv.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 0.2);
      }
      if (sCfg.lowClangFreq) {
        const clang = this.ctx.createOscillator();
        const cEnv = this.ctx.createGain();
        clang.type = 'triangle';
        clang.frequency.setValueAtTime(sCfg.lowClangFreq, now);
        clang.frequency.exponentialRampToValueAtTime(sCfg.lowClangFreq * 0.72, now + 0.34);
        cEnv.gain.setValueAtTime(0.24, now);
        cEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        clang.connect(cEnv);
        cEnv.connect(this.sfxGain);
        clang.start(now);
        clang.stop(now + 0.38);
      }
      sCfg.shardFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.032;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = sCfg.shardType;
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.13, t0);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.14);
      });
      sCfg.rewardChord.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + 0.07 + idx * 0.044;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.26);
      });
    } else if (kind === 'surge' || kind === 'boss_win') {
      const seq = kind === 'surge' ? profile.surge : profile.bossWin;
      seq.notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.06;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = seq.oscType;
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.13, t0 + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        osc.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
    } else {
      // Championship trophy victory fanfare tailored to defeated boss
      profile.cupWin.notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t0 = now + idx * 0.065;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? profile.cupWin.oscType : 'sawtooth';
        osc.frequency.setValueAtTime(freq, t0);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2800;
        env.gain.setValueAtTime(0.001, t0);
        env.gain.linearRampToValueAtTime(0.15, t0 + 0.014);
        env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
        osc.connect(lp);
        lp.connect(env);
        env.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.44);
      });
    }
  }

  public dispose(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.clearFollowUpVoice();
    this.isRunning = false;
    try {
      if (this.activeVoiceSource) {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource = null;
      }
      this.stopRadioCarrierBed();
      this.radioChorusLfo?.stop();
      this.engineOscMain?.stop();
      this.engineOscSub?.stop();
      this.engineOscHarm?.stop();
      this.grindOsc?.stop();
      this.bossHumOscMain?.stop();
      this.bossHumOscHarm?.stop();
      this.ctx?.close();
    } catch {
      // Ignore close errors
    }
    this.ctx = null;
  }
}
