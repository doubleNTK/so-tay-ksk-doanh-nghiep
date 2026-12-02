/* Soạn 4 đoạn nhạc nền lặp liền mạch cho 4 gói khám, xuất WAV mono 22 050 Hz 16-bit.
   Toàn bộ âm thanh được tổng hợp bằng mã (không dùng mẫu âm thanh có bản quyền).
   Chạy: node tools/nhac/soan-nhac.js   → ghi vào assets/audio/goi-*.wav */
'use strict';
const fs = require('fs');
const path = require('path');

const SR = 22050;
const OUT = path.join(__dirname, '..', '..', 'assets', 'audio');
const TAU = Math.PI * 2;

/* ---------- Cao độ ---------- */
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function hz(name) {
  const m = /^([A-G][b#]?)(-?\d)$/.exec(name);
  const midi = (Number(m[2]) + 1) * 12 + NOTE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/* ---------- Bộ đệm vòng: mọi nốt vượt quá cuối đoạn được cộng vòng về đầu → lặp không có vết nối ---------- */
function makeBus(len) { return new Float32Array(len); }
function add(bus, start, samples) {
  const L = bus.length;
  for (let i = 0; i < samples.length; i++) { bus[(start + i) % L] += samples[i]; }
}

/* ---------- Nhạc cụ ---------- */
function env(i, a, d) { // tấn công tuyến tính, tắt dần hàm mũ
  const t = i / SR;
  return (t < a ? t / a : 1) * Math.exp(-(t) / d);
}
function bell(f, vel, dur) {
  const n = Math.round(SR * (dur || 2.6));
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const e = env(i, 0.004, 0.9);
    o[i] = vel * e * (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.25) + 0.08 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t / 0.1));
  }
  return o;
}
function epiano(f, vel, dur) {
  const n = Math.round(SR * (dur || 2.4));
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const idx = 1.6 * Math.exp(-t / 0.35);
    const e = env(i, 0.006, 1.1);
    o[i] = vel * e * Math.sin(TAU * f * t + idx * Math.sin(TAU * f * t)) * (0.85 + 0.15 * Math.sin(TAU * 4.5 * t));
  }
  return o;
}
function piano(f, vel, dur) {
  const n = Math.round(SR * (dur || 3.5));
  const o = new Float32Array(n);
  const h = [1, 0.5, 0.28, 0.16, 0.08, 0.05];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let s = 0;
    for (let k = 0; k < h.length; k++) {
      const fk = f * (k + 1) * (1 + 0.0004 * k * k);
      if (fk > SR / 2.2) { break; }
      s += h[k] * Math.sin(TAU * fk * t) * Math.exp(-t / (1.6 / (1 + k * 0.7)));
    }
    o[i] = vel * s * (t < 0.003 ? t / 0.003 : 1) * 0.55;
  }
  return o;
}
function pad(f, vel, dur, attack, release) {
  const n = Math.round(SR * (dur + release));
  const o = new Float32Array(n);
  const det = [-0.0035, 0, 0.0035];
  const ph = det.map((_, j) => j * 1.3);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let a = t < attack ? Math.sin((t / attack) * Math.PI / 2) : 1;
    if (t > dur) { a *= Math.exp(-(t - dur) / (release / 4)); }
    let s = 0;
    for (let j = 0; j < det.length; j++) {
      const fj = f * (1 + det[j]);
      for (let k = 1; k <= 5; k++) {
        if (fj * k > SR / 2.4) { break; }
        s += Math.sin(TAU * fj * k * t + ph[j] * k) / Math.pow(k, 1.6);
      }
    }
    o[i] = vel * a * s / 3 * (0.9 + 0.1 * Math.sin(TAU * 0.25 * t));
  }
  return o;
}
function bass(f, vel, dur) {
  const n = Math.round(SR * (dur + 0.4));
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let a = (t < 0.01 ? t / 0.01 : 1) * Math.exp(-t / 2.2);
    if (t > dur) { a *= Math.exp(-(t - dur) / 0.08); }
    o[i] = vel * a * (Math.sin(TAU * f * t) + 0.18 * Math.sin(TAU * 2 * f * t));
  }
  return o;
}

/* ---------- Hồi âm Schroeder, xử lý vòng để đuôi hồi âm cũng nối liền ---------- */
function reverb(dry, mix, size) {
  const L = dry.length;
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: Math.round(d * size * SR / 44100), buf: null, i: 0 }));
  const aps = [225, 556].map((d) => ({ d: Math.round(d * SR / 44100), buf: null, i: 0 }));
  combs.forEach((c) => { c.buf = new Float32Array(c.d); });
  aps.forEach((a) => { a.buf = new Float32Array(a.d); });
  const wet = new Float32Array(L);
  for (let pass = 0; pass < 3; pass++) {           // chạy 3 vòng, giữ vòng cuối (trạng thái ổn định)
    for (let n = 0; n < L; n++) {
      const x = dry[n];
      let y = 0;
      for (const c of combs) { const out = c.buf[c.i]; c.buf[c.i] = x + out * 0.8; c.i = (c.i + 1) % c.d; y += out; }
      y /= combs.length;
      for (const a of aps) { const b = a.buf[a.i]; const v = y + b * 0.5; a.buf[a.i] = v; y = b - v * 0.5; a.i = (a.i + 1) % a.d; }
      if (pass === 2) { wet[n] = y; }
    }
  }
  const out = new Float32Array(L);
  for (let n = 0; n < L; n++) { out[n] = dry[n] * (1 - mix * 0.5) + wet[n] * mix; }
  return out;
}

/* ---------- Ghi WAV ---------- */
function writeWav(file, data, peak) {
  let m = 0;
  for (const v of data) { m = Math.max(m, Math.abs(v)); }
  const g = peak / m;
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + data.length * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) {
    const s = Math.max(-1, Math.min(1, data[i] * g));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
  return (buf.length / 1024).toFixed(0) + ' KB, ' + (data.length / SR).toFixed(2) + ' s';
}

/* ---------- Bản nhạc ---------- */
function compose(spec) {
  const beat = 60 / spec.bpm;
  const L = Math.round(spec.beats * beat * SR);
  const bus = makeBus(L);
  const at = (b) => Math.round(b * beat * SR);
  spec.write({ add: (b, s) => add(bus, at(b), s), beat, hz });
  return reverb(bus, spec.wet, spec.room);
}

const TRACKS = [
  { // Nhân viên: tươi sáng, Đô trưởng, chuông rải hợp âm
    file: 'goi-nhan-vien.wav', bpm: 92, beats: 32, wet: 0.35, room: 0.9,
    write({ add, beat, hz }) {
      const prog = [['C4', 'E4', 'G4', 'C5'], ['G3', 'D4', 'G4', 'B4'], ['A3', 'E4', 'A4', 'C5'], ['F3', 'C4', 'F4', 'A4']];
      const roots = ['C3', 'G2', 'A2', 'F2'];
      prog.forEach((ch, c) => {
        for (let r = 0; r < 2; r++) { // mỗi hợp âm 2 ô nhịp
          const b0 = c * 8 + r * 4;
          const order = [0, 1, 2, 3, 2, 1, 2, 3];
          order.forEach((k, j) => add(b0 + j * 0.5, bell(hz(ch[k]), j === 0 ? 0.32 : 0.22)));
        }
        add(c * 8, pad(hz(roots[c]) * 2, 0.18, 8 * beat - 0.2, 0.8, 1.6));
        add(c * 8, bass(hz(roots[c]), 0.35, 3.8 * beat));
        add(c * 8 + 4, bass(hz(roots[c]), 0.3, 3.8 * beat));
      });
      const mel = [[0, 'E5'], [1.5, 'G5'], [3, 'E5'], [8, 'D5'], [9.5, 'G5'], [11, 'B4'], [16, 'C5'], [17.5, 'E5'], [19, 'A5'], [24, 'A5'], [25.5, 'G5'], [27, 'F5'], [28.5, 'E5']];
      mel.forEach(([b, n]) => add(b, bell(hz(n), 0.3, 3)));
    }
  },
  { // Trưởng phòng: ấm áp, Fa trưởng, đàn điện
    file: 'goi-truong-phong.wav', bpm: 84, beats: 32, wet: 0.4, room: 1,
    write({ add, beat, hz }) {
      const prog = [['F3', 'A3', 'C4', 'E4'], ['D3', 'F3', 'A3', 'C4'], ['Bb2', 'D3', 'F3', 'A3'], ['C3', 'E3', 'G3', 'Bb3']];
      const roots = ['F2', 'D2', 'Bb1', 'C2'];
      prog.forEach((ch, c) => {
        const b0 = c * 8;
        [0, 2.5, 4, 6.5].forEach((b, j) => ch.forEach((n, k) => add(b0 + b + k * 0.03, epiano(hz(n), j % 2 ? 0.13 : 0.17))));
        add(b0, bass(hz(roots[c]), 0.4, 2.8 * beat));
        add(b0 + 3, bass(hz(roots[c]) * 1.5, 0.25, 0.9 * beat));
        add(b0 + 4, bass(hz(roots[c]), 0.35, 3.8 * beat));
        add(b0, pad(hz(roots[c]) * 4, 0.08, 8 * beat - 0.3, 1.2, 1.8));
      });
      const mel = [[1, 'C5'], [2, 'A4'], [3, 'C5'], [5, 'F5'], [9, 'A4'], [10, 'F4'], [11, 'A4'], [13, 'D5'], [17, 'D5'], [18, 'C5'], [19, 'Bb4'], [21, 'A4'], [25, 'G4'], [26, 'Bb4'], [27, 'C5'], [29, 'E5']];
      mel.forEach(([b, n]) => add(b, epiano(hz(n), 0.24, 2.8)));
    }
  },
  { // Giám đốc: trầm, Rê trưởng, nền dây + bass
    file: 'goi-giam-doc.wav', bpm: 76, beats: 32, wet: 0.5, room: 1.1,
    write({ add, beat, hz }) {
      const prog = [['D3', 'A3', 'D4', 'F#4'], ['B2', 'F#3', 'B3', 'D4'], ['G2', 'D3', 'G3', 'B3'], ['A2', 'E3', 'A3', 'C#4']];
      const roots = ['D2', 'B1', 'G1', 'A1'];
      prog.forEach((ch, c) => {
        const b0 = c * 8;
        ch.forEach((n) => add(b0, pad(hz(n), 0.16, 8 * beat - 0.2, 1.8, 2.4)));
        [0, 3, 4, 7].forEach((b, j) => add(b0 + b, bass(hz(roots[c]) * (j === 3 ? 1.5 : 1), j % 2 ? 0.22 : 0.42, (j % 2 ? 0.9 : 2.8) * beat)));
      });
      const mel = [[2, 'A4'], [3, 'F#4'], [6, 'D5'], [10, 'D5'], [11, 'B4'], [14, 'F#4'], [18, 'G4'], [19, 'B4'], [22, 'D5'], [26, 'C#5'], [27, 'A4'], [30, 'E4']];
      mel.forEach(([b, n]) => add(b, piano(hz(n), 0.32, 3.5)));
    }
  },
  { // Chủ tịch: trang trọng, Mi giáng trưởng, nền dày + dương cầm thưa
    file: 'goi-chu-tich.wav', bpm: 66, beats: 24, wet: 0.55, room: 1.2,
    write({ add, beat, hz }) {
      const prog = [['Eb3', 'Bb3', 'Eb4', 'G4'], ['C3', 'G3', 'C4', 'Eb4'], ['Ab2', 'Eb3', 'Ab3', 'C4'], ['Bb2', 'F3', 'Bb3', 'D4']];
      const roots = ['Eb2', 'C2', 'Ab1', 'Bb1'];
      prog.forEach((ch, c) => {
        const b0 = c * 6;
        ch.forEach((n) => add(b0, pad(hz(n), 0.15, 6 * beat - 0.2, 2.2, 3)));
        add(b0, pad(hz(ch[0]) * 2, 0.06, 6 * beat - 0.2, 2.5, 3));
        add(b0, bass(hz(roots[c]), 0.45, 5.6 * beat));
        add(b0, piano(hz(ch[1]) / 2 * 2, 0.16, 4));
        add(b0 + 0.02, piano(hz(ch[2]), 0.14, 4));
      });
      const mel = [[1, 'G5'], [2, 'Bb5'], [4, 'Eb5'], [7, 'G5'], [8, 'Eb5'], [10, 'C5'], [13, 'C5'], [14, 'Eb5'], [16, 'Ab5'], [19, 'F5'], [20, 'D5'], [22, 'Bb4']];
      mel.forEach(([b, n]) => add(b, piano(hz(n), 0.3, 4.5)));
    }
  }
];

fs.mkdirSync(OUT, { recursive: true });
for (const t of TRACKS) {
  const data = compose(t);
  console.log(t.file + ': ' + writeWav(path.join(OUT, t.file), data, 0.72));
}
