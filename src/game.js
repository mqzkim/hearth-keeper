// Hearth Keeper — A Cozy Wave-Defense Roguelite
// Pure Canvas/JS, no dependencies

(function() {
'use strict';

// ─── Constants ───
const TAU = Math.PI * 2;
const HEARTH_RADIUS = 30;
const PLAYER_RADIUS = 12;
const BEAM_SPEED = 600;
const BEAM_LIFETIME = 0.8;
const BEAM_RADIUS = 5;
const SPECIAL_COST = 100;
const PARTICLE_POOL_SIZE = 300;

// ─── Canvas Setup ───
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W, H, CX, CY;

function resize() {
  W = canvas.width = window.innerWidth * devicePixelRatio;
  H = canvas.height = window.innerHeight * devicePixelRatio;
  CX = W / 2;
  CY = H / 2;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Logical dimensions
function lW() { return W / devicePixelRatio; }
function lH() { return H / devicePixelRatio; }
function lCX() { return lW() / 2; }
function lCY() { return lH() / 2; }

// ─── Colors ───
const C = {
  warm: '#f4a261',
  warmLight: '#fde8c9',
  warmDark: '#e76f51',
  accent: '#e9c46a',
  cold: '#264653',
  coldLight: '#2a9d8f',
  coldDark: '#1a1a2e',
  frost: '#a8dadc',
  shadow: '#0d1b2a',
  text: '#fef5e7',
};

// ─── Audio (minimal procedural) ───
let audioCtx = null;
let muted = false;

function initAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch(e) { /* silent mode */ }
}

function playTone(freq, dur, vol, type) {
  if (!audioCtx || muted) return;
  try {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.1, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.1));
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + (dur || 0.1));
  } catch(e) {}
}

function sfxShoot() { playTone(800, 0.08, 0.06, 'triangle'); }
function sfxHit() { playTone(300, 0.12, 0.08, 'square'); }
function sfxKill() { playTone(600, 0.15, 0.1, 'sine'); playTone(900, 0.1, 0.06, 'sine'); }
function sfxDamage() { playTone(150, 0.2, 0.12, 'sawtooth'); }
function sfxUpgrade() { playTone(500, 0.1, 0.08, 'sine'); playTone(700, 0.15, 0.07, 'sine'); }
function sfxSpecial() { playTone(400, 0.3, 0.1, 'sine'); playTone(600, 0.2, 0.08, 'triangle'); }
function sfxBoss() { playTone(100, 0.4, 0.12, 'sawtooth'); }

// ─── Game State ───
let state = 'title'; // title, tutorial, playing, upgrading, paused, gameover
let score = 0;
let bestScore = parseInt(localStorage.getItem('hk_best') || '0');
let wave = 0;
let waveTimer = 0;
let waveDelay = 3;
let enemiesThisWave = 0;
let enemiesSpawned = 0;
let spawnTimer = 0;
let kills = 0;
let specialCharge = 0;
let gameTime = 0;
let shakeAmount = 0;
let biome = 0; // 0 = twilight, 1 = deep frost
let bossActive = false;

// Hearth
let hearth = { x: 0, y: 0, hp: 100, maxHp: 100, radius: HEARTH_RADIUS, pulseT: 0 };

// Player
let player = {
  x: 0, y: 0, angle: 0, radius: PLAYER_RADIUS,
  speed: 160, orbitRadius: 80, orbitAngle: 0,
  beamDamage: 12, beamSpeed: BEAM_SPEED, beamSize: BEAM_RADIUS,
  beamPierce: 0, beamCount: 1, fireRate: 0.3, fireTimer: 0,
  autoFire: false, regenRate: 0,
};

// Upgrades applied
let appliedUpgrades = [];

// Collections
let beams = [];
let enemies = [];
let particles = [];
let floatingTexts = [];
let embers = []; // collectible ember fragments

// Input
let mouse = { x: 0, y: 0, down: false };
let keys = {};
let touchId = null;

// ─── Upgrade Definitions ───
const UPGRADES = [
  { id: 'dmg1', name: 'Searing Light', icon: '🔥', desc: 'Beam damage +30%', apply: function(p) { p.beamDamage *= 1.3; } },
  { id: 'spd1', name: 'Quick Spark', icon: '⚡', desc: 'Fire rate +25%', apply: function(p) { p.fireRate *= 0.75; } },
  { id: 'big1', name: 'Wide Warmth', icon: '☀️', desc: 'Beam size +40%', apply: function(p) { p.beamSize *= 1.4; } },
  { id: 'prc1', name: 'Piercing Ray', icon: '💫', desc: 'Beams pierce +1 enemy', apply: function(p) { p.beamPierce += 1; } },
  { id: 'orb1', name: 'Orbit Expander', icon: '🌀', desc: 'Patrol radius +30%', apply: function(p) { p.orbitRadius *= 1.3; } },
  { id: 'vel1', name: 'Swift Keeper', icon: '💨', desc: 'Movement speed +25%', apply: function(p) { p.speed *= 1.25; } },
  { id: 'hrt1', name: 'Fortify Hearth', icon: '🛡️', desc: 'Hearth max HP +25', apply: function() { hearth.maxHp += 25; hearth.hp = Math.min(hearth.hp + 25, hearth.maxHp); } },
  { id: 'reg1', name: 'Ember Mending', icon: '💖', desc: 'Hearth slowly regenerates', apply: function(p) { p.regenRate += 0.5; } },
  { id: 'dbl1', name: 'Twin Flames', icon: '🔱', desc: 'Fire 2 beams at once', apply: function(p) { p.beamCount = Math.min(p.beamCount + 1, 4); } },
  { id: 'aut1', name: 'Vigilant Flame', icon: '👁️', desc: 'Auto-fire at nearest enemy', apply: function(p) { p.autoFire = true; } },
  { id: 'bst1', name: 'Beam Velocity', icon: '🚀', desc: 'Beam speed +40%', apply: function(p) { p.beamSpeed *= 1.4; } },
  { id: 'spc1', name: 'Radiance Well', icon: '✨', desc: 'Special charges 30% faster', apply: function() { /* handled in charge logic */ } },
];

function getRandomUpgrades(count) {
  const available = UPGRADES.filter(function(u) {
    return !appliedUpgrades.includes(u.id) || u.id === 'dmg1' || u.id === 'spd1' || u.id === 'hrt1';
  });
  const shuffled = available.sort(function() { return Math.random() - 0.5; });
  return shuffled.slice(0, count);
}

// ─── Enemy Definitions ───
function createEnemy(type, x, y) {
  const base = {
    x: x, y: y, type: type, hp: 10, maxHp: 10, speed: 40, damage: 5,
    radius: 10, hitFlash: 0, angle: 0, alive: true,
  };
  const waveMult = 1 + wave * 0.12;
  switch(type) {
    case 'wisp':
      base.hp = base.maxHp = Math.floor(8 * waveMult);
      base.speed = 50 + wave * 2;
      base.damage = 4 + wave;
      base.radius = 8;
      base.color = C.frost;
      break;
    case 'shade':
      base.hp = base.maxHp = Math.floor(18 * waveMult);
      base.speed = 30 + wave;
      base.damage = 8 + wave * 1.5;
      base.radius = 14;
      base.color = C.cold;
      break;
    case 'crawler':
      base.hp = base.maxHp = Math.floor(12 * waveMult);
      base.speed = 65 + wave * 3;
      base.damage = 3 + wave * 0.5;
      base.radius = 7;
      base.color = C.coldLight;
      base.zigzag = 0;
      break;
    case 'boss':
      base.hp = base.maxHp = Math.floor(150 + wave * 40);
      base.speed = 20 + wave;
      base.damage = 15 + wave * 2;
      base.radius = 35;
      base.color = '#457b9d';
      base.phaseTimer = 0;
      base.attackTimer = 0;
      break;
  }
  return base;
}

// ─── Particle System ───
function spawnParticles(x, y, color, count, speed, life) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= PARTICLE_POOL_SIZE) break;
    const a = Math.random() * TAU;
    const s = (Math.random() * 0.7 + 0.3) * (speed || 80);
    particles.push({
      x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: (life || 0.5) * (0.5 + Math.random() * 0.5),
      maxLife: life || 0.5,
      color: color || C.warm,
      size: 2 + Math.random() * 3,
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  floatingTexts.push({ x: x, y: y, text: text, color: color || C.accent, life: 1, vy: -40 });
}

// ─── Wave Management ───
function getWaveConfig(w) {
  if (w <= 3) {
    return { enemies: 4 + w * 3, types: ['wisp'], spawnRate: 1.2 - w * 0.1 };
  } else if (w <= 6) {
    return { enemies: 8 + w * 2, types: ['wisp', 'shade'], spawnRate: 0.9 - w * 0.05 };
  } else if (w === 7) {
    return { enemies: 5, types: ['wisp', 'shade', 'crawler'], spawnRate: 0.8, boss: true };
  } else if (w <= 10) {
    return { enemies: 10 + w * 2, types: ['wisp', 'shade', 'crawler'], spawnRate: 0.6 };
  } else if (w === 11 || w % 5 === 0) {
    return { enemies: 6 + w, types: ['shade', 'crawler'], spawnRate: 0.5, boss: true };
  } else {
    return { enemies: 12 + w * 2, types: ['wisp', 'shade', 'crawler'], spawnRate: Math.max(0.2, 0.5 - w * 0.02) };
  }
}

function startWave() {
  wave++;
  enemiesThisWave = getWaveConfig(wave).enemies;
  enemiesSpawned = 0;
  spawnTimer = 0;
  waveTimer = 0;
  bossActive = false;

  if (wave >= 7) biome = 1;

  const info = document.getElementById('wave-info');
  if (info) info.textContent = 'Wave ' + wave;
}

function spawnEnemy() {
  const config = getWaveConfig(wave);
  const type = config.types[Math.floor(Math.random() * config.types.length)];
  const angle = Math.random() * TAU;
  const dist = Math.max(lW(), lH()) * 0.55 + 50;
  const x = lCX() + Math.cos(angle) * dist;
  const y = lCY() + Math.sin(angle) * dist;
  enemies.push(createEnemy(type, x, y));
  enemiesSpawned++;
}

function spawnBoss() {
  const angle = Math.random() * TAU;
  const dist = Math.max(lW(), lH()) * 0.55 + 50;
  const x = lCX() + Math.cos(angle) * dist;
  const y = lCY() + Math.sin(angle) * dist;
  enemies.push(createEnemy('boss', x, y));
  bossActive = true;
  sfxBoss();
  spawnFloatingText(lCX(), lCY() - 60, 'FROST SOVEREIGN APPROACHES', '#a8dadc');
}

// ─── Game Init ───
function initGame() {
  score = 0;
  wave = 0;
  kills = 0;
  specialCharge = 0;
  gameTime = 0;
  biome = 0;
  bossActive = false;
  shakeAmount = 0;

  hearth.x = lCX();
  hearth.y = lCY();
  hearth.hp = 100;
  hearth.maxHp = 100;
  hearth.pulseT = 0;

  player.x = lCX();
  player.y = lCY() - 80;
  player.speed = 160;
  player.orbitRadius = 80;
  player.orbitAngle = 0;
  player.beamDamage = 12;
  player.beamSpeed = BEAM_SPEED;
  player.beamSize = BEAM_RADIUS;
  player.beamPierce = 0;
  player.beamCount = 1;
  player.fireRate = 0.3;
  player.fireTimer = 0;
  player.autoFire = false;
  player.regenRate = 0;

  appliedUpgrades = [];
  beams = [];
  enemies = [];
  particles = [];
  floatingTexts = [];
  embers = [];

  startWave();
}

// ─── Beam Firing ───
function fireBeam(targetX, targetY) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 1) return;

  const baseAngle = Math.atan2(dy, dx);
  const spread = player.beamCount > 1 ? 0.15 : 0;

  for (let i = 0; i < player.beamCount; i++) {
    const offset = player.beamCount > 1 ? (i - (player.beamCount - 1) / 2) * spread : 0;
    const a = baseAngle + offset;
    beams.push({
      x: player.x, y: player.y,
      vx: Math.cos(a) * player.beamSpeed,
      vy: Math.sin(a) * player.beamSpeed,
      damage: player.beamDamage,
      radius: player.beamSize,
      pierce: player.beamPierce,
      life: BEAM_LIFETIME,
    });
  }
  sfxShoot();
}

function findNearestEnemy() {
  let nearest = null;
  let minDist = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    const d = dx * dx + dy * dy;
    if (d < minDist) { minDist = d; nearest = e; }
  }
  return nearest;
}

// ─── Update ───
function update(dt) {
  if (state !== 'playing') return;
  gameTime += dt;

  // Hearth regen
  if (player.regenRate > 0) {
    hearth.hp = Math.min(hearth.hp + player.regenRate * dt, hearth.maxHp);
  }
  hearth.pulseT += dt;

  // Player movement — orbit around hearth
  if (keys['KeyW'] || keys['ArrowUp']) player.orbitAngle -= 2.5 * dt;
  if (keys['KeyS'] || keys['ArrowDown']) player.orbitAngle += 2.5 * dt;
  if (keys['KeyA'] || keys['ArrowLeft']) player.orbitAngle -= 2.5 * dt;
  if (keys['KeyD'] || keys['ArrowRight']) player.orbitAngle += 2.5 * dt;

  player.orbitAngle += dt * 0.5; // gentle auto-orbit
  player.x = hearth.x + Math.cos(player.orbitAngle) * player.orbitRadius;
  player.y = hearth.y + Math.sin(player.orbitAngle) * player.orbitRadius;

  // Player aim angle
  const aimDx = mouse.x - player.x;
  const aimDy = mouse.y - player.y;
  player.angle = Math.atan2(aimDy, aimDx);

  // Firing
  player.fireTimer -= dt;
  if (player.fireTimer <= 0 && (mouse.down || player.autoFire)) {
    if (player.autoFire && !mouse.down) {
      const nearest = findNearestEnemy();
      if (nearest) {
        fireBeam(nearest.x, nearest.y);
        player.fireTimer = player.fireRate;
      }
    } else if (mouse.down) {
      fireBeam(mouse.x, mouse.y);
      player.fireTimer = player.fireRate;
    }
  }

  // Update beams
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    // Check enemy collisions
    for (let j = 0; j < enemies.length; j++) {
      const e = enemies[j];
      if (!e.alive) continue;
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < b.radius + e.radius) {
        e.hp -= b.damage;
        e.hitFlash = 0.12;
        sfxHit();
        spawnParticles(b.x, b.y, C.warm, 4, 60, 0.3);

        if (e.hp <= 0) {
          e.alive = false;
          kills++;
          const pts = e.type === 'boss' ? 500 : (e.type === 'shade' ? 30 : (e.type === 'crawler' ? 20 : 15));
          score += pts;
          const chargeGain = appliedUpgrades.includes('spc1') ? 15 : 10;
          specialCharge = Math.min(specialCharge + chargeGain, SPECIAL_COST);
          sfxKill();
          spawnParticles(e.x, e.y, e.color, 12, 100, 0.5);
          spawnFloatingText(e.x, e.y - 10, '+' + pts);

          // Drop ember
          if (Math.random() < 0.3) {
            embers.push({ x: e.x, y: e.y, life: 5, collected: false });
          }
        }

        if (b.pierce > 0) {
          b.pierce--;
        } else {
          b.life = 0;
        }
        break;
      }
    }

    if (b.life <= 0 || b.x < -50 || b.x > lW() + 50 || b.y < -50 || b.y > lH() + 50) {
      beams.splice(i, 1);
    }
  }

  // Update enemies
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    const dx = hearth.x - e.x;
    const dy = hearth.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (e.type === 'crawler') {
      e.zigzag += dt * 8;
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const zig = Math.sin(e.zigzag) * 30;
      e.x += (dx / dist * e.speed + perpX * zig) * dt;
      e.y += (dy / dist * e.speed + perpY * zig) * dt;
    } else if (e.type === 'boss') {
      e.phaseTimer += dt;
      e.attackTimer += dt;
      // Boss spawns minions periodically
      if (e.attackTimer > 3) {
        for (let m = 0; m < 3; m++) {
          const a = Math.random() * TAU;
          const mx = e.x + Math.cos(a) * 50;
          const my = e.y + Math.sin(a) * 50;
          enemies.push(createEnemy('wisp', mx, my));
        }
        e.attackTimer = 0;
        spawnParticles(e.x, e.y, C.frost, 20, 120, 0.6);
      }
      if (dist > e.radius + hearth.radius + 20) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }
    } else {
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
    }

    e.angle = Math.atan2(dy, dx);

    // Hit hearth
    if (dist < e.radius + hearth.radius) {
      hearth.hp -= e.damage * dt;
      shakeAmount = 5;
      if (gameTime % 0.5 < dt) sfxDamage();
      // Push enemy back slightly
      e.x -= (dx / dist) * 2;
      e.y -= (dy / dist) * 2;
    }
  }

  // Remove dead enemies
  enemies = enemies.filter(function(e) { return e.alive; });

  // Update embers
  for (let i = embers.length - 1; i >= 0; i--) {
    const em = embers[i];
    em.life -= dt;

    // Auto-collect when player is near
    const dx = player.x - em.x;
    const dy = player.y - em.y;
    if (Math.sqrt(dx * dx + dy * dy) < 40) {
      em.collected = true;
      score += 5;
      hearth.hp = Math.min(hearth.hp + 3, hearth.maxHp);
      spawnFloatingText(em.x, em.y, '+5', C.warm);
      spawnParticles(em.x, em.y, C.accent, 5, 40, 0.3);
    }

    if (em.life <= 0 || em.collected) embers.splice(i, 1);
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.95;
    p.vy *= 0.95;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  // Update floating texts
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y += ft.vy * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  // Shake decay
  shakeAmount *= 0.9;
  if (shakeAmount < 0.1) shakeAmount = 0;

  // Spawn enemies
  const config = getWaveConfig(wave);
  if (enemiesSpawned < enemiesThisWave) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      spawnTimer = config.spawnRate;
    }
  }

  // Check wave completion
  if (enemiesSpawned >= enemiesThisWave && enemies.length === 0 && !bossActive) {
    if (config.boss && !bossActive) {
      spawnBoss();
    } else {
      waveTimer += dt;
      if (waveTimer >= waveDelay) {
        showUpgradeScreen();
      }
    }
  }

  // Boss defeated check
  if (bossActive && !enemies.some(function(e) { return e.type === 'boss' && e.alive; })) {
    bossActive = false;
    score += 200;
    spawnFloatingText(lCX(), lCY() - 80, 'SOVEREIGN DEFEATED!', C.accent);
    waveTimer = waveDelay - 1;
  }

  // Update HUD
  updateHUD();

  // Hearth death
  if (hearth.hp <= 0) {
    hearth.hp = 0;
    gameOver(false);
  }

  // Special bar
  updateSpecialBar();
}

function updateHUD() {
  const bar = document.getElementById('hearth-bar');
  if (bar) bar.style.width = ((hearth.hp / hearth.maxHp) * 100) + '%';

  const sd = document.getElementById('score-display');
  if (sd) sd.textContent = score;
}

function updateSpecialBar() {
  const bar = document.getElementById('special-bar');
  if (bar) bar.style.width = ((specialCharge / SPECIAL_COST) * 100) + '%';

  const btn = document.getElementById('btn-special');
  if (btn) btn.disabled = specialCharge < SPECIAL_COST;
}

function useSpecial() {
  if (specialCharge < SPECIAL_COST || state !== 'playing') return;
  specialCharge = 0;
  sfxSpecial();

  // Radiance Burst: damage all enemies on screen
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const dx = e.x - hearth.x;
    const dy = e.y - hearth.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxRange = Math.max(lW(), lH()) * 0.5;
    if (dist < maxRange) {
      const dmg = 30 + wave * 5;
      e.hp -= dmg;
      e.hitFlash = 0.2;
      spawnParticles(e.x, e.y, C.accent, 6, 80, 0.4);
      if (e.hp <= 0) {
        e.alive = false;
        kills++;
        score += 20;
        sfxKill();
        spawnParticles(e.x, e.y, e.color, 10, 100, 0.5);
      }
    }
  }

  // Visual burst
  spawnParticles(hearth.x, hearth.y, C.warmLight, 40, 200, 0.8);
  spawnParticles(hearth.x, hearth.y, C.accent, 30, 150, 0.6);
  shakeAmount = 8;
}

// ─── Upgrade Screen ───
function createUpgradeCard(u) {
  const card = document.createElement('div');
  card.className = 'upgrade-card';

  const iconDiv = document.createElement('div');
  iconDiv.className = 'upgrade-icon';
  iconDiv.textContent = u.icon;

  const nameDiv = document.createElement('div');
  nameDiv.className = 'upgrade-name';
  nameDiv.textContent = u.name;

  const descDiv = document.createElement('div');
  descDiv.className = 'upgrade-desc';
  descDiv.textContent = u.desc;

  card.appendChild(iconDiv);
  card.appendChild(nameDiv);
  card.appendChild(descDiv);

  card.addEventListener('click', function() {
    u.apply(player);
    appliedUpgrades.push(u.id);
    sfxUpgrade();
    state = 'playing';
    showScreen('hud');
    startWave();
  });

  return card;
}

function showUpgradeScreen() {
  state = 'upgrading';
  showScreen('upgrade-screen');

  const choices = getRandomUpgrades(3);
  const container = document.getElementById('upgrade-choices');
  // Clear children safely
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  for (let i = 0; i < choices.length; i++) {
    container.appendChild(createUpgradeCard(choices[i]));
  }
}

// ─── Render ───
function render() {
  const w = lW();
  const h = lH();

  ctx.save();

  // Screen shake
  if (shakeAmount > 0) {
    ctx.translate(
      (Math.random() - 0.5) * shakeAmount,
      (Math.random() - 0.5) * shakeAmount
    );
  }

  // Background
  var bg;
  if (biome === 0) {
    bg = ctx.createRadialGradient(w/2, h/2, 50, w/2, h/2, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#2d1f3d');
    bg.addColorStop(0.5, '#1a1a2e');
    bg.addColorStop(1, '#0d1b2a');
  } else {
    bg = ctx.createRadialGradient(w/2, h/2, 50, w/2, h/2, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#1a2a3e');
    bg.addColorStop(0.5, '#0d1b2a');
    bg.addColorStop(1, '#050a12');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ambient particles (background)
  if (state === 'playing' || state === 'paused') {
    drawAmbient(w, h);
  }

  // Embers (collectibles)
  for (let i = 0; i < embers.length; i++) {
    var em = embers[i];
    var alpha = Math.min(1, em.life);
    var pulse = 1 + Math.sin(gameTime * 6) * 0.2;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = C.accent;
    ctx.beginPath();
    ctx.arc(em.x, em.y, 5 * pulse, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.3;
    ctx.beginPath();
    ctx.arc(em.x, em.y, 10 * pulse, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Hearth
  drawHearth();

  // Enemies
  for (let i = 0; i < enemies.length; i++) {
    if (!enemies[i].alive) continue;
    drawEnemy(enemies[i]);
  }

  // Beams
  for (let i = 0; i < beams.length; i++) {
    var b = beams[i];
    ctx.globalAlpha = Math.min(1, b.life / 0.2);
    var grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.radius * 2);
    grad.addColorStop(0, C.warmLight);
    grad.addColorStop(0.5, C.warm);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 2, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Player
  drawPlayer();

  // Particles
  for (let i = 0; i < particles.length; i++) {
    var p = particles[i];
    var pAlpha = p.life / p.maxLife;
    ctx.globalAlpha = pAlpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * pAlpha, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating texts
  for (let i = 0; i < floatingTexts.length; i++) {
    var ft = floatingTexts[i];
    ctx.globalAlpha = ft.life;
    ctx.fillStyle = ft.color;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

var ambientDots = [];
function initAmbientDots() {
  ambientDots = [];
  for (var i = 0; i < 40; i++) {
    ambientDots.push({
      x: Math.random() * 2000,
      y: Math.random() * 2000,
      size: 1 + Math.random() * 2,
      speed: 5 + Math.random() * 15,
      phase: Math.random() * TAU,
    });
  }
}
initAmbientDots();

function drawAmbient(w, h) {
  for (var i = 0; i < ambientDots.length; i++) {
    var d = ambientDots[i];
    var al = 0.15 + Math.sin(gameTime * 0.5 + d.phase) * 0.1;
    ctx.globalAlpha = al;
    ctx.fillStyle = biome === 0 ? C.warm : C.frost;
    var ax = ((d.x + gameTime * d.speed) % (w + 40)) - 20;
    var ay = ((d.y + Math.sin(gameTime * 0.3 + d.phase) * 20) % (h + 40)) - 20;
    ctx.beginPath();
    ctx.arc(ax, ay, d.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHearth() {
  var x = hearth.x;
  var y = hearth.y;
  var pulse = 1 + Math.sin(hearth.pulseT * 3) * 0.08;
  var hpRatio = hearth.hp / hearth.maxHp;

  // Glow
  var glowSize = hearth.radius * 4 * pulse * (0.5 + hpRatio * 0.5);
  var glow = ctx.createRadialGradient(x, y, 0, x, y, glowSize);
  glow.addColorStop(0, 'rgba(244, 162, 97, ' + (0.3 * hpRatio) + ')');
  glow.addColorStop(0.5, 'rgba(233, 196, 106, ' + (0.1 * hpRatio) + ')');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, glowSize, 0, TAU);
  ctx.fill();

  // Hearth body
  ctx.fillStyle = hpRatio > 0.3 ? C.warm : C.warmDark;
  ctx.beginPath();
  ctx.arc(x, y, hearth.radius * pulse, 0, TAU);
  ctx.fill();

  // Inner flame
  ctx.fillStyle = C.warmLight;
  ctx.beginPath();
  ctx.arc(x, y - 3, hearth.radius * 0.5 * pulse, 0, TAU);
  ctx.fill();

  // Core
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x, y - 2, hearth.radius * 0.2 * pulse, 0, TAU);
  ctx.fill();

  // Ember particles from hearth
  if (Math.random() < 0.3 * hpRatio) {
    var a = Math.random() * TAU;
    particles.push({
      x: x + Math.cos(a) * hearth.radius * 0.5,
      y: y + Math.sin(a) * hearth.radius * 0.5,
      vx: Math.cos(a) * 20 + (Math.random() - 0.5) * 10,
      vy: -30 - Math.random() * 20,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      color: Math.random() > 0.5 ? C.accent : C.warm,
      size: 1 + Math.random() * 2,
    });
  }
}

function drawPlayer() {
  var x = player.x;
  var y = player.y;

  // Player glow
  var glow = ctx.createRadialGradient(x, y, 0, x, y, player.radius * 3);
  glow.addColorStop(0, 'rgba(253, 232, 201, 0.3)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, player.radius * 3, 0, TAU);
  ctx.fill();

  // Body
  ctx.fillStyle = C.warmLight;
  ctx.beginPath();
  ctx.arc(x, y, player.radius, 0, TAU);
  ctx.fill();

  // Inner
  ctx.fillStyle = C.warm;
  ctx.beginPath();
  ctx.arc(x, y, player.radius * 0.6, 0, TAU);
  ctx.fill();

  // Direction indicator
  var dirX = Math.cos(player.angle) * player.radius * 1.5;
  var dirY = Math.sin(player.angle) * player.radius * 1.5;
  ctx.strokeStyle = C.warmLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dirX, y + dirY);
  ctx.stroke();
}

function drawEnemy(e) {
  var x = e.x;
  var y = e.y;

  if (e.hitFlash > 0) {
    ctx.fillStyle = '#fff';
  } else {
    ctx.fillStyle = e.color;
  }

  if (e.type === 'boss') {
    // Boss — large jagged shape
    ctx.beginPath();
    var points = 8;
    for (var i = 0; i < points; i++) {
      var a = (i / points) * TAU + gameTime * 0.5;
      var r = e.radius * (0.85 + Math.sin(a * 3 + gameTime) * 0.15);
      var px = x + Math.cos(a) * r;
      var py = y + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Boss eyes
    ctx.fillStyle = '#a8dadc';
    ctx.beginPath();
    ctx.arc(x - 10, y - 5, 5, 0, TAU);
    ctx.arc(x + 10, y - 5, 5, 0, TAU);
    ctx.fill();

    // HP bar
    var barW = e.radius * 2;
    var barH = 4;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - barW/2, y - e.radius - 12, barW, barH);
    ctx.fillStyle = e.hp > e.maxHp * 0.3 ? C.coldLight : C.warmDark;
    ctx.fillRect(x - barW/2, y - e.radius - 12, barW * (e.hp / e.maxHp), barH);
  } else if (e.type === 'shade') {
    // Shade — diamond shape
    ctx.beginPath();
    ctx.moveTo(x, y - e.radius);
    ctx.lineTo(x + e.radius, y);
    ctx.lineTo(x, y + e.radius);
    ctx.lineTo(x - e.radius, y);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'crawler') {
    // Crawler — triangle
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(e.angle);
    ctx.beginPath();
    ctx.moveTo(e.radius, 0);
    ctx.lineTo(-e.radius * 0.7, -e.radius * 0.6);
    ctx.lineTo(-e.radius * 0.7, e.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    // Wisp — circle
    ctx.beginPath();
    ctx.arc(x, y, e.radius, 0, TAU);
    ctx.fill();

    // Eyes
    ctx.fillStyle = e.hitFlash > 0 ? e.color : '#0d1b2a';
    ctx.beginPath();
    ctx.arc(x - 3, y - 2, 2, 0, TAU);
    ctx.arc(x + 3, y - 2, 2, 0, TAU);
    ctx.fill();
  }

  // Shadow aura
  if (e.hitFlash <= 0) {
    ctx.globalAlpha = 0.2;
    var aura = ctx.createRadialGradient(x, y, e.radius, x, y, e.radius * 2);
    aura.addColorStop(0, e.color);
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, e.radius * 2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ─── Screen Management ───
function showScreen(id) {
  var screens = document.querySelectorAll('.screen');
  for (var i = 0; i < screens.length; i++) {
    screens[i].classList.remove('active');
  }
  var el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function gameOver(won) {
  state = 'gameover';
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('hk_best', bestScore.toString());
  }

  var title = document.getElementById('gameover-title');
  var subtitle = document.getElementById('gameover-subtitle');
  if (won) {
    title.textContent = 'The Hearth Endures!';
    subtitle.textContent = 'You pushed back the cold... for now.';
  } else {
    title.textContent = 'The Hearth Has Fallen';
    subtitle.textContent = 'The cold claims all...';
  }

  document.getElementById('stat-waves').textContent = wave;
  document.getElementById('stat-kills').textContent = kills;
  document.getElementById('stat-score').textContent = score;
  document.getElementById('stat-best').textContent = bestScore;

  showScreen('gameover-screen');
}

// ─── Input Handlers ───
function getCanvasPos(e) {
  var rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX || e.pageX) - rect.left,
    y: (e.clientY || e.pageY) - rect.top,
  };
}

canvas.addEventListener('mousemove', function(e) {
  var pos = getCanvasPos(e);
  mouse.x = pos.x;
  mouse.y = pos.y;
});

canvas.addEventListener('mousedown', function(e) {
  e.preventDefault();
  initAudio();
  mouse.down = true;
  var pos = getCanvasPos(e);
  mouse.x = pos.x;
  mouse.y = pos.y;
});

canvas.addEventListener('mouseup', function() { mouse.down = false; });

canvas.addEventListener('touchstart', function(e) {
  e.preventDefault();
  initAudio();
  var t = e.changedTouches[0];
  touchId = t.identifier;
  mouse.down = true;
  var pos = getCanvasPos(t);
  mouse.x = pos.x;
  mouse.y = pos.y;
}, { passive: false });

canvas.addEventListener('touchmove', function(e) {
  e.preventDefault();
  for (var i = 0; i < e.changedTouches.length; i++) {
    var t = e.changedTouches[i];
    if (t.identifier === touchId) {
      var pos = getCanvasPos(t);
      mouse.x = pos.x;
      mouse.y = pos.y;
    }
  }
}, { passive: false });

canvas.addEventListener('touchend', function(e) {
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === touchId) {
      mouse.down = false;
      touchId = null;
    }
  }
});

document.addEventListener('keydown', function(e) {
  keys[e.code] = true;
  if (e.code === 'Space' && state === 'playing') {
    e.preventDefault();
    useSpecial();
  }
  if (e.code === 'KeyP' && (state === 'playing' || state === 'paused')) {
    togglePause();
  }
  if (e.code === 'KeyM') {
    toggleMute();
  }
});

document.addEventListener('keyup', function(e) { keys[e.code] = false; });

// ─── UI Button Handlers ───
document.getElementById('btn-play').addEventListener('click', function() {
  initAudio();
  initGame();
  state = 'playing';
  showScreen('hud');
});

document.getElementById('btn-how').addEventListener('click', function() {
  showScreen('tutorial-screen');
});

document.getElementById('btn-back').addEventListener('click', function() {
  showScreen('title-screen');
});

document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-mute').addEventListener('click', toggleMute);
document.getElementById('btn-special').addEventListener('click', useSpecial);

document.getElementById('btn-resume').addEventListener('click', function() {
  state = 'playing';
  showScreen('hud');
});

document.getElementById('btn-quit').addEventListener('click', function() {
  state = 'title';
  showScreen('title-screen');
});

document.getElementById('btn-retry').addEventListener('click', function() {
  initAudio();
  initGame();
  state = 'playing';
  showScreen('hud');
});

document.getElementById('btn-title').addEventListener('click', function() {
  state = 'title';
  showScreen('title-screen');
});

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    showScreen('pause-screen');
  } else if (state === 'paused') {
    state = 'playing';
    showScreen('hud');
  }
}

function toggleMute() {
  muted = !muted;
  var btn = document.getElementById('btn-mute');
  if (btn) btn.textContent = muted ? '🔇' : '🔊';
}

// ─── Game Loop ───
var lastTime = 0;

function gameLoop(timestamp) {
  var dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Start on title screen
showScreen('title-screen');
requestAnimationFrame(gameLoop);

})();
