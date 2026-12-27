/* Stick Clash — silnik: pomocnicze funkcje, dźwięk, tło, cząstki tła */
'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const sign = v => (v < 0 ? -1 : 1);
const approach = (v, target, maxDelta) => {
  if (v < target) return Math.min(v + maxDelta, target);
  if (v > target) return Math.max(v - maxDelta, target);
  return target;
};
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const fmtTime = sec => {
  sec = Math.max(0, Math.ceil(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Canvas i tło ---------- */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, groundY = 0, S = 1;
let bgCanvas = null;
let embers = [];

function resizeCanvas() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = clamp(Math.min(W / 1000, H / 650), 0.68, 1.32);
  groundY = Math.round(H * (H < 540 ? 0.66 : (H / W > 1.35 ? 0.72 : 0.79)));
  buildBackground();
  makeEmbers();
}

function cloud(b, x, y, w, h, color) {
  b.fillStyle = color;
  b.beginPath();
  b.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, TAU);
  b.ellipse(x - w * 0.24, y + h * 0.12, w * 0.3, h * 0.4, 0, 0, TAU);
  b.ellipse(x + w * 0.27, y + h * 0.16, w * 0.34, h * 0.36, 0, 0, TAU);
  b.fill();
}

function drawPagoda(b, x, base, s, color) {
  b.fillStyle = color;
  b.fillRect(x - 9 * s, base - 70 * s, 18 * s, 70 * s);
  for (let i = 0; i < 4; i++) {
    const y = base - 22 * s - i * 17 * s;
    const w = (30 - i * 4.5) * s;
    b.beginPath();
    b.moveTo(x - w, y);
    b.quadraticCurveTo(x - w * 0.35, y - 5 * s, x, y - 12 * s);
    b.quadraticCurveTo(x + w * 0.35, y - 5 * s, x + w, y);
    b.quadraticCurveTo(x + w * 0.7, y + 3 * s, x + w * 0.55, y + 3 * s);
    b.lineTo(x - w * 0.55, y + 3 * s);
    b.quadraticCurveTo(x - w * 0.7, y + 3 * s, x - w, y);
    b.fill();
  }
  b.fillRect(x - 1.6 * s, base - 102 * s, 3.2 * s, 22 * s);
}

function buildBackground() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const b = c.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rnd = mulberry32(90210);
  const u = clamp(Math.min(W, H) / 720, 0.55, 1.35);

  // niebo
  let g = b.createLinearGradient(0, 0, 0, groundY);
  g.addColorStop(0, '#050a16');
  g.addColorStop(0.32, '#0a162e');
  g.addColorStop(0.58, '#1f2149');
  g.addColorStop(0.78, '#5e2f55');
  g.addColorStop(0.93, '#c25c58');
  g.addColorStop(1, '#f29a63');
  b.fillStyle = g;
  b.fillRect(0, 0, W, groundY + 2);

  // gwiazdy
  for (let i = 0; i < 110; i++) {
    const x = rnd() * W, y = rnd() * groundY * 0.62;
    const r = rnd() * 1.3 + 0.25;
    b.globalAlpha = (0.25 + rnd() * 0.65) * (1 - y / (groundY * 0.72));
    b.fillStyle = rnd() < 0.2 ? '#aee8ff' : '#fff4dc';
    b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill();
  }
  b.globalAlpha = 1;

  // księżyc z poświatą
  const mx = W * 0.76, my = groundY * 0.32, mr = Math.min(W, H) * 0.135;
  let halo = b.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.6);
  halo.addColorStop(0, 'rgba(255,205,150,.36)');
  halo.addColorStop(0.35, 'rgba(255,150,125,.13)');
  halo.addColorStop(1, 'rgba(255,130,110,0)');
  b.fillStyle = halo;
  b.beginPath(); b.arc(mx, my, mr * 3.6, 0, TAU); b.fill();
  let mg = b.createLinearGradient(mx - mr, my - mr, mx + mr, my + mr);
  mg.addColorStop(0, '#fff4d6');
  mg.addColorStop(0.55, '#ffd9a3');
  mg.addColorStop(1, '#f39a78');
  b.fillStyle = mg;
  b.beginPath(); b.arc(mx, my, mr, 0, TAU); b.fill();
  b.save();
  b.beginPath(); b.arc(mx, my, mr, 0, TAU); b.clip();
  b.fillStyle = 'rgba(150,70,70,.13)';
  [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.42, 0.2], [0.45, -0.3, 0.1], [-0.55, 0.2, 0.12]].forEach(([dx, dy, rr]) => {
    b.beginPath(); b.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); b.fill();
  });
  b.restore();

  // chmury
  b.save();
  cloud(b, W * 0.62, groundY * 0.42, 260 * u, 24 * u, 'rgba(255,160,130,.10)');
  cloud(b, W * 0.88, groundY * 0.50, 220 * u, 20 * u, 'rgba(255,140,130,.10)');
  cloud(b, W * 0.26, groundY * 0.37, 200 * u, 18 * u, 'rgba(150,160,220,.07)');
  cloud(b, W * 0.74, groundY * 0.36, 190 * u, 14 * u, 'rgba(50,30,70,.35)');
  b.restore();

  // pasmo gór
  const drawRidge = (base, amp, color, seedStep) => {
    b.fillStyle = color;
    b.beginPath();
    b.moveTo(0, groundY + 2);
    let y = base;
    for (let x = 0; x <= W + 40; x += seedStep) {
      y = base - Math.abs(Math.sin(x * 0.0043 + amp) * amp * 1.4 + Math.sin(x * 0.011 + amp * 2) * amp * 0.5);
      b.lineTo(x, y);
    }
    b.lineTo(W, groundY + 2);
    b.closePath(); b.fill();
  };
  drawRidge(groundY - 70 * u, 90 * u, '#2b1f45', 34);
  drawRidge(groundY - 34 * u, 66 * u, '#1b1936', 26);

  // panorama miasta i pagody
  const sil = '#0b1428';
  const base = groundY + 2;
  let x = -10;
  while (x < W + 20) {
    const bw = (rnd() * 26 + 16) * u;
    const bh = (rnd() * 46 + 16) * u;
    b.fillStyle = sil;
    b.fillRect(x, base - bh, bw, bh);
    if (rnd() < 0.3) {
      b.fillRect(x + bw * 0.45, base - bh - 12 * u, 1.6 * u, 12 * u);
    }
    // okna
    for (let wy = base - bh + 7 * u; wy < base - 8 * u; wy += 9 * u) {
      for (let wx = x + 4 * u; wx < x + bw - 4 * u; wx += 8 * u) {
        if (rnd() < 0.3) {
          b.fillStyle = rnd() < 0.75 ? 'rgba(255,196,110,.55)' : 'rgba(110,220,255,.45)';
          b.fillRect(wx, wy, 3 * u, 3.5 * u);
        }
      }
    }
    x += bw + rnd() * 7 * u;
  }
  b.fillStyle = sil;
  drawPagoda(b, W * 0.145, base, 1.05 * u, sil);
  drawPagoda(b, W * 0.885, base, 0.82 * u, sil);
  if (W > 760) drawPagoda(b, W * 0.63, base, 0.62 * u, '#0e1730');
  b.fillRect(0, base - 9 * u, W, 10 * u);

  // mgła przy horyzoncie
  g = b.createLinearGradient(0, groundY - 90 * u, 0, groundY);
  g.addColorStop(0, 'rgba(255,150,110,0)');
  g.addColorStop(1, 'rgba(255,165,115,.22)');
  b.fillStyle = g;
  b.fillRect(0, groundY - 90 * u, W, 90 * u);

  // podłoga dachu
  g = b.createLinearGradient(0, groundY, 0, H);
  g.addColorStop(0, '#17263c');
  g.addColorStop(0.35, '#0c1626');
  g.addColorStop(1, '#050910');
  b.fillStyle = g;
  b.fillRect(0, groundY, W, H - groundY);

  // linie perspektywy
  b.save();
  b.beginPath(); b.rect(0, groundY, W, H - groundY); b.clip();
  const vx = W * 0.5, vy = groundY - H * 0.24;
  for (let i = -14; i <= 14; i++) {
    const bx = W * 0.5 + i * W * 0.085;
    b.strokeStyle = i % 2 === 0 ? 'rgba(110,205,235,.085)' : 'rgba(110,205,235,.045)';
    b.lineWidth = 1;
    b.beginPath(); b.moveTo(vx + (bx - vx) * 0.22, groundY); b.lineTo(vx + (bx - vx) * 2.3, H); b.stroke();
  }
  for (let i = 1; i <= 7; i++) {
    const t = Math.pow(i / 7, 1.8);
    const ly = groundY + (H - groundY) * t + 0.5;
    b.strokeStyle = `rgba(120,210,235,${0.11 - t * 0.06})`;
    b.beginPath(); b.moveTo(0, ly); b.lineTo(W, ly); b.stroke();
  }
  // miękkie odbicie blasku horyzontu na podłodze
  const refl = b.createRadialGradient(W * 0.5, groundY + 6, 10, W * 0.5, groundY + 6, Math.max(W * 0.42, H * 0.5));
  refl.addColorStop(0, 'rgba(255,170,125,.15)');
  refl.addColorStop(0.5, 'rgba(255,155,120,.06)');
  refl.addColorStop(1, 'rgba(255,150,115,0)');
  b.fillStyle = refl;
  b.fillRect(0, groundY, W, H - groundY);
  b.restore();

  // krawędź dachu
  g = b.createLinearGradient(0, groundY - 3, 0, groundY + 8);
  g.addColorStop(0, 'rgba(255,200,150,.85)');
  g.addColorStop(0.35, 'rgba(255,150,110,.55)');
  g.addColorStop(1, 'rgba(10,18,32,0)');
  b.fillStyle = g;
  b.fillRect(0, groundY - 3, W, 11);
  b.fillStyle = 'rgba(180,235,255,.16)';
  b.fillRect(0, groundY + 5, W, 1.5);

  // dachówki na krawędzi
  for (let tx = 0; tx < W; tx += 46 * u) {
    b.fillStyle = 'rgba(4,9,18,.5)';
    b.beginPath();
    b.ellipse(tx + 12 * u, groundY + 7, 24 * u, 6 * u, 0, 0, Math.PI);
    b.fill();
    b.strokeStyle = 'rgba(255,190,140,.14)';
    b.lineWidth = 1;
    b.beginPath(); b.ellipse(tx + 12 * u, groundY + 6, 24 * u, 6 * u, 0, 0, Math.PI); b.stroke();
  }

  // latarnie po bokach
  const lantern = (lx, flip) => {
    const hgt = 170 * u;
    b.fillStyle = '#081120';
    b.fillRect(lx - 4 * u, groundY - hgt, 8 * u, hgt);
    b.fillRect(lx - 12 * u, groundY - 8 * u, 24 * u, 8 * u);
    b.fillRect(lx - 22 * u, groundY - hgt + 12 * u, 44 * u, 5 * u);
    b.beginPath(); b.moveTo(lx - 26 * u, groundY - hgt + 12 * u); b.lineTo(lx, groundY - hgt - 4 * u); b.lineTo(lx + 26 * u, groundY - hgt + 12 * u); b.closePath(); b.fill();
    const px = lx + flip * 22 * u, py = groundY - hgt + 28 * u;
    const lg = b.createRadialGradient(px, py, 1, px, py, 46 * u);
    lg.addColorStop(0, 'rgba(255,196,110,.5)');
    lg.addColorStop(0.3, 'rgba(255,160,90,.2)');
    lg.addColorStop(1, 'rgba(255,140,70,0)');
    b.fillStyle = lg;
    b.beginPath(); b.arc(px, py, 46 * u, 0, TAU); b.fill();
    b.fillStyle = '#ffcf87';
    b.fillRect(px - 5 * u, py - 7 * u, 10 * u, 14 * u);
    b.strokeStyle = '#081120'; b.lineWidth = 2 * u;
    b.strokeRect(px - 5 * u, py - 7 * u, 10 * u, 14 * u);
  };
  lantern(W * 0.028, 1);
  lantern(W * 0.972, -1);

  // winieta
  const vg = b.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.5)');
  b.fillStyle = vg;
  b.fillRect(0, 0, W, H);

  bgCanvas = c;
}

function makeEmbers() {
  embers = [];
  const n = Math.round(clamp(W / 55, 14, 34));
  for (let i = 0; i < n; i++) {
    embers.push({
      x: rand(0, W), y: rand(H * 0.25, H * 1.05),
      r: rand(0.7, 2.2), vy: rand(8, 30), drift: rand(-10, 10),
      phase: rand(0, TAU), speed: rand(0.5, 1.6),
      color: Math.random() < 0.6 ? '255,185,115' : '120,220,255'
    });
  }
}

function updateEmbers(dt) {
  for (const p of embers) {
    p.y -= p.vy * dt;
    p.x += (p.drift + Math.sin(p.phase) * 14) * dt;
    p.phase += dt * p.speed;
    if (p.y < -10) { p.y = H + 8; p.x = rand(0, W); }
    if (p.x < -10) p.x = W + 8;
    if (p.x > W + 10) p.x = -8;
  }
}

function drawEmbers(c2) {
  c2.save();
  c2.globalCompositeOperation = 'lighter';
  for (const p of embers) {
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(p.phase * 2));
    c2.fillStyle = `rgba(${p.color},${a.toFixed(3)})`;
    c2.beginPath(); c2.arc(p.x, p.y, p.r, 0, TAU); c2.fill();
  }
  c2.restore();
}

/* ---------- Syntezowane dźwięki (WebAudio, bez plików) ---------- */
const Sound = {
  ac: null, master: null, noiseBuf: null,
  enabled: true,
  init() {
    try {
      if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = this.enabled ? 0.42 : 0;
      this.master.connect(this.ac.destination);
      const len = this.ac.sampleRate;
      this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { this.ac = null; }
  },
  setEnabled(v) {
    this.enabled = v;
    if (this.master) this.master.gain.value = v ? 0.42 : 0;
  },
  toggle() { this.setEnabled(!this.enabled); return this.enabled; },
  tone(f0, dur, opt = {}) {
    if (!this.ac || !this.enabled) return;
    const t0 = this.ac.currentTime + (opt.delay || 0);
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (opt.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.f1), t0 + dur);
    const vol = opt.vol == null ? 0.2 : opt.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opt.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  },
  noise(dur, opt = {}) {
    if (!this.ac || !this.enabled || !this.noiseBuf) return;
    const t0 = this.ac.currentTime + (opt.delay || 0);
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ac.createBiquadFilter();
    f.type = opt.type || 'bandpass';
    f.frequency.setValueAtTime(opt.freq || 1000, t0);
    if (opt.f1) f.frequency.exponentialRampToValueAtTime(opt.f1, t0 + dur);
    f.Q.value = opt.q || 0.8;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(opt.vol == null ? 0.2 : opt.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
  },
  play(name, extra = 0) {
    if (!this.ac || !this.enabled) return;
    switch (name) {
      case 'swish':
        this.noise(0.09, { freq: 900 + extra * 260, f1: 2300 + extra * 400, vol: 0.1, q: 1.4 });
        break;
      case 'swishBig':
        this.noise(0.18, { freq: 500, f1: 1600, vol: 0.17, q: 1.1 });
        break;
      case 'hit':
        this.tone(170 + extra * 14, 0.14, { f1: 52, vol: 0.5, type: 'sine' });
        this.noise(0.09, { freq: 900, vol: 0.32, type: 'lowpass' });
        break;
      case 'hitHeavy':
        this.tone(120, 0.24, { f1: 36, vol: 0.65, type: 'sine' });
        this.noise(0.16, { freq: 700, vol: 0.42, type: 'lowpass' });
        this.tone(420, 0.08, { f1: 180, vol: 0.12, type: 'triangle' });
        break;
      case 'block':
        this.tone(980, 0.07, { f1: 720, vol: 0.14, type: 'triangle' });
        this.noise(0.05, { freq: 3200, vol: 0.14, q: 2 });
        break;
      case 'jump':
        this.tone(260, 0.12, { f1: 520, vol: 0.08, type: 'sine' });
        break;
      case 'land':
        this.noise(0.08, { freq: 260, vol: 0.13, type: 'lowpass' });
        break;
      case 'superCharge':
        this.tone(170, 0.22, { f1: 760, vol: 0.16, type: 'sawtooth' });
        this.tone(340, 0.22, { f1: 1520, vol: 0.06, type: 'sine' });
        break;
      case 'superFire':
        this.noise(0.3, { freq: 2400, f1: 280, vol: 0.26, q: 0.7 });
        this.tone(620, 0.24, { f1: 130, vol: 0.22, type: 'triangle' });
        break;
      case 'superHit':
        this.tone(90, 0.34, { f1: 30, vol: 0.75, type: 'sine' });
        this.noise(0.24, { freq: 1300, f1: 260, vol: 0.46, q: 0.6 });
        break;
      case 'bell':
        this.tone(660, 0.55, { vol: 0.13, type: 'triangle' });
        this.tone(990, 0.5, { vol: 0.06, delay: 0.03 });
        break;
      case 'fight':
        this.tone(880, 0.16, { vol: 0.16, type: 'square' });
        this.tone(1320, 0.34, { vol: 0.15, type: 'triangle', delay: 0.08 });
        break;
      case 'ko':
        this.tone(300, 0.6, { f1: 48, vol: 0.45, type: 'sawtooth' });
        this.noise(0.45, { freq: 900, f1: 120, vol: 0.3, type: 'lowpass' });
        break;
      case 'ui':
        this.tone(700, 0.06, { f1: 920, vol: 0.08, type: 'triangle' });
        break;
      case 'deny':
        this.tone(180, 0.12, { f1: 140, vol: 0.1, type: 'square' });
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.32, { vol: 0.13, type: 'triangle', delay: i * 0.11 }));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.36, { vol: 0.12, type: 'triangle', delay: i * 0.13 }));
        break;
    }
  }
};
