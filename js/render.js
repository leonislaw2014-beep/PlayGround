/* Stick Clash — rysowanie walczących stickmanów, pocisków i efektów */
'use strict';

const RIG = { hipBase: -64, leg1: 38, leg2: 39, arm1: 29, arm2: 29, headR: 16 };

function makePose(over = {}) {
  return Object.assign({
    hfX: 30, hfY: -112, hbX: 11, hbY: -103,
    ffX: 20, ffY: 0, fbX: -20, fbY: 0,
    hipX: 0, hipY: 0, lean: 2, headTilt: 0
  }, over);
}

function lerpPose(cur, tgt, t) {
  for (const k in tgt) cur[k] = lerp(cur[k], tgt[k], t);
}

function blendPoses(a, b, t) {
  const out = {};
  for (const k in a) out[k] = lerp(a[k], b[k], t);
  return out;
}

/* Dwusegmentowe IK: zwraca kolano/łokieć i końcowy punkt */
function solveJoint(root, target, l1, l2, bend) {
  let dx = target.x - root.x, dy = target.y - root.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const d = clamp(dist, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.02);
  const a = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = a + bend * Math.acos(cosA);
  return {
    joint: { x: root.x + Math.cos(ang) * l1, y: root.y + Math.sin(ang) * l1 },
    end: { x: root.x + (dx / dist) * d, y: root.y + (dy / dist) * d }
  };
}

function guardPose(breath) {
  return makePose({
    hfX: 31, hfY: -115 + breath * 1.3,
    hbX: 12, hbY: -104 + breath * 1.1,
    hipY: breath * 0.55
  });
}

function computeTargetPose(f) {
  const t = f.animTime;
  const breath = Math.sin(t * 2.6);
  const base = guardPose(breath);

  if (f.state === 'ko') {
    return makePose({
      hfX: 40, hfY: -128, hbX: 2, hbY: -116,
      ffX: 30, ffY: -10, fbX: -24, fbY: -4,
      hipX: 0, hipY: 2, lean: -10, headTilt: -0.12
    });
  }

  if (f.victory && f.state !== 'ko') {
    const b = Math.sin(t * 4);
    return makePose({
      hfX: 27, hfY: -178 + b * 3, hbX: -17, hbY: -174 - b * 3,
      ffX: 21, ffY: 0, fbX: -21, fbY: 0,
      hipY: b * 0.8, lean: -1, headTilt: 0.02
    });
  }

  if (f.state === 'hurt') {
    const k = clamp(f.hurtTime / Math.max(0.01, f.hurtDur), 0, 1);
    const w = 0.45 + 0.55 * k;
    return makePose({
      hfX: 39 + 7 * w, hfY: -132 - 3 * w, hbX: 1, hbY: -95,
      ffX: 14, ffY: 0, fbX: -27, fbY: -9 * w,
      hipX: -8 * w, hipY: 3, lean: -19 * w, headTilt: -0.14 * w
    });
  }

  if (f.state === 'block') {
    return makePose({
      hfX: 27, hfY: -126, hbX: 22, hbY: -100,
      ffX: 22, ffY: 0, fbX: -22, fbY: 0,
      hipX: -2, hipY: 7, lean: 6, headTilt: 0.05
    });
  }

  if (f.state === 'attack' && f.attackDef) {
    return computeAttackPose(f);
  }

  if (f.state === 'special') {
    const st = f.specialTime;
    if (st < 0.16) {
      const k = easeOut(clamp(st / 0.16, 0, 1));
      return makePose({
        hfX: 31 - 33 * k, hfY: -115 - 2 * k, hbX: 12 - 12 * k, hbY: -104 - 6 * k,
        hipX: -2 * k, hipY: 7 * k, lean: 2 - 7 * k, ffX: 22, fbX: -24, headTilt: 0.03
      });
    }
    const wind = clamp((st - 0.16) / 0.62, 0, 1);
    const out = easeOut(clamp((st - 0.22) / 0.16, 0, 1));
    const hold = st < 0.42 ? 1 : 1 - easeInOut(clamp((st - 0.42) / 0.16, 0, 1));
    const wave = Math.sin(wind * 30) * 0.6;
    return makePose({
      hfX: 24 + 6 * out, hfY: -113 + wave, hbX: 12 + 44 * out, hbY: -104 - 6 * out,
      hipX: 4 * out, hipY: 3 * (1 - out), lean: 2 + 11 * out, ffX: 20, fbX: -20,
      headTilt: 0.03 * out
    });
  }

  if (!f.grounded && f.state === 'jump') {
    if (f.vy < 80) {
      return makePose({
        hfX: 27, hfY: -124, hbX: 5, hbY: -108,
        ffX: 24, ffY: -27, fbX: -13, fbY: -12,
        hipY: 3, lean: 5, headTilt: 0.02
      });
    }
    return makePose({
      hfX: 37, hfY: -131, hbX: 7, hbY: -112,
      ffX: 24, ffY: -11, fbX: -22, fbY: -25,
      hipY: 2, lean: -2, headTilt: -0.02
    });
  }

  if (Math.abs(f.vx) > 26 * S) {
    const sw = Math.sin(f.walkCycle);
    return makePose({
      ffX: 19 + sw * 18, ffY: -Math.max(0, sw) * 7,
      fbX: -19 - sw * 18, fbY: -Math.max(0, -sw) * 7,
      hfX: 31 - sw * 4, hfY: -115 + breath * 1.2,
      hbX: 12 + sw * 4, hbY: -104 + breath,
      hipY: Math.abs(sw) * 2.3 + breath * 0.3,
      hipX: 0, lean: 4, headTilt: 0.015
    });
  }

  return base;
}

function computeAttackPose(f) {
  const def = f.attackDef, at = f.attackTime;
  let phase = 'wind', u = 0;
  if (at < def.active[0]) { phase = 'wind'; u = at / def.active[0]; }
  else if (at < def.active[1]) { phase = 'strike'; u = (at - def.active[0]) / (def.active[1] - def.active[0]); }
  else { phase = 'back'; u = clamp((at - def.active[1]) / (def.dur - def.active[1]), 0, 1); }
  const breath = Math.sin(f.animTime * 2.6);

  if (f.attackStep === 0) { // prosty
    let e;
    if (phase === 'wind') e = -0.28 * easeOut(u);
    else if (phase === 'strike') e = easeOut(u);
    else e = 1 - easeInOut(u);
    return makePose({
      hfX: 31 + e * 38, hfY: -115 + e * 2,
      hbX: 12 - e * 3, hbY: -104,
      ffX: 20 + e * 7, ffY: 0, fbX: -20, fbY: 0,
      hipX: e * 4, hipY: 1 + breath * 0.3, lean: 2 + e * 7, headTilt: 0.02
    });
  }
  if (f.attackStep === 1) { // sierpowy
    let e;
    if (phase === 'wind') e = -0.3 * easeOut(u);
    else if (phase === 'strike') e = easeOut(u);
    else e = 1 - easeInOut(u);
    return makePose({
      hfX: 31 - e * 28, hfY: -114 + e * 2, hbX: 12 + e * 58, hbY: -104 - e * 3,
      ffX: 20 + e * 5, ffY: 0, fbX: -20 - e * 3, fbY: 0,
      hipX: 1 + e * 3, hipY: 1 + breath * 0.3, lean: 2 + e * 10, headTilt: 0.03
    });
  }
  // kopniak
  if (phase === 'wind') {
    const k = easeOut(u);
    return makePose({
      hfX: 31 - k * 12, hfY: -115 - k * 5, hbX: 12 + k * 14, hbY: -104 - k * 4,
      ffX: 20 + k * 20, ffY: -k * 38, fbX: -19, fbY: 0,
      hipX: -k * 3, hipY: -k * 1, lean: 2 - k * 8, headTilt: -0.02
    });
  }
  const k = phase === 'strike' ? easeOut(u) : 1 - easeInOut(u);
  return makePose({
    hfX: 19 - k * 14, hfY: -120 + k * 7, hbX: 26 + k * 18, hbY: -108 - k * 12,
    ffX: 40 + k * 56, ffY: -38 - k * 32, fbX: -10, fbY: 0,
    hipX: -3 + k * 9, hipY: -1, lean: -6 - k * 13, headTilt: -0.05
  });
}

function limbPath(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
}

function drawLimb(points, width, color, glow, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(3,7,15,.9)';
  ctx.lineWidth = width + 6;
  limbPath(points); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 11;
  limbPath(points); ctx.stroke();
  ctx.shadowBlur = 0;
  // delikatny rozbłysk na krawędzi
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = Math.max(1.2, width * 0.2);
  limbPath(points); ctx.stroke();
  ctx.restore();
}

function drawSwoosh(f, accent) {
  if (f.state !== 'attack' || !f.attackDef) return;
  const def = f.attackDef;
  if (f.attackTime < def.active[0] * 0.7 || f.attackTime > def.active[1]) return;
  const k = clamp((f.attackTime - def.active[0] * 0.7) / (def.active[1] - def.active[0] * 0.7), 0, 1);
  const alpha = Math.sin(k * Math.PI) * 0.7;
  ctx.save();
  ctx.lineCap = 'round';
  if (f.attackStep === 2) {
    const g = ctx.createLinearGradient(10, -110, 120, -55);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, f.isEnemy ? `rgba(255,120,120,${alpha})` : `rgba(140,230,255,${alpha})`);
    ctx.strokeStyle = g; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(6, -64, 86 * k + 8, -1.25, -0.12); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.55})`;
    ctx.beginPath(); ctx.arc(6, -64, 74 * k + 8, -1.2, -0.2); ctx.stroke();
  } else {
    const r = 44 + f.attackStep * 8;
    const g = ctx.createLinearGradient(20, -130, 100, -90);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, f.isEnemy ? `rgba(255,120,120,${alpha})` : `rgba(140,230,255,${alpha})`);
    ctx.strokeStyle = g; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(2, -108, r + k * 10, -0.85 - f.attackStep * 0.15, 0.25); ctx.stroke();
  }
  ctx.restore();
}

function drawFighter(f) {
  const s = S;
  const accent = f.isEnemy ? '#ff646c' : '#4fdcff';
  const main = f.isEnemy ? '#fff0ec' : '#f0fbff';
  const glow = f.isEnemy ? 'rgba(255,80,95,.85)' : 'rgba(72,210,255,.85)';

  // cień na ziemi
  const air = clamp((groundY - f.y) / (190 * s), 0, 1);
  ctx.save();
  ctx.globalAlpha = 0.4 * (1 - air * 0.6);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(f.x, groundY + 4 * s, (37 - air * 12) * s, 8 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * s, s);
  if (f.state === 'ko') {
    // upadek w tył wokół stóp (lokalny obrót w stronę przeciwną do kierunku)
    ctx.rotate(-1.44 * easeOut(clamp(f.koTime / 0.55, 0, 1)));
  }

  const P = f.pose;
  const hip = { x: P.hipX, y: RIG.hipBase + P.hipY };
  const neck = { x: P.lean, y: -122 + P.hipY };
  const shoulder = { x: P.lean * 0.82, y: -108 + P.hipY };
  const head = { x: P.lean * 1.12 + 4, y: -141 + P.hipY };
  const headAngle = P.headTilt + P.lean * 0.004;

  const legB = solveJoint(hip, { x: P.fbX, y: P.fbY }, RIG.leg1, RIG.leg2, -1);
  const legF = solveJoint(hip, { x: P.ffX, y: P.ffY }, RIG.leg1, RIG.leg2, -1);
  const armB = solveJoint(shoulder, { x: P.hbX, y: P.hbY }, RIG.arm1, RIG.arm2, 1);
  const armF = solveJoint(shoulder, { x: P.hfX, y: P.hfY }, RIG.arm1, RIG.arm2, 1);

  // aura super
  if (f.state === 'special' && f.specialTime < 0.24) {
    const k = 1 - f.specialTime / 0.24;
    const cx = P.hbX, cy = P.hbY;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 44 * (0.6 + k));
    g.addColorStop(0, f.isEnemy ? 'rgba(255,220,200,.9)' : 'rgba(235,255,255,.95)');
    g.addColorStop(0.35, f.isEnemy ? `rgba(255,100,100,${0.55 * k})` : `rgba(90,215,255,${0.55 * k})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, 44 * (0.6 + k), 0, TAU); ctx.fill();
  }

  drawSwoosh(f, accent);

  // nogi (tylna z tyłu)
  drawLimb([hip, legB.joint, legB.end], 7.5, main, glow, 0.72);
  drawLimb([hip, legF.joint, legF.end], 8, main, glow, 1);
  // buty
  const boot = (pt, dir) => {
    ctx.save();
    ctx.fillStyle = accent;
    ctx.strokeStyle = 'rgba(3,7,15,.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(pt.x + 4 * dir, pt.y - 1.5, 8.5, 5, 0, 0, TAU);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  boot(legB.end, 1);
  boot(legF.end, 1);

  // tors
  drawLimb([hip, shoulder, neck], 9.5, main, glow);

  // szalik / wstęga
  ctx.save();
  const wave = Math.sin(f.animTime * 7 + f.x * 0.02);
  const speedWave = clamp(Math.abs(f.vx) / (220 * s), 0, 1.6);
  const tailX = head.x - 10 - 22 - speedWave * 14;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.shadowColor = accent; ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(head.x - 10, head.y - 3);
  ctx.quadraticCurveTo(tailX, head.y - 12 + wave * 5, tailX - 22 - speedWave * 8, head.y - 2 + wave * 9);
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(head.x - 10, head.y + 1);
  ctx.quadraticCurveTo(tailX + 4, head.y + 5 - wave * 4, tailX - 16 - speedWave * 6, head.y + 14 + wave * 7);
  ctx.stroke();
  ctx.restore();

  // tylna ręka
  drawLimb([shoulder, armB.joint, armB.end], 7.5, main, glow, 0.8);
  // przednia ręka
  drawLimb([shoulder, armF.joint, armF.end], 8, main, glow, 1);

  // rękawice
  const glove = (pt, front) => {
    ctx.save();
    ctx.fillStyle = accent;
    ctx.strokeStyle = 'rgba(3,7,15,.9)';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = accent; ctx.shadowBlur = front ? 14 : 6;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 6.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(pt.x - 1.8, pt.y - 2, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
  };
  glove(armB.end, false);
  glove(armF.end, true);

  // głowa
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  ctx.fillStyle = '#0a1525';
  ctx.strokeStyle = main;
  ctx.lineWidth = 5.2;
  ctx.shadowColor = glow; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(0, 0, RIG.headR, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // opaska
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-15.5, -4); ctx.lineTo(15.5, -4); ctx.stroke();
  // oczy
  ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.shadowColor = accent; ctx.shadowBlur = 8;
  ctx.beginPath(); ctx.moveTo(4, -0.5); ctx.lineTo(11.5, f.isEnemy ? 1.2 : -1); ctx.stroke();
  if (f.isEnemy) { ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(9, 3.4); ctx.stroke(); }
  ctx.restore();

  // błysk bloku
  if (f.state === 'block' && f.blockFlash > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(f.blockFlash * 5, 0, 1);
    const g = ctx.createLinearGradient(26, -140, 44, -70);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(150,230,255,.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(12, -102, 42, -0.95, 0.95); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // wskaźnik pełnej energii
  if (f.energy >= 100 && f.state !== 'ko' && f.state !== 'special') {
    const pulse = 0.5 + 0.5 * Math.sin(f.animTime * 8);
    ctx.save();
    ctx.translate(f.x, f.y - 176 * s - pulse * 4);
    ctx.fillStyle = `rgba(255,214,130,${0.65 + pulse * 0.35})`;
    ctx.shadowColor = '#ffd27a'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(6, 2); ctx.lineTo(0, 0); ctx.lineTo(-6, 2);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawProjectiles(list, s) {
  for (const pr of list) {
    const accent = pr.isEnemy ? '255,100,110' : '90,220,255';
    // smuga
    for (let i = 0; i < pr.trail.length; i++) {
      const p = pr.trail[i];
      const k = i / pr.trail.length;
      ctx.fillStyle = `rgba(${accent},${(k * 0.32).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y + Math.sin(p.t * 18) * 2 * s, pr.r * (0.3 + k * 0.75), 0, TAU); ctx.fill();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + Math.sin(pr.t * 22) * 0.08;
    const g = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.r * 2.6 * pulse);
    g.addColorStop(0, 'rgba(255,255,255,.95)');
    g.addColorStop(0.3, `rgba(${accent},.9)`);
    g.addColorStop(0.65, `rgba(${accent},.28)`);
    g.addColorStop(1, `rgba(${accent},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 2.6 * pulse, 0, TAU); ctx.fill();
    ctx.restore();
    // wirujące pierścienie
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.t * 9 * pr.dir);
    ctx.strokeStyle = `rgba(${accent},.85)`; ctx.lineWidth = 2.5 * s; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.ellipse(0, 0, pr.r * 1.15, pr.r * 0.48, i * Math.PI / 2, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath(); ctx.arc(0, 0, pr.r * 0.42, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawParticles(parts) {
  for (const p of parts) {
    const k = clamp(p.life / p.maxLife, 0, 1);
    if (p.type === 'spark') {
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = p.color; ctx.lineCap = 'round';
      ctx.lineWidth = p.size * (0.5 + k * 0.7);
      ctx.shadowColor = p.color; ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
      ctx.restore();
    } else if (p.type === 'dust') {
      ctx.save();
      ctx.globalAlpha = k * 0.45;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.7 - k * 0.7), 0, TAU); ctx.fill();
      ctx.restore();
    } else if (p.type === 'ring') {
      ctx.save();
      ctx.globalAlpha = k * 0.9;
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size * k;
      ctx.shadowColor = p.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r0 + p.grow * (1 - k), 0, TAU); ctx.stroke();
      ctx.restore();
    } else if (p.type === 'orb') {
      ctx.save();
      ctx.globalAlpha = k * 0.8;
      ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * k, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
}

function drawFloaters(floats) {
  for (const fl of floats) {
    const k = clamp(fl.life / fl.maxLife, 0, 1);
    const pop = fl.life > fl.maxLife - 0.08 ? 1.25 : 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.4);
    ctx.translate(fl.x, fl.y);
    ctx.scale(pop, pop);
    ctx.font = `900 ${fl.size}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(3,7,14,.8)'; ctx.lineJoin = 'round';
    ctx.strokeText(fl.text, 0, 0);
    ctx.fillStyle = fl.color;
    ctx.shadowColor = fl.color; ctx.shadowBlur = 10;
    ctx.fillText(fl.text, 0, 0);
    ctx.restore();
  }
}
