import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates the incoming-call ringtone as a WAV.
 *
 * Synthesised rather than shipped as a binary blob so the tone is reviewable
 * and regenerable: the parameters below *are* the asset. It is deliberately a
 * plain ringback — two tones and a pause, the cadence a phone has always had —
 * and is meant to be replaced by a designed one when there is a sound direction.
 *
 * Run: node scripts/make-ringtone.mjs
 */

// Half of CD quality. A ring is two sine waves; the extra bandwidth would only
// double the file for nothing a listener could hear.
const SAMPLE_RATE = 22_050;

/** The North American ringback pair. Two tones beat against each other. */
const TONES_HZ = [440, 480];

/** One second of ring, two of silence — long enough to read as a phone. */
const RING_SEC = 1;
const SILENCE_SEC = 2;

/** Headroom below clipping, since two tones sum. */
const AMPLITUDE = 0.3;

/** Fade at each edge, in samples. Without it the tone starts with a click. */
const FADE = Math.round(SAMPLE_RATE * 0.01);

function samples() {
  const ringCount = Math.round(SAMPLE_RATE * RING_SEC);
  const silenceCount = Math.round(SAMPLE_RATE * SILENCE_SEC);
  const out = new Int16Array(ringCount + silenceCount);

  for (let i = 0; i < ringCount; i += 1) {
    const t = i / SAMPLE_RATE;
    const wave = TONES_HZ.reduce((sum, hz) => sum + Math.sin(2 * Math.PI * hz * t), 0);

    // Ramp in and out so the loop point is silent rather than a click.
    const edge = Math.min(i, ringCount - 1 - i);
    const gain = edge >= FADE ? 1 : edge / FADE;

    out[i] = Math.round((wave / TONES_HZ.length) * AMPLITUDE * gain * 32767);
  }

  // The tail stays zeroed — that is the pause.
  return out;
}

function wav(pcm) {
  const dataBytes = pcm.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM header size
  buffer.writeUInt16LE(1, 20); // PCM, uncompressed
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < pcm.length; i += 1) buffer.writeInt16LE(pcm[i], 44 + i * 2);

  return buffer;
}

const target = path.join(process.cwd(), 'assets', 'audio', 'ringtone.wav');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, wav(samples()));

console.log(`wrote ${target} (${(fs.statSync(target).size / 1024).toFixed(0)} KB)`);
