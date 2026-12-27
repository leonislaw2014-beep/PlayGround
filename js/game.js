/* Stick Clash — logika gry: walka, AI, rundy, UI */
'use strict';

const $ = id => document.getElementById(id);
const UI = {
  hud: $('hud'), pFill: $('pFill'), eFill: $('eFill'), pLag: $('pLag'), eLag: $('eLag'),
  pEnergy: $('pEnergy'), eEnergy: $('eEnergy'), pEnergyWrap: $('pEnergyWrap'), eEnergyWrap: $('eEnergyWrap'),
  pEnergyLabel: $('pEnergyLabel'), eEnergyLabel: $('eEnergyLabel'),
  pPips: $('pPips'), ePips: $('ePips'), timerBox: $('timerBox'), time: $('time'), roundLabel: $('roundLabel'),
  combo: $('combo'), comboNum: $('comboNum'),
  announce: $('announce'), announceMain: $('announceMain'), announceSub: $('announceSub'),
  menu: $('menu'), pause: $('pause'), end: $('end'),
  result: $('result'), summary: $('summary'), endKicker: $('endKicker'),
  statRounds: $('statRounds'), statTime: $('statTime'), statCombo: $('statCombo'),
  pauseBtn: $('pauseBtn'), soundBtn: $('soundBtn'), btnSuper: $('btn-super')
};

const DIFF = {
  easy: { label: 'ŁATWY', speed: 0.84, aggression: 0.46, blockChance: 0.20, chainChance: 0.12, damage: 0.8, cd: [0.62, 1.02], react: 0.24, blockHold: 0.26, jumpDodge: 0.05, specialRate: 0.35, jumpRate: 0.08 },
  normal: { label: 'NORMALNY', speed: 0.96, aggression: 0.68, blockChance: 0.44, chainChance: 0.45, damage: 1, cd: [0.42, 0.78], react: 0.15, blockHold: 0.30, jumpDodge: 0.32, specialRate: 0.70, jumpRate: 0.18 },
  hard: { label: 'TRUDNY', speed: 1.08, aggression: 0.88, blockChance: 0.70, chainChance: 0.78, damage: 1.12, cd: [0.24, 0.50], react: 0.075, blockHold: 0.36, jumpDodge: 0.65, specialRate: 1.15, jumpRate: 0.30 }
};

const ATTACKS = [
  { id: 'jab', dur: 0.30, active: [0.075, 0.155], cancel: 0.19, damage: 6, energy: 9, range: 84, knock: 150, hitstun: 0.22, launch: 0, lunge: 150, swish: 0, hitstop: 0.045, shake: 4, heavy: false },
  { id: 'cross', dur: 0.36, active: [0.10, 0.20], cancel: 0.235, damage: 9, energy: 11, range: 93, knock: 230, hitstun: 0.27, launch: 0, lunge: 180, swish: 1, hitstop: 0.055, shake: 6, heavy: false },
  { id: 'kick', dur: 0.52, active: [0.145, 0.275], cancel: 0.40, damage: 15, energy: 15, range: 106, knock: 430, hitstun: 0.38, launch: 250, lunge: 130, swish: 'big', hitstop: 0.085, shake: 11, heavy: true }
];
const SPECIAL = { dur: 0.60, fireAt: 0.20, damage: 22, speed: 660, radius: 20, knock: 520, hitstun: 0.5, launch: 250, hitstop: 0.105, shake: 15 };

const G = {
  mode: 'menu', paused: false, difficulty: 'normal', selectedDiff: 'normal',
  round: 1, wins: { p: 0, e: 0 }, roundTime: 60, introT: 0, walcz: false,
  roundEndT: 0, roundWinner: 0, hitstop: 0, shake: 0, flash: 0,
  matchTime: 0, stats: { maxCombo: 0 }, combo: { count: 0, timer: 0 },
  announceT: 0, matchResult: null
};

let p = null, e = null;
let projectiles = [], particles = [], floaters = [];
const kb = { left: false, right: false, block: false };
const touch = { left: false, right: false, block: false };

/* ---------- Tworzenie zawodników ---------- */
function makeFighter(x, isEnemy) {
  return {
    x, y: groundY, vx: 0, vy: 0, facing: isEnemy ? -1 : 1, isEnemy,
    hp: 100, energy: 30, state: 'idle', animTime: rand(0, 6), walkCycle: 0,
    pose: makePose(), grounded: true, steering: false,
    attackStep: 0, attackDef: null, attackTime: 0, hasHit: false, attackBuffer: 0,
    comboStep: 0, comboReset: 0, hurtTime: 0, hurtDur: 0.22, blocking: false, blockFlash: 0,
    specialTime: 0, specialFired: false, koTime: 0, koBounces: 0, victory: false,
    jumpBuffer: 0, specialBuffer: 0, attackSerial: 0, specialSerial: 0, denyCd: 0
  };
}

function setupMenuFighters() {
  p = makeFighter(W * 0.33, false);
  e = makeFighter(W * 0.67, true);
  p.pose = computeTargetPose(p);
  e.pose = computeTargetPose(e);
  projectiles = []; particles = []; floaters = [];
}

/* ---------- Efekty ---------- */
function addParticle(pt) { if (particles.length < 340) particles.push(pt); }
function addFloater(x, y, text, color, size, life) {
  if (floaters.length > 26) floaters.shift();
  floaters.push({ x, y, vy: -52 * S, life, maxLife: life, text, color, size });
}
function addRing(x, y, color, width, grow, life) {
  addParticle({ type: 'ring', x, y, r0: 6 * S, grow, life, maxLife: life, size: width, color });
}
function spawnBurst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), sp = rand(0.35, 1.15) * speed * 62 * S;
    addParticle({
      type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(10, 70) * S,
      life: rand(0.2, 0.46), maxLife: 0.46, size: rand(1.5, 3.2) * S, color, grav: 430 * S
    });
  }
}
function spawnDust(x, y, n) {
  for (let i = 0; i < n; i++) {
    addParticle({
      type: 'dust', x: x + rand(-14, 14) * S, y: y - rand(0, 5) * S,
      vx: rand(-58, 58) * S, vy: -rand(8, 52) * S, life: rand(0.3, 0.55), maxLife: 0.55,
      size: rand(4, 9) * S, color: '#a8c0d6'
    });
  }
}
function spawnOrb(x, y, color, size) {
  addParticle({ type: 'orb', x, y, vx: rand(-22, 22) * S, vy: rand(-22, 22) * S, life: 0.26, maxLife: 0.26, size, color });
}

function updateEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.type === 'spark') {
      pt.vy += pt.grav * dt;
      pt.vx *= Math.exp(-1.9 * dt);
    } else if (pt.type === 'dust') {
      pt.vx *= Math.exp(-2.6 * dt); pt.vy *= Math.exp(-2.2 * dt);
    } else if (pt.type === 'orb') {
      pt.vx *= Math.exp(-2 * dt); pt.vy *= Math.exp(-2 * dt);
    }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const fl = floaters[i];
    fl.life -= dt; fl.y += fl.vy * dt; fl.vy *= Math.exp(-2.2 * dt);
    if (fl.life <= 0) floaters.splice(i, 1);
  }
  updateEmbers(dt);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 56 * S);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.8);
}

/* ---------- Ataki i obrażenia ---------- */
function startAttack(f, step) {
  const def = ATTACKS[step];
  f.attackStep = step; f.attackDef = def; f.attackTime = 0; f.hasHit = false;
  f.attackBuffer = 0; f.comboReset = 0; f.comboStep = step + 1;
  f.state = 'attack'; f.blocking = false; f.victory = false; f.attackSerial++;
  if (f.grounded) f.vx = f.vx * 0.12 + f.facing * def.lunge * S;
  Sound.play(def.swish === 'big' ? 'swishBig' : 'swish', def.swish === 'big' ? 2 : def.swish);
}

function tryBufferedAttack(f) {
  if (f.comboReset <= 0) f.comboStep = 0;
  const step = f.grounded && f.comboStep <= 2 ? f.comboStep : 0;
  startAttack(f, step);
}

function startSpecial(f) {
  f.state = 'special'; f.specialTime = 0; f.specialFired = false; f.energy = 0;
  f.blocking = false; f.victory = false; f.attackDef = null; f.vx *= 0.15; f.specialSerial++;
  Sound.play('superCharge');
  addRing(f.x, f.y - 105 * S, f.isEnemy ? '#ff8b8b' : '#7fe8ff', 5, 78 * S, 0.36);
  spawnBurst(f.x, f.y - 105 * S, f.isEnemy ? '#ff9a90' : '#9beaff', 10, 4.5);
}

function spawnProjectile(f) {
  const r = SPECIAL.radius * S;
  const pr = {
    x: f.x + f.facing * 54 * S, y: f.y - 106 * S, vx: f.facing * SPECIAL.speed * S,
    dir: f.facing, isEnemy: f.isEnemy, owner: f, r, t: 0, trail: [],
    damage: SPECIAL.damage, knock: SPECIAL.knock, hitstun: SPECIAL.hitstun,
    launch: SPECIAL.launch, hitstop: SPECIAL.hitstop, shake: SPECIAL.shake
  };
  projectiles.push(pr);
  Sound.play('superFire');
  G.shake = Math.max(G.shake, 6 * S);
  G.flash = Math.max(G.flash, 0.25);
  spawnBurst(pr.x, pr.y, f.isEnemy ? '#ff9a90' : '#9beaff', 12, 5.5);
  addRing(pr.x, pr.y, f.isEnemy ? '#ff9a90' : '#9beaff', 4, 70 * S, 0.3);
  if (f === p) {
    const cfg = DIFF[G.difficulty];
    ai.jumpReact = Math.random() < cfg.jumpDodge ? rand(0.06, 0.2) : null;
  }
  if (f === p) {
    addFloater(f.x, f.y - 180 * S, 'FALA MOCY!', f.isEnemy ? '#ffb3a8' : '#a8efff', 13 * S, 0.8);
  }
}

function applyHit(attacker, target, def, opt = {}) {
  if (target.state === 'ko') return false;
  const cfg = DIFF[G.difficulty];
  const dir = opt.dir || attacker.facing || sign(target.x - attacker.x);
  const blocked = target.blocking && target.state === 'block' && target.grounded && target.facing === -dir;
  const src = { x: opt.x ?? (target.x - dir * 10 * S), y: opt.y ?? (target.y - 90 * S) };

  if (blocked) {
    const dmg = Math.max(1, Math.round(def.damage * 0.15));
    target.hp = Math.max(1, target.hp - dmg);
    target.vx = dir * def.knock * 0.25 * S;
    target.energy = Math.min(100, target.energy + 6);
    target.blockFlash = 0.2;
    attacker.energy = Math.min(100, attacker.energy + def.energy * 0.3);
    Sound.play('block');
    G.hitstop = Math.max(G.hitstop, 0.03);
    G.shake = Math.max(G.shake, 3 * S);
    addFloater(src.x, src.y - 12 * S, 'BLOK', '#c5eeff', 13 * S, 0.6);
    addRing(src.x, src.y, '#a6eaff', 3, 40 * S, 0.22);
    spawnBurst(src.x, src.y, '#c3efff', 7, 3.4);
    return false;
  }

  const dmg = Math.max(1, Math.round(def.damage * (attacker.isEnemy ? cfg.damage : 1)));
  target.hp -= dmg;
  target.blocking = false; target.victory = false;
  target.hurtDur = def.hitstun; target.hurtTime = def.hitstun; target.state = 'hurt';
  target.attackBuffer = 0; target.specialBuffer = 0; target.jumpBuffer = 0; target.comboStep = 0; target.attackDef = null;
  target.facing = -dir;
  target.vx = dir * def.knock * S;
  if (def.launch > 0 && target.grounded) { target.vy = -def.launch * S; target.grounded = false; target.y -= 1; }

  let isKo = false;
  if (target.hp <= 0) {
    isKo = true;
    target.hp = 0; target.state = 'ko'; target.koTime = 0; target.koBounces = 0; target.hurtTime = 0;
    target.vy = -(def.launch > 0 ? def.launch : 330) * S * 1.06; target.grounded = false; target.y -= 1;
    target.vx = dir * Math.max(def.knock, 360) * S;
    G.hitstop = Math.max(G.hitstop, 0.14);
    G.shake = Math.max(G.shake, 16 * S);
    G.flash = Math.max(G.flash, 0.5);
    Sound.play('ko');
    addFloater(src.x, src.y - 26 * S, 'NOKAUT!', '#ffd27a', 21 * S, 1.15);
  } else {
    G.hitstop = Math.max(G.hitstop, def.hitstop || 0.055);
    G.shake = Math.max(G.shake, (def.shake || 6) * S);
    Sound.play(def.heavy ? 'hitHeavy' : 'hit', def.id === 'kick' ? 5 : (def.id === 'cross' ? 2 : 0));
  }

  const prevEnergy = attacker.energy;
  attacker.energy = Math.min(100, prevEnergy + (def.energy || 0));
  if (attacker === p && prevEnergy < 100 && attacker.energy >= 100) {
    addFloater(p.x, p.y - 184 * S, 'SUPER GOTOWY!', '#ffd27a', 13 * S, 1.0);
    Sound.play('ui');
  }
  target.energy = Math.min(100, target.energy + 5);

  addFloater(src.x, src.y - 14 * S, '-' + dmg, attacker === p ? '#ffffff' : '#ffb4aa', (def.damage > 12 ? 19 : 15) * S, 0.75);
  addRing(src.x, src.y, attacker.isEnemy ? '#ff8f8f' : '#8ceaff', 4, (def.damage > 12 ? 72 : 52) * S, 0.24);
  spawnBurst(src.x, src.y, attacker.isEnemy ? '#ff9a8f' : '#9cecff', def.damage > 12 ? 16 : 10, def.damage > 12 ? 7 : 5);
  if (def.damage > 12) {
    G.flash = Math.max(G.flash, 0.16);
    spawnBurst(src.x, src.y, '#ffe6b0', 8, 7.5);
  }

  if (attacker === p) {
    G.combo.count++; G.combo.timer = 1.35;
    if (G.combo.count > G.stats.maxCombo) G.stats.maxCombo = G.combo.count;
    updateComboUI(true);
  } else if (target === p) {
    G.combo.count = 0; G.combo.timer = 0; updateComboUI(false);
  }
  return !isKo;
}

function checkAttacks(attacker, target) {
  if (attacker.state !== 'attack' || !attacker.attackDef || attacker.hasHit || target.state === 'ko') return;
  const def = attacker.attackDef, at = attacker.attackTime;
  if (at < def.active[0] || at > def.active[1]) return;
  const dx = (target.x - attacker.x) * attacker.facing;
  if (dx < -16 * S || dx > def.range * S) return;
  if (Math.abs(target.y - attacker.y) > 86 * S) return;
  attacker.hasHit = true;
  const srcY = target.y - (def.id === 'kick' ? 68 : 92) * S + rand(-5, 5) * S;
  applyHit(attacker, target, def, { x: target.x - attacker.facing * 10 * S, y: srcY });
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.t += dt; pr.x += pr.vx * dt;
    pr.trail.push({ x: pr.x, y: pr.y, t: pr.t });
    if (pr.trail.length > 10) pr.trail.shift();
    if (Math.random() < dt * 46) spawnOrb(pr.x - pr.dir * pr.r * 0.6, pr.y + rand(-0.55, 0.55) * pr.r, pr.isEnemy ? '#ff9a90' : '#8fe8ff', rand(2, 4.2) * S);

    const target = pr.owner === p ? e : p;
    if (target.state !== 'ko' && Math.abs(pr.x - target.x) < pr.r + 18 * S && Math.abs(pr.y - (target.y - 80 * S)) < 72 * S) {
      const def = {
        id: 'special', damage: pr.damage, energy: 0, knock: pr.knock, hitstun: pr.hitstun,
        launch: pr.launch, hitstop: pr.hitstop, shake: pr.shake, heavy: true
      };
      applyHit(pr.owner, target, def, { x: pr.x, y: pr.y, dir: pr.dir });
      Sound.play('superHit');
      G.flash = Math.max(G.flash, 0.36);
      addRing(pr.x, pr.y, pr.isEnemy ? '#ffa0a0' : '#a0edff', 6, 150 * S, 0.42);
      addRing(pr.x, pr.y, '#ffffff', 3, 95 * S, 0.28);
      spawnBurst(pr.x, pr.y, '#fff0d0', 16, 8.5);
      projectiles.splice(i, 1);
      continue;
    }
    if (pr.x < -50 * S || pr.x > W + 50 * S) projectiles.splice(i, 1);
  }
  // zderzenie dwóch fal
  for (let i = 0; i < projectiles.length; i++) {
    for (let j = i + 1; j < projectiles.length; j++) {
      const a = projectiles[i], b = projectiles[j];
      if (a.isEnemy !== b.isEnemy && Math.abs(a.x - b.x) < a.r + b.r && Math.abs(a.y - b.y) < a.r + b.r) {
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        addRing(x, y, '#ffffff', 6, 130 * S, 0.38);
        spawnBurst(x, y, '#ffe8b8', 20, 8);
        G.shake = Math.max(G.shake, 9 * S); G.flash = Math.max(G.flash, 0.22);
        Sound.play('block');
        projectiles.splice(j, 1); projectiles.splice(i, 1); i--; break;
      }
    }
  }
}

/* ---------- Fizyka zawodnika ---------- */
function steer(f, dir, mult, dt) {
  const target = dir * 275 * S * mult;
  const accel = (f.grounded ? 2400 : 1050) * S * dt;
  f.vx = approach(f.vx, target, accel);
  f.steering = true;
}

function updateFighter(f, dt) {
  f.animTime += dt;
  if (f.denyCd > 0) f.denyCd -= dt;
  if (f.attackBuffer > 0) f.attackBuffer -= dt;
  if (f.jumpBuffer > 0) f.jumpBuffer -= dt;
  if (f.specialBuffer > 0) f.specialBuffer -= dt;
  if (f.hurtTime > 0) f.hurtTime -= dt;
  if (f.blockFlash > 0) f.blockFlash -= dt;
  if (f.comboReset > 0) {
    f.comboReset -= dt;
    if (f.comboReset <= 0 && f.state !== 'attack') f.comboStep = 0;
  }
  if (f.state === 'ko') f.koTime += dt;
  if (f.state === 'hurt' && f.hurtTime <= 0) f.state = f.grounded ? 'idle' : 'jump';

  if (f.state === 'attack' && f.attackDef) {
    f.attackTime += dt;
    const def = f.attackDef;
    if (f.grounded && f.attackBuffer > 0 && f.attackTime >= def.cancel && f.attackStep < 2) {
      startAttack(f, f.attackStep + 1);
    } else if (f.attackTime >= def.dur) {
      f.state = f.grounded ? 'idle' : 'jump';
      f.attackDef = null; f.comboReset = 0.26;
    }
  }
  if (f.state === 'special') {
    f.specialTime += dt;
    if (!f.specialFired && f.specialTime >= SPECIAL.fireAt) { f.specialFired = true; spawnProjectile(f); }
    if (f.specialTime >= SPECIAL.dur) f.state = f.grounded ? 'idle' : 'jump';
  }

  if (f.grounded && !f.steering) {
    const fr = (f.state === 'attack' || f.state === 'special') ? 880 : (f.state === 'hurt' ? 500 : 1500);
    f.vx = approach(f.vx, 0, fr * S * dt);
  }
  if (!f.grounded) f.vx *= Math.exp(-0.18 * dt);

  f.vy += 2100 * S * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;

  const minX = W * 0.055 + 14 * S, maxX = W * 0.945 - 14 * S;
  if (f.x < minX) { f.x = minX; if (f.vx < 0) f.vx = 0; }
  if (f.x > maxX) { f.x = maxX; if (f.vx > 0) f.vx = 0; }

  if (f.y >= groundY) {
    const wasAir = !f.grounded, impact = f.vy;
    f.y = groundY; f.vy = 0;
    if (wasAir) {
      if (f.state === 'ko') {
        if (f.koBounces < 1 && impact > 270 * S) {
          f.koBounces++; f.vy = -impact * 0.3; f.grounded = false;
          Sound.play('land'); G.shake = Math.max(G.shake, 5 * S); spawnDust(f.x, groundY, 7);
        } else {
          f.grounded = true;
        }
      } else {
        if (f.state === 'jump') f.state = 'idle';
        if (impact > 400 * S) { spawnDust(f.x, groundY, 5); Sound.play('land'); }
        f.grounded = true;
      }
    } else {
      f.grounded = true;
    }
  } else {
    f.grounded = false;
  }

  const target = computeTargetPose(f);
  const speed = f.state === 'ko' ? 16 : (f.state === 'attack' || f.state === 'special' || f.state === 'hurt' ? 34 : 20);
  lerpPose(f.pose, target, 1 - Math.exp(-speed * dt));

  if (Math.abs(f.vx) > 26 * S && f.grounded && Math.random() < dt * 7) {
    spawnDust(f.x - f.facing * 10 * S, groundY, 1);
  }
}

function resolvePush() {
  if (p.state === 'ko' || e.state === 'ko') return;
  if (Math.abs(p.y - e.y) > 78 * S) return;
  const dx = e.x - p.x, min = 60 * S;
  if (Math.abs(dx) >= min) return;
  const overlap = min - Math.abs(dx);
  const dir = dx === 0 ? (p.facing || 1) : sign(dx);
  p.x -= dir * overlap * 0.5; e.x += dir * overlap * 0.5;
  const minX = W * 0.055 + 14 * S, maxX = W * 0.945 - 14 * S;
  if (p.x < minX) { e.x += minX - p.x; p.x = minX; }
  if (e.x > maxX) { p.x -= e.x - maxX; e.x = maxX; }
  if (e.x < minX) { p.x += minX - e.x; e.x = minX; }
  if (p.x > maxX) { e.x -= p.x - maxX; p.x = maxX; }
}

/* ---------- Sterowanie gracza ---------- */
const heldLeft = () => kb.left || touch.left;
const heldRight = () => kb.right || touch.right;
const heldBlock = () => kb.block || touch.block;

function updatePlayer(dt) {
  p.steering = false;
  if (G.mode !== 'fight' || p.state === 'ko') {
    if (p.state === 'block') { p.blocking = false; p.state = 'idle'; }
    return;
  }

  // super cios
  if (p.specialBuffer > 0) {
    if (p.energy >= 100 && p.grounded && ['idle', 'walk', 'block'].includes(p.state)) {
      p.blocking = false;
      startSpecial(p);
      p.specialBuffer = 0;
    } else if (p.energy < 100 && p.denyCd <= 0) {
      p.denyCd = 0.45;
      Sound.play('deny');
      addFloater(p.x, p.y - 174 * S, `ENERGIA ${Math.floor(p.energy)}%`, '#ffd27a', 11 * S, 0.75);
    }
  }

  // blok
  const wantBlock = heldBlock();
  if (wantBlock && p.grounded && ['idle', 'walk', 'block'].includes(p.state)) {
    p.blocking = true; p.state = 'block';
    p.facing = e.x >= p.x ? 1 : -1;
    p.vx = approach(p.vx, 0, 2800 * S * dt); p.steering = true;
  } else if (p.state === 'block') {
    p.blocking = false;
    if (p.attackBuffer <= 0) p.state = 'idle';
  }

  const dir = (heldRight() ? 1 : 0) - (heldLeft() ? 1 : 0);

  if (p.state === 'idle' || p.state === 'walk') {
    if (dir !== 0) {
      p.facing = dir; p.state = 'walk';
      steer(p, dir, 1, dt);
      p.walkCycle += dt * (Math.abs(p.vx) / S) * 0.055;
    } else {
      p.state = 'idle';
      steer(p, 0, 1, dt);
      p.facing = e.x >= p.x ? 1 : -1;
    }
  } else if (p.state === 'jump') {
    if (dir !== 0) {
      p.facing = dir;
      p.vx = approach(p.vx, dir * 250 * S, 1000 * S * dt); p.steering = true;
      p.walkCycle += dt * (Math.abs(p.vx) / S) * 0.045;
    } else {
      p.vx = approach(p.vx, 0, 300 * S * dt);
    }
  } else if (p.state === 'block') {
    p.facing = e.x >= p.x ? 1 : -1;
  }

  // skok
  if (p.jumpBuffer > 0 && p.grounded && ['idle', 'walk', 'block'].includes(p.state)) {
    if (p.state === 'block') { p.blocking = false; p.state = 'idle'; }
    p.state = 'jump'; p.grounded = false; p.vy = -720 * S; p.y -= 1;
    p.vx += dir * 70 * S; p.jumpBuffer = 0; p.steering = false;
    Sound.play('jump'); spawnDust(p.x, groundY, 4);
  }

  // atak (w tym seria J-J-J)
  if (p.attackBuffer > 0 && ['idle', 'walk', 'jump', 'block'].includes(p.state)) {
    if (p.state === 'block') { p.blocking = false; p.state = 'idle'; }
    p.vx = approach(p.vx, 0, 900 * S * dt);
    tryBufferedAttack(p);
  }
}

/* ---------- AI ---------- */
const ai = {
  attackCd: 0.7, blockT: 0, reactDelay: 0, pendingBlock: false, sawAttack: false,
  sawSpecial: false, jumpReact: null, chainLeft: 0, strafeT: 0, strafeDir: 0
};

function resetAI() {
  const cfg = DIFF[G.difficulty];
  ai.attackCd = rand(0.55, 0.95);
  ai.blockT = 0; ai.reactDelay = 0; ai.pendingBlock = false;
  ai.sawAttack = false; ai.sawSpecial = false; ai.jumpReact = null;
  ai.chainLeft = 0; ai.strafeT = 0; ai.strafeDir = 0;
}

function updateAI(dt) {
  e.steering = false;
  const cfg = DIFF[G.difficulty];
  if (G.mode !== 'fight' || e.state === 'ko') {
    if (e.state === 'block') { e.blocking = false; e.state = 'idle'; }
    return;
  }

  // seria ciosów AI
  if (e.state === 'attack') {
    if (ai.chainLeft > 0 && e.attackStep < 2 && e.attackDef && e.attackTime >= e.attackDef.cancel - 0.005) {
      e.attackBuffer = 0.12; ai.chainLeft--;
    }
    return;
  }
  if (e.state === 'special' || e.state === 'hurt') return;

  if (e.state === 'jump') {
    const dir = sign(p.x - e.x);
    e.facing = dir;
    e.vx = approach(e.vx, dir * 245 * S * cfg.speed, 950 * S * dt); e.steering = true;
    e.walkCycle += dt * (Math.abs(e.vx) / S) * 0.04;
    return;
  }

  const dx = p.x - e.x, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
  if (['idle', 'walk', 'block'].includes(e.state)) e.facing = dir;
  ai.attackCd = Math.max(0, ai.attackCd - dt);

  // unik przed falą energii
  if (ai.jumpReact !== null) {
    ai.jumpReact -= dt;
    if (ai.jumpReact <= 0) {
      ai.jumpReact = null;
      if (e.grounded && e.state !== 'hurt' && e.state !== 'ko') {
        e.blocking = false; e.state = 'jump'; e.grounded = false; e.vy = -705 * S; e.y -= 1;
        Sound.play('jump'); spawnDust(e.x, groundY, 4);
        return;
      }
    }
  }

  // reakcja na atak gracza
  const pAtk = p.state === 'attack' && p.attackDef;
  if (pAtk && !ai.sawAttack) {
    ai.sawAttack = true;
    const danger = Math.abs(p.x - e.x) < (p.attackDef.range + 24) * S && sign(e.x - p.x) === p.facing;
    if (danger && e.grounded && Math.random() < cfg.blockChance) {
      ai.reactDelay = cfg.react; ai.pendingBlock = true;
    }
  }
  if (!pAtk) ai.sawAttack = false;

  const pSpec = p.state === 'special' && p.specialFired;
  if (pSpec && !ai.sawSpecial) {
    ai.sawSpecial = true;
    if (e.grounded && Math.random() < cfg.blockChance * 0.85) {
      ai.reactDelay = cfg.react; ai.pendingBlock = true;
    }
  }
  if (p.state !== 'special') ai.sawSpecial = false;

  if (ai.pendingBlock) {
    ai.reactDelay -= dt;
    if (ai.reactDelay <= 0) {
      ai.pendingBlock = false;
      ai.blockT = cfg.blockHold + rand(0, 0.07);
    }
  }

  if (ai.blockT > 0 && e.grounded) {
    ai.blockT -= dt;
    e.blocking = true; e.state = 'block'; e.facing = dir;
    e.vx = approach(e.vx, 0, 2800 * S * dt); e.steering = true;
    return;
  }
  if (e.state === 'block') { e.blocking = false; e.state = 'idle'; }

  // ruch i dystans
  let move = 0;
  ai.strafeT -= dt;
  if (dist > 82 * S) move = dir;
  else if (dist < 46 * S) move = -dir;
  else if (ai.strafeT <= 0 && Math.random() < dt * 2.0) {
    ai.strafeT = rand(0.16, 0.34); ai.strafeDir = Math.random() < 0.55 ? dir : -dir;
  }
  if (ai.strafeT > 0) {
    move = e.x < W * 0.12 ? dir : (e.x > W * 0.88 ? dir : ai.strafeDir);
  }

  const inRange = dist <= (ATTACKS[0].range + 7) * S;

  if (e.grounded && inRange && ai.attackCd <= 0) {
    const roll = Math.random();
    if (roll < cfg.aggression * 0.75) {
      let chain = 0;
      if (Math.random() < cfg.chainChance) chain++;
      if (Math.random() < cfg.chainChance * 0.65) chain++;
      ai.chainLeft = chain;
      startAttack(e, 0);
      ai.attackCd = rand(cfg.cd[0], cfg.cd[1]);
      return;
    } else if (roll < cfg.aggression * 0.75 + 0.07 && e.energy >= 100) {
      startSpecial(e);
      ai.attackCd = rand(0.5, 0.9);
      return;
    } else {
      ai.attackCd = rand(0.08, 0.2);
    }
  }

  if (e.energy >= 100 && e.grounded && dist > 95 * S && dist < 340 * S && ai.attackCd <= 0 && Math.random() < dt * cfg.specialRate) {
    startSpecial(e);
    ai.attackCd = rand(0.55, 1.0);
    return;
  }

  if (e.grounded && dist > 175 * S && ai.attackCd <= 0 && Math.random() < dt * cfg.jumpRate) {
    e.state = 'jump'; e.grounded = false; e.vy = -690 * S; e.y -= 1;
    e.vx = dir * 300 * S * cfg.speed; e.steering = true;
    Sound.play('jump'); spawnDust(e.x, groundY, 4);
    return;
  }

  if (['idle', 'walk', 'block'].includes(e.state)) {
    e.vx = approach(e.vx, move * 255 * S * cfg.speed, 2300 * S * dt); e.steering = true;
    const moving = Math.abs(e.vx) > 28 * S;
    e.state = moving ? 'walk' : 'idle';
    if (moving) e.walkCycle += dt * (Math.abs(e.vx) / S) * 0.055;
  } else if (e.state === 'jump') {
    e.vx = approach(e.vx, dir * 220 * S, 800 * S * dt); e.steering = true;
  }
}

/* ---------- Interfejs ---------- */
function showAnnounce(main, sub, dur, tone = '') {
  UI.announceMain.textContent = main;
  UI.announceSub.textContent = sub || '';
  UI.announce.className = 'show ' + tone;
  G.announceT = dur;
}
function hideAnnounce() { G.announceT = 0; UI.announce.className = ''; }

function updateComboUI(bump) {
  const c = G.combo.count;
  if (c >= 2) {
    UI.comboNum.textContent = '×' + c;
    UI.combo.classList.add('show');
    if (bump) {
      UI.combo.classList.remove('bump');
      void UI.combo.offsetWidth;
      UI.combo.classList.add('bump');
    }
  } else {
    UI.combo.classList.remove('show');
  }
}

function updatePips() {
  [...UI.pPips.children].forEach((el, i) => el.classList.toggle('won', G.wins.p > i));
  [...UI.ePips.children].forEach((el, i) => el.classList.toggle('won', G.wins.e > i));
}

function updateHud() {
  if (!p || !e) return;
  UI.pFill.style.width = Math.max(0, p.hp) + '%';
  UI.eFill.style.width = Math.max(0, e.hp) + '%';
  UI.pLag.style.width = Math.max(0, p.hp) + '%';
  UI.eLag.style.width = Math.max(0, e.hp) + '%';
  UI.pEnergy.style.width = Math.max(0, p.energy) + '%';
  UI.eEnergy.style.width = Math.max(0, e.energy) + '%';
  UI.pEnergyWrap.classList.toggle('full', p.energy >= 100);
  UI.eEnergyWrap.classList.toggle('full', e.energy >= 100);
  UI.pEnergyLabel.textContent = 'SUPER GOTOWY';
  UI.eEnergyLabel.textContent = 'SUPER GOTOWY';
  UI.btnSuper.classList.toggle('ready', p.energy >= 100);
  const secs = Math.max(0, Math.ceil(G.roundTime));
  if (UI.time.textContent !== String(secs)) UI.time.textContent = String(secs);
  UI.timerBox.classList.toggle('low', G.mode === 'fight' && G.roundTime <= 10.05 && G.roundTime > 0);
}

/* ---------- Rundy i mecz ---------- */
function startMatch() {
  Sound.init();
  Sound.play('ui');
  G.difficulty = G.selectedDiff;
  G.round = 1; G.wins = { p: 0, e: 0 }; G.stats = { maxCombo: 0 };
  G.matchTime = 0; G.matchResult = null; G.paused = false;
  UI.menu.classList.add('hidden'); UI.end.classList.add('hidden'); UI.pause.classList.add('hidden');
  UI.hud.classList.remove('hidden');
  document.body.classList.add('in-match');
  startRound();
}

function startRound() {
  p = makeFighter(W * 0.31, false);
  e = makeFighter(W * 0.69, true);
  p.pose = computeTargetPose(p); e.pose = computeTargetPose(e);
  projectiles = []; particles = []; floaters = [];
  G.mode = 'intro'; G.introT = 1.85; G.walcz = false; G.roundTime = 60;
  G.hitstop = 0; G.shake = 0; G.flash = 0; G.roundWinner = 0;
  G.combo.count = 0; G.combo.timer = 0; updateComboUI(false);
  resetAI();
  UI.timerBox.classList.remove('low');
  UI.time.textContent = '60';
  UI.roundLabel.textContent = `RUNDA ${G.round}/3`;
  UI.pLag.style.transition = 'none'; UI.eLag.style.transition = 'none';
  updateHud();
  void UI.pLag.offsetWidth;
  UI.pLag.style.transition = ''; UI.eLag.style.transition = '';
  updatePips();
  showAnnounce(`RUNDA ${G.round}`, `DO BOJU · ${DIFF[G.difficulty].label}`, 1.1, '');
  Sound.play('bell');
}

function endRound(reason) {
  if (G.mode !== 'fight') return;
  G.mode = 'roundEnd'; G.roundEndT = 2.75;
  projectiles = [];
  let winner = 0;
  if (p.hp <= 0 && e.hp <= 0) winner = 0;
  else if (e.hp <= 0) winner = 1;
  else if (p.hp <= 0) winner = -1;
  else if (p.hp > e.hp) winner = 1;
  else if (e.hp > p.hp) winner = -1;
  G.roundWinner = winner;
  if (winner === 1) G.wins.p++;
  else if (winner === -1) G.wins.e++;
  updatePips();

  for (const [f, side] of [[p, 1], [e, -1]]) {
    if (f.state !== 'ko') {
      f.victory = winner === side;
      f.state = f.victory ? 'victory' : 'idle';
      f.blocking = false; f.attackDef = null; f.specialBuffer = 0; f.attackBuffer = 0;
      f.vx *= 0.3;
    }
  }

  const sub = winner === 1 ? 'RUNDA DLA CIEBIEGO' : (winner === -1 ? 'RUNDA DLA RYWALA' : 'REMIS');
  const tone = winner === 1 ? 'win' : (winner === -1 ? 'lose' : '');
  if (reason === 'ko') {
    showAnnounce('NOKAUT!', sub, 2.35, tone);
  } else {
    Sound.play('bell');
    showAnnounce('KONIEC CZASU', sub, 2.35, tone);
  }
  G.combo.count = 0; G.combo.timer = 0; updateComboUI(false);
}

function endMatch() {
  G.mode = 'matchEnd';
  const res = G.wins.p > G.wins.e ? 'win' : (G.wins.e > G.wins.p ? 'lose' : 'draw');
  G.matchResult = res;
  UI.result.textContent = res === 'win' ? 'WYGRAŁEŚ!' : (res === 'lose' ? 'PRZEGRAŁEŚ' : 'REMIS');
  UI.result.className = res;
  UI.endKicker.textContent = res === 'win' ? 'ZWYCIĘSTWO · MISTRZ ARENY' : (res === 'lose' ? 'KONIEC WALKI · JESZCZE RAZ' : 'KONIEC WALKI · RÓWNA WALKA');
  UI.summary.textContent = res === 'win' ? 'Rywal leży. Arena należy do Ciebie.'
    : (res === 'lose' ? 'Rywal był dziś lepszy. Zemsta smakuje najlepiej.' : 'Nikt nie ustąpił. Rewanż rozstrzygnie wszystko.');
  UI.statRounds.textContent = `${G.wins.p} : ${G.wins.e}`;
  UI.statTime.textContent = fmtTime(G.matchTime);
  UI.statCombo.textContent = '×' + Math.max(1, G.stats.maxCombo);
  UI.end.classList.remove('hidden');
  UI.hud.classList.add('hidden');
  document.body.classList.remove('in-match');
  Sound.play(res === 'win' ? 'win' : (res === 'lose' ? 'lose' : 'bell'));
  hideAnnounce();
  for (const [f, side] of [[p, 1], [e, -1]]) {
    if (f.state !== 'ko') {
      f.victory = res !== 'draw' && ((res === 'win' && side === 1) || (res === 'lose' && side === -1));
      if (f.victory) f.state = 'victory';
    }
  }
}

function showMenu() {
  G.mode = 'menu'; G.paused = false;
  UI.menu.classList.remove('hidden'); UI.pause.classList.add('hidden'); UI.end.classList.add('hidden');
  UI.hud.classList.add('hidden');
  document.body.classList.remove('in-match');
  hideAnnounce();
  updateComboUI(false);
  resetHeld();
  setupMenuFighters();
}

function pauseGame() {
  if (G.paused || !['intro', 'fight', 'roundEnd'].includes(G.mode)) return;
  G.paused = true;
  resetHeld();
  UI.pause.classList.remove('hidden');
  Sound.play('ui');
}
function resumeGame() {
  if (!G.paused) return;
  G.paused = false;
  UI.pause.classList.add('hidden');
  lastT = performance.now();
  Sound.play('ui');
}

function resetHeld() {
  kb.left = kb.right = kb.block = false;
  touch.left = touch.right = touch.block = false;
  document.querySelectorAll('.tbtn.on').forEach(el => el.classList.remove('on'));
}

/* ---------- Aktualizacja świata ---------- */
function updateMenu(dt) {
  for (const f of [p, e]) {
    if (!f) continue;
    f.animTime += dt;
    lerpPose(f.pose, computeTargetPose(f), 1 - Math.exp(-8 * dt));
  }
}

function updateWorld(dt) {
  if (G.mode === 'fight') {
    updatePlayer(dt);
    updateAI(dt);
  }
  updateFighter(p, dt);
  updateFighter(e, dt);

  if (G.mode === 'fight') {
    resolvePush();
    checkAttacks(p, e);
    checkAttacks(e, p);
    updateProjectiles(dt);

    if (G.combo.timer > 0) {
      G.combo.timer -= dt;
      if (G.combo.timer <= 0) { G.combo.count = 0; updateComboUI(false); }
    }
    G.roundTime -= dt;
    G.matchTime += dt;
    if (p.hp <= 0 || e.hp <= 0) {
      endRound('ko');
    } else if (G.roundTime <= 0) {
      G.roundTime = 0;
      endRound('time');
    }
  } else if (G.mode === 'intro') {
    G.introT -= dt;
    if (!G.walcz && G.introT <= 0.62) {
      G.walcz = true;
      showAnnounce('WALCZ!', '', 0.82, '');
      Sound.play('fight');
    }
    if (G.introT <= 0) G.mode = 'fight';
  } else if (G.mode === 'roundEnd') {
    if (G.hitstop <= 0) {
      G.roundEndT -= dt;
      if (G.roundEndT <= 0) {
        const done = G.wins.p >= 2 || G.wins.e >= 2 || G.round >= 3;
        if (done) endMatch();
        else { G.round++; startRound(); }
      }
    }
  } else if (G.mode === 'matchEnd') {
    updateMenu(dt);
  }
}

/* ---------- Rysowanie sceny ---------- */
function drawScene(raw) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const sh = G.shake;
  ctx.save();
  if (sh > 0.05) ctx.translate(rand(-sh, sh) * 0.65, rand(-sh, sh) * 0.65);
  if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);
  drawEmbers(ctx);
  // pył pod stopami za walczącymi
  for (const pt of particles) if (pt.type === 'dust') drawParticles([pt]);
  drawProjectiles(projectiles, S);
  if (p) drawFighter(p);
  if (e) drawFighter(e);
  for (const pt of particles) if (pt.type !== 'dust') drawParticles([pt]);
  drawFloaters(floaters);
  ctx.restore();
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,244,228,${Math.min(0.62, G.flash).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/* ---------- Pętla gry ---------- */
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.033, Math.max(0, (now - lastT) / 1000 || 0));
  lastT = now;

  if (!G.paused) {
    if (G.hitstop > 0) {
      G.hitstop = Math.max(0, G.hitstop - raw);
      updateEmbers(raw);
      if (G.shake > 0) G.shake = Math.max(0, G.shake - raw * 40 * S);
    } else if (G.mode === 'menu') {
      updateMenu(raw);
      updateEffects(raw);
      if (G.announceT > 0) { G.announceT -= raw; if (G.announceT <= 0) UI.announce.className = ''; }
    } else {
      updateWorld(raw);
      updateEffects(raw);
      if (G.announceT > 0) {
        G.announceT -= raw;
        if (G.announceT <= 0) UI.announce.className = '';
      }
    }
  }
  if (G.mode !== 'menu') updateHud();
  drawScene(raw);
}

/* ---------- Zdarzenia ---------- */
const GAME_KEYS = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyJ', 'KeyK', 'KeyE', 'KeyM', 'KeyP', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'ShiftLeft', 'ShiftRight', 'Escape', 'Enter']);

function onKeyDown(ev) {
  const c = ev.code;
  if (GAME_KEYS.has(c)) ev.preventDefault();
  if (ev.repeat) return;
  Sound.init();

  if (c === 'KeyM') {
    const on = Sound.toggle();
    UI.soundBtn.classList.toggle('off', !on);
    return;
  }
  if (c === 'Escape' || c === 'KeyP') {
    if (G.paused) resumeGame();
    else if (['intro', 'fight', 'roundEnd'].includes(G.mode)) pauseGame();
    return;
  }
  if (G.paused) {
    if (c === 'Enter') resumeGame();
    return;
  }
  if (G.mode === 'menu') {
    if (c === 'Enter') startMatch();
    return;
  }
  if (G.mode === 'matchEnd') {
    if (c === 'Enter') startMatch();
    return;
  }
  if (G.mode !== 'fight') return;

  switch (c) {
    case 'KeyA': case 'ArrowLeft': kb.left = true; break;
    case 'KeyD': case 'ArrowRight': kb.right = true; break;
    case 'KeyK': case 'ShiftLeft': case 'ShiftRight': kb.block = true; break;
    case 'KeyW': case 'ArrowUp': case 'Space':
      if (p && p.jumpBuffer <= 0) p.jumpBuffer = 0.15;
      break;
    case 'KeyJ':
      if (p) p.attackBuffer = 0.3;
      break;
    case 'KeyE':
      if (p && p.specialBuffer <= 0) p.specialBuffer = 0.26;
      break;
  }
}

function onKeyUp(ev) {
  switch (ev.code) {
    case 'KeyA': case 'ArrowLeft': kb.left = false; break;
    case 'KeyD': case 'ArrowRight': kb.right = false; break;
    case 'KeyK': case 'ShiftLeft': case 'ShiftRight': kb.block = false; break;
  }
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
window.addEventListener('blur', () => {
  resetHeld();
  if (['intro', 'fight', 'roundEnd'].includes(G.mode) && !G.paused) pauseGame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetHeld();
    if (['intro', 'fight', 'roundEnd'].includes(G.mode) && !G.paused) pauseGame();
  }
});
window.addEventListener('contextmenu', ev => ev.preventDefault());

/* Przyciski dotykowe */
function bindHold(id, on, off) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('pointerdown', ev => {
    ev.preventDefault(); Sound.init();
    try { el.setPointerCapture(ev.pointerId); } catch (_) {}
    el.classList.add('on'); on();
  });
  const end = ev => { el.classList.remove('on'); off(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
function bindTap(id, fn) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('pointerdown', ev => {
    ev.preventDefault(); Sound.init();
    el.classList.add('on');
    setTimeout(() => el.classList.remove('on'), 110);
    fn();
  });
}
bindHold('btn-left', () => { touch.left = true; }, () => { touch.left = false; });
bindHold('btn-right', () => { touch.right = true; }, () => { touch.right = false; });
bindHold('btn-block', () => { touch.block = true; }, () => { touch.block = false; });
bindTap('btn-jump', () => { if (G.mode === 'fight' && p && !G.paused) p.jumpBuffer = 0.16; });
bindTap('btn-atk', () => { if (G.mode === 'fight' && p && !G.paused) p.attackBuffer = 0.3; });
bindTap('btn-super', () => { if (G.mode === 'fight' && p && !G.paused && p.specialBuffer <= 0) p.specialBuffer = 0.26; });

/* Przyciski interfejsu */
UI.pauseBtn.addEventListener('click', () => { Sound.init(); pauseGame(); });
UI.soundBtn.addEventListener('click', () => { Sound.init(); const on = Sound.toggle(); UI.soundBtn.classList.toggle('off', !on); Sound.play('ui'); });

$('playBtn').addEventListener('click', () => startMatch());
$('againBtn').addEventListener('click', () => startMatch());
$('menuBtn').addEventListener('click', () => { Sound.play('ui'); showMenu(); });
$('resumeBtn').addEventListener('click', () => resumeGame());
$('restartBtn').addEventListener('click', () => { UI.pause.classList.add('hidden'); G.paused = false; startMatch(); });
$('quitBtn').addEventListener('click', () => { UI.pause.classList.add('hidden'); G.paused = false; showMenu(); Sound.play('ui'); });

document.querySelectorAll('.diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    Sound.init(); Sound.play('ui');
    G.selectedDiff = btn.dataset.diff;
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

window.addEventListener('resize', () => {
  resizeCanvas();
  if (G.mode === 'menu') {
    setupMenuFighters();
  } else if (p && e) {
    if (p.grounded) p.y = groundY;
    if (e.grounded) e.y = groundY;
    const minX = W * 0.055 + 14 * S, maxX = W * 0.945 - 14 * S;
    p.x = clamp(p.x, minX, maxX); e.x = clamp(e.x, minX, maxX);
    projectiles = [];
  }
});

/* ---------- Start ---------- */
resizeCanvas();
resetAI();
showMenu();
requestAnimationFrame(frame);
