/**
 * ExamFlow Web Audio Focus Soundscape Synthesizer
 * Generates offline ambient study soundscapes (Soft Rain, Brown Noise, Binaural Focus) + completion chime.
 */
(function (global) {
  'use strict';

  const AudioEngine = {
    ctx: null,
    gainNode: null,
    activeMode: 'off',
    volume: 0.35,
    nodes: [],

    ensureContext() {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = this.volume;
        this.gainNode.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    stop() {
      this.nodes.forEach((n) => {
        try {
          if (typeof n.stop === 'function') n.stop();
          if (typeof n.disconnect === 'function') n.disconnect();
        } catch (_) {}
      });
      this.nodes = [];
      this.activeMode = 'off';
    },

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val) || 0.35));
      if (this.gainNode && this.ctx) {
        this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
      }
    },

    start(mode = 'rain') {
      if (mode === 'off') {
        this.stop();
        return 'off';
      }
      const ctx = this.ensureContext();
      if (!ctx) return 'off';

      this.stop();
      this.activeMode = mode;

      if (mode === 'rain' || mode === 'brown') {
        const bufferSize = ctx.sampleRate * 3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.2;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        if (mode === 'rain') {
          filter.type = 'bandpass';
          filter.frequency.value = 900;
          filter.Q.value = 0.7;
        } else {
          filter.type = 'lowpass';
          filter.frequency.value = 320;
        }

        source.connect(filter);
        filter.connect(this.gainNode);
        source.start();
        this.nodes.push(source, filter);
      } else if (mode === 'binaural') {
        // Gentle warm harmonic drone + subtle 14Hz alpha-focus beat
        const oscL = ctx.createOscillator();
        const oscR = ctx.createOscillator();
        const subGain = ctx.createGain();
        subGain.gain.value = 0.22;

        oscL.type = 'sine';
        oscR.type = 'sine';
        oscL.frequency.value = 174;
        oscR.frequency.value = 188;

        oscL.connect(subGain);
        oscR.connect(subGain);
        subGain.connect(this.gainNode);

        oscL.start();
        oscR.start();
        this.nodes.push(oscL, oscR, subGain);
      }

      return this.activeMode;
    },

    playChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const freqs = [523.25, 659.25, 783.99];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        const startAt = ctx.currentTime + idx * 0.14;
        g.gain.setValueAtTime(0.001, startAt);
        g.gain.exponentialRampToValueAtTime(0.22, startAt + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.85);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.9);
      });
    }
  };

  global.ExamFlow = global.ExamFlow || {};
  global.ExamFlow.Audio = AudioEngine;
})(window);
