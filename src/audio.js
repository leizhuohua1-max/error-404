const MIN_EVENT_INTERVAL = 0.12;
const MAX_EVENT_INTERVAL = 0.28;
const BASS_INTERVAL = 10;
const REVERB_SETTINGS = { mix: 0.5, delay: 0.45, feedback: 0.2, diffusion: 0.25 };

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function createNoiseBuffer(context, duration, decay = 1) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index++) {
    const envelope = Math.pow(1 - index / length, decay);
    samples[index] = (Math.random() * 2 - 1) * envelope;
  }
  return buffer;
}

function createEnvelope(context, startTime, stages) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  let endTime = startTime;
  for (const [level, duration] of stages) {
    endTime += duration;
    gain.gain.linearRampToValueAtTime(level === 0 ? 0.0001 : level, endTime);
  }
  return { gain, endTime };
}

function createClipper(context, drive = 1, threshold = 0.9) {
  const shaper = context.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let index = 0; index < curve.length; index++) {
    const input = (index * 2) / (curve.length - 1) - 1;
    curve[index] = clamp(input * drive, -threshold, threshold);
  }
  shaper.curve = curve;
  shaper.oversample = "none";
  return shaper;
}

export class ExhibitionAudio {
  constructor(onSoundEvent) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("This browser does not support Web Audio.");

    this.context = new AudioContext();
    this.onSoundEvent = onSoundEvent;
    this.nextTickTime = null;
    this.nextBassTime = null;
    this.position = { x: 0, z: 0 };

    this.scoreBus = this.context.createGain();
    this.dcBlock = this.context.createBiquadFilter();
    this.dcBlock.type = "highpass";
    this.dcBlock.frequency.value = 1;
    this.clipper = createClipper(this.context, 1, 0.9);
    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = 0.25;
    this.scoreBus.connect(this.dcBlock);
    this.dcBlock.connect(this.clipper);
    this.clipper.connect(this.masterGain);
    this.masterGain.connect(this.context.destination);

    this.effectBus = this.context.createGain();
    this.effectBus.gain.value = 0.6;
    this.effectBus.connect(this.masterGain);
    this.reverbInput = this.context.createGain();
    this.createReverbApproximation();
  }

  resume() {
    return this.context.resume();
  }

  suspend() {
    return this.context.suspend();
  }

  get currentTime() {
    return this.context.currentTime;
  }

  update(position) {
    if (this.context.state !== "running") return;

    const now = this.context.currentTime;
    this.position = { x: position.x, z: position.z };
    if (this.nextTickTime === null || now - this.nextTickTime > 0.5) {
      this.nextTickTime = now + 0.04;
    }

    const horizon = now + 0.1;
    if (this.nextBassTime === null) {
      this.nextBassTime = now + BASS_INTERVAL;
    } else if (this.nextBassTime < now - 0.5) {
      this.nextBassTime = now + BASS_INTERVAL;
    }

    while (this.nextTickTime < horizon) {
      this.scheduleTick(this.nextTickTime);
      this.nextTickTime += MIN_EVENT_INTERVAL + Math.random() * (MAX_EVENT_INTERVAL - MIN_EVENT_INTERVAL);
    }

    while (this.nextBassTime < horizon) {
      this.playBassAndNoise(this.nextBassTime);
      this.nextBassTime += BASS_INTERVAL;
    }
  }

  scheduleTick(when) {
    const choice = Math.random();
    if (choice < 0.6) {
      this.playRandomClick(when);
    } else if (choice < 0.75) {
      const frequency = 6500 + Math.random() * 6000;
      this.playTone(frequency, when, [[1, 0.006], [1, 0.025], [0, 0.035]], 0.16, "high", "high");
    } else if (choice < 0.88) {
      const frequency = 1800 + Math.random() * 2600;
      this.playClippedBeep(when, frequency);
    } else {
      const frequency = 650 + Math.random() * 1100;
      this.playReverberatedTone(when, frequency);
    }
  }

  emitSoundEvent(type, time, channel, {
    strength = 1,
    frequency,
    envelope,
    envelopeOffset = 0,
    tail = 0,
    lightDecay = 0
  } = {}) {
    this.onSoundEvent({
      type,
      time,
      strength,
      channel,
      frequency,
      envelope,
      envelopeOffset,
      tail,
      lightDecay,
      position: { ...this.position }
    });
  }

  playTone(frequency, when, envelopeStages, level, type, channel) {
    const oscillator = this.context.createOscillator();
    const envelope = createEnvelope(this.context, when, envelopeStages);
    const output = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, when);
    output.gain.value = level;
    oscillator.connect(envelope.gain);
    envelope.gain.connect(output);
    output.connect(this.scoreBus);
    oscillator.start(when);
    oscillator.stop(envelope.endTime + 0.01);
    this.emitSoundEvent(type, when, channel, { frequency, envelope: envelopeStages });
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.gain.disconnect();
      output.disconnect();
    };
  }

  playClippedBeep(when, frequency) {
    const oscillator = this.context.createOscillator();
    const clipper = createClipper(this.context, 2, 0.9);
    const stages = [[1, 0.005], [1, 0.045], [0, 0.01]];
    const envelope = createEnvelope(this.context, when, stages);
    const output = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, when);
    output.gain.value = 0.2;
    oscillator.connect(clipper);
    clipper.connect(envelope.gain);
    envelope.gain.connect(output);
    output.connect(this.scoreBus);
    oscillator.start(when);
    oscillator.stop(envelope.endTime + 0.01);
    this.emitSoundEvent("beep", when, "signal", { frequency, envelope: stages });
    oscillator.onended = () => {
      oscillator.disconnect();
      clipper.disconnect();
      envelope.gain.disconnect();
      output.disconnect();
    };
  }

  playBassAndNoise(when) {
    const sum = this.context.createGain();
    const clipper = createClipper(this.context, 2, 0.9);
    const low50 = this.context.createBiquadFilter();
    const low20 = this.context.createBiquadFilter();
    const invert = this.context.createGain();
    const band = this.context.createGain();
    const bassHallFilter = this.context.createBiquadFilter();
    const bassHallSend = this.context.createGain();
    const bassStages = [[1, 0.01], [1, 1.09], [0, 0.2]];
    const envelope = createEnvelope(this.context, when, bassStages);
    const fuzzSum = this.context.createGain();
    const fuzzClipper = createClipper(this.context, 8, 0.72);
    const fuzzFilter = this.context.createBiquadFilter();
    const fuzzEnvelope = createEnvelope(this.context, when, bassStages);
    const fuzzOutput = this.context.createGain();
    const fuzzPanner = this.context.createStereoPanner();
    const fuzzHallSend = this.context.createGain();
    low50.type = "lowpass";
    low50.frequency.value = 50;
    low20.type = "lowpass";
    low20.frequency.value = 20;
    invert.gain.value = -1;
    bassHallFilter.type = "highpass";
    bassHallFilter.frequency.value = 72;
    bassHallSend.gain.value = 0.32;
    fuzzFilter.type = "bandpass";
    fuzzFilter.frequency.value = 280;
    fuzzFilter.Q.value = 0.8;
    fuzzOutput.gain.value = 0.12;
    fuzzHallSend.gain.value = 0.38;
    const baseFrequency = 49;
    const frequencies = [49, 98, 196];
    const oscillators = frequencies.map((frequency) => {
      const oscillator = this.context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(sum);
      oscillator.start(when);
      oscillator.stop(envelope.endTime + 0.01);
      return oscillator;
    });
    const fuzzOscillators = frequencies.map((frequency) => {
      const oscillator = this.context.createOscillator();
      oscillator.type = "sawtooth";
      oscillator.frequency.value = frequency;
      oscillator.connect(fuzzSum);
      oscillator.start(when);
      oscillator.stop(fuzzEnvelope.endTime + 0.01);
      return oscillator;
    });

    sum.connect(clipper);
    clipper.connect(low50);
    low50.connect(band);
    low50.connect(low20);
    low20.connect(invert);
    invert.connect(band);
    band.connect(envelope.gain);
    envelope.gain.connect(this.scoreBus);
    envelope.gain.connect(bassHallFilter);
    bassHallFilter.connect(bassHallSend);
    bassHallSend.connect(this.reverbInput);

    fuzzSum.connect(fuzzClipper);
    fuzzClipper.connect(fuzzFilter);
    fuzzFilter.connect(fuzzEnvelope.gain);
    fuzzEnvelope.gain.connect(fuzzOutput);
    fuzzPanner.pan.setValueAtTime(-0.72, when);
    fuzzPanner.pan.linearRampToValueAtTime(0.72, when + 0.65);
    fuzzPanner.pan.linearRampToValueAtTime(-0.72, fuzzEnvelope.endTime);
    fuzzOutput.connect(fuzzPanner);
    fuzzPanner.connect(this.scoreBus);
    fuzzPanner.connect(fuzzHallSend);
    fuzzHallSend.connect(this.reverbInput);

    const noise = this.context.createBufferSource();
    const noiseFilter = this.context.createBiquadFilter();
    const noiseStages = [[1, 0.01], [1, 0.005], [0, 0.005]];
    const noiseEnvelope = createEnvelope(this.context, when, noiseStages);
    const noiseLevel = this.context.createGain();
    noise.buffer = createNoiseBuffer(this.context, 0.04, 0.4);
    noiseFilter.type = "bandpass";
    noiseFilter.frequency.value = 300;
    noiseFilter.Q.value = 0.7;
    noiseLevel.gain.value = 0.75;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseEnvelope.gain);
    noiseEnvelope.gain.connect(noiseLevel);
    noiseLevel.connect(this.scoreBus);
    noise.start(when);
    noise.stop(noiseEnvelope.endTime + 0.01);
    this.emitSoundEvent("bass", when, "bass", { frequency: baseFrequency, envelope: bassStages });
    this.emitSoundEvent("noise", when, "spark", { strength: 0.7, envelope: noiseStages });

    let remainingOscillators = oscillators.length + fuzzOscillators.length;
    for (const oscillator of [...oscillators, ...fuzzOscillators]) {
      oscillator.onended = () => {
        oscillator.disconnect();
        remainingOscillators--;
        if (remainingOscillators !== 0) return;
        sum.disconnect();
        clipper.disconnect();
        low50.disconnect();
        low20.disconnect();
        invert.disconnect();
        band.disconnect();
        envelope.gain.disconnect();
        bassHallFilter.disconnect();
        bassHallSend.disconnect();
        fuzzSum.disconnect();
        fuzzClipper.disconnect();
        fuzzFilter.disconnect();
        fuzzEnvelope.gain.disconnect();
        fuzzOutput.disconnect();
        fuzzPanner.disconnect();
        fuzzHallSend.disconnect();
      };
    }
    noise.onended = () => {
      noise.disconnect();
      noiseFilter.disconnect();
      noiseEnvelope.gain.disconnect();
      noiseLevel.disconnect();
    };
  }

  playReverberatedTone(when, frequency) {
    const startTime = when;
    const oscillator = this.context.createOscillator();
    const stages = [[1, 0.01], [1, 0.19], [0, 0.5]];
    const envelope = createEnvelope(this.context, startTime, stages);
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.connect(envelope.gain);
    envelope.gain.connect(this.reverbInput);
    oscillator.start(startTime);
    oscillator.stop(envelope.endTime + 0.01);
    this.emitSoundEvent("reverb", when + 0.07, "reverb", {
      frequency,
      envelope: stages,
      envelopeOffset: 0.07,
      tail: 1.4
    });
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.gain.disconnect();
    };
  }

  createReverbApproximation() {
    const context = this.context;
    const preDelay = context.createDelay(0.2);
    const dryGain = context.createGain();
    const convolver = context.createConvolver();
    const wetGain = context.createGain();
    const feedbackDelay = context.createDelay(1);
    const damping = context.createBiquadFilter();
    const feedback = context.createGain();

    preDelay.delayTime.value = 0.07;
    dryGain.gain.value = REVERB_SETTINGS.mix * 0.5;
    convolver.buffer = this.createImpulseResponse(2.4, REVERB_SETTINGS.diffusion);
    wetGain.gain.value = REVERB_SETTINGS.mix * 0.5;
    feedbackDelay.delayTime.value = REVERB_SETTINGS.delay;
    damping.type = "lowpass";
    damping.frequency.value = 4200;
    feedback.gain.value = REVERB_SETTINGS.feedback;

    this.reverbInput.connect(preDelay);
    preDelay.connect(dryGain);
    dryGain.connect(this.scoreBus);
    preDelay.connect(convolver);
    preDelay.connect(feedbackDelay);
    feedbackDelay.connect(damping);
    damping.connect(feedback);
    feedback.connect(feedbackDelay);
    feedbackDelay.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(this.scoreBus);
  }

  createImpulseResponse(duration, diffusion) {
    const context = this.context;
    const length = Math.floor(context.sampleRate * duration);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let index = 0; index < length; index++) {
        const time = index / context.sampleRate;
        const decay = Math.exp(-time * 2.4);
        samples[index] = (Math.random() * 2 - 1) * decay * (channel ? 0.72 : 0.82);
      }
      for (const reflection of [0.019, 0.037, 0.061, 0.089]) {
        const index = Math.floor(reflection * context.sampleRate);
        samples[index] += (channel ? -diffusion * 0.88 : diffusion) * Math.exp(-reflection * 2.4);
      }
    }
    return impulse;
  }

  playRandomClick(when) {
    const context = this.context;
    const choice = Math.floor(Math.random() * 10);
    const phase = 1 / Math.max(1, choice) / 4;
    const leftLevel = Math.cos(2 * Math.PI * phase);
    const rightLevel = Math.cos(2 * Math.PI * (phase + 0.75));
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const left = context.createGain();
    const right = context.createGain();
    const stereo = context.createChannelMerger(2);
    source.buffer = createNoiseBuffer(context, 0.006, 5);
    filter.type = "bandpass";
    filter.frequency.value = 5000 + Math.random() * 4000;
    filter.Q.value = 5;
    left.gain.value = leftLevel * 2;
    right.gain.value = rightLevel * 2;
    source.connect(filter);
    filter.connect(left);
    filter.connect(right);
    left.connect(stereo, 0, 0);
    right.connect(stereo, 0, 1);
    stereo.connect(this.scoreBus);
    source.start(when);
    source.stop(when + 0.01);
    this.emitSoundEvent("click", when, "click", {
      strength: Math.max(leftLevel, rightLevel),
      envelope: [[1, 0.001], [0, 0.009]],
      lightDecay: 0.08
    });
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      left.disconnect();
      right.disconnect();
      stereo.disconnect();
    };
  }

  playPowerCut() {
    const when = this.context.currentTime + 0.04;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const noiseGain = this.context.createGain();
    const tone = this.context.createOscillator();
    const toneGain = this.context.createGain();
    const stages = [[1, 0.004], [0, 0.12]];
    const envelope = createEnvelope(this.context, when, stages);

    source.buffer = createNoiseBuffer(this.context, 0.12, 1.8);
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.8;
    noiseGain.gain.value = 0.12;
    source.connect(filter);
    filter.connect(envelope.gain);
    envelope.gain.connect(noiseGain);
    noiseGain.connect(this.effectBus);
    source.start(when);
    source.stop(when + 0.13);

    tone.type = "sine";
    tone.frequency.setValueAtTime(145, when);
    tone.frequency.exponentialRampToValueAtTime(52, when + 0.12);
    toneGain.gain.setValueAtTime(0.0001, when);
    toneGain.gain.exponentialRampToValueAtTime(0.1, when + 0.004);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
    tone.connect(toneGain);
    toneGain.connect(this.effectBus);
    tone.start(when);
    tone.stop(when + 0.14);

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.gain.disconnect();
      noiseGain.disconnect();
    };
    tone.onended = () => {
      tone.disconnect();
      toneGain.disconnect();
    };

    this.emitSoundEvent("powerCut", when, "signal", {
      envelope: stages
    });
    return when;
  }
}
