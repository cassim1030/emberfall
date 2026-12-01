// EMBERFALL world: a seeded forest clearing with a pond, and the whole survival
// loop — chop and mine, gather berries, eat, build a camp, and survive the wolves
// that hunt after dark. One day is DAY_LENGTH seconds; survive as many as you can.
import { BUILD, DAY_LENGTH, FOOD, NODE, PALETTE, PLAYER, WOLF, WORLD } from './config.js';

export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_DAY = 4;

const POND = { x: 420, y: 300, r: 135 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** 0 = deep night, 1 = full daylight; dawn and dusk blend between them. */
export function daylight(time) {
  if (time < 0.05) return time / 0.05;
  if (time < 0.6) return 1;
  if (time < 0.7) return 1 - (time - 0.6) / 0.1;
  return 0;
}

export function clockLabel(time, day) {
  const hours = (6 + time * 24) % 24;
  const hh = Math.floor(hours);
  const mm = Math.floor((hours - hh) * 60);
  const phase = time < 0.6 ? '白天' : time < 0.7 ? '黃昏' : '夜晚';
  return { text: `第 ${day} 天 · ${phase} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, night: time >= 0.7 };
}

export function createWorld(rng) {
  const state = {
    rng,
    time: 0.08,
    day: 1,
    elapsed: 0,
    over: false,
    player: { x: 960, y: 640, hp: 100, hunger: 100, face: -Math.PI / 2, swingT: 0, swingDone: true, invuln: 0, moving: false },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    nodes: [],
    wolves: [],
    builds: [],
    particles: [],
    floats: [],
    stats: { gathered: 0, kills: 0, built: 0 },
    log: '砍樹、採漿果，入夜前生起營火。',
    logT: 0,
    gathering: null,
    gatherT: 0,
    nightSpawned: false,
    spawnT: 0,
    wasNight: false,
  };

  function say(text) {
    state.log = text;
    state.logT = 6;
  }
  function burst(x, y, color, n, speed = 90) {
    for (let i = 0; i < n; i += 1) {
      const a = rng.next() * Math.PI * 2;
      const v = speed * (0.4 + rng.next() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + rng.next() * 0.4, maxLife: 0.9, color, size: 2 + rng.next() * 3 });
    }
  }
  function floatText(x, y, text, color = '#f2ead8') {
    state.floats.push({ x, y, text, life: 1.1, color });
  }
  function addYield(kind, x, y) {
    const yld = NODE[kind].yield;
    for (const [key, amount] of Object.entries(yld)) {
      state.inv[key] += amount;
      floatText(x, y - 18, `+${amount} ${key === 'wood' ? '木材' : key === 'stone' ? '石頭' : key === 'berry' ? '漿果' : '纖維'}`, '#ffd23c');
    }
    state.stats.gathered += 1;
  }

  function scatter(kind, count, radius) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries += 1;
      const x = 90 + rng.next() * (WORLD.width - 180);
      const y = 90 + rng.next() * (WORLD.height - 180);
      if (dist(x, y, 960, 640) < 150) continue;
      if (dist(x, y, POND.x, POND.y) < POND.r + 60) continue;
      if (state.nodes.some((n) => dist(x, y, n.x, n.y) < 95)) continue;
      state.nodes.push({ kind, x, y, hp: NODE[kind].hp, maxHp: NODE[kind].hp, r: radius, regrow: 0 });
      placed += 1;
    }
  }

  function reset() {
    state.time = 0.08;
    state.day = 1;
    state.elapsed = 0;
    state.over = false;
    state.player = { x: 960, y: 640, hp: 100, hunger: 100, face: -Math.PI / 2, swingT: 0, swingDone: true, invuln: 0, moving: false };
    state.inv = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 };
    state.nodes = [];
    state.wolves = [];
    state.builds = [];
    state.particles = [];
    state.floats = [];
    state.stats = { gathered: 0, kills: 0, built: 0 };
    state.log = '砍樹、採漿果，入夜前生起營火。';
    state.logT = 0;
    state.gathering = null;
    state.gatherT = 0;
    state.nightSpawned = false;
    state.spawnT = 0;
    state.wasNight = false;
    scatter('tree', 26, 22);
    scatter('rock', 14, 20);
    scatter('bush', 10, 18);
    scatter('grass', 22, 12);
  }

  function nearestNode(maxDist) {
    const p = state.player;
    let best = null;
    let bestD = maxDist;
    for (const node of state.nodes) {
      if (node.hp <= 0) continue;
      const d = dist(p.x, p.y, node.x, node.y) - node.r;
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(maxDist) {
    const p = state.player;
    let best = null;
    let bestD = maxDist;
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0 || wolf.flee) continue;
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      if (d < bestD) {
        bestD = d;
        best = wolf;
      }
    }
    return best;
  }

  function pushOutCircle(obj, cx, cy, r) {
    const d = dist(obj.x, obj.y, cx, cy);
    const min = r + PLAYER.radius;
    if (d > 0 && d < min) {
      const push = min - d;
      obj.x += ((obj.x - cx) / d) * push;
      obj.y += ((obj.y - cy) / d) * push;
    }
  }

  function spawnWolf() {
    const p = state.player;
    const angle = rng.next() * Math.PI * 2;
    const x = Math.min(WORLD.width - 40, Math.max(40, p.x + Math.cos(angle) * 560));
    const y = Math.min(WORLD.height - 40, Math.max(40, p.y + Math.sin(angle) * 560));
    state.wolves.push({ x, y, hp: WOLF.hp, attackT: 0, spikeT: 0, flee: false, alpha: 1 });
  }

  function damagePlayer(amount, sound) {
    const p = state.player;
    if (p.invuln > 0 || state.over) return;
    p.hp -= amount;
    p.invuln = 0.7;
    burst(p.x, p.y, '#ff5340', 10, 120);
    if (sound) sound.hurt();
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
    }
  }

  function step(dt, dir, actions, mouseWorld, sound) {
    if (state.over) return EVENT_OVER;
    const p = state.player;
    let events = 0;
    state.elapsed += dt;

    // --- day / night ---
    const prevTime = state.time;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      events |= EVENT_DAY;
      if (sound) sound.dawn();
      say(`第 ${state.day} 天開始了。活下去。`);
      for (const wolf of state.wolves) wolf.flee = true;
    }
    const night = state.time >= 0.7;
    if (night && !state.wasNight) {
      state.nightSpawned = true;
      state.spawnT = 0;
      const pack = Math.min(WOLF.nightSpawn + state.day - 1, WOLF.maxPack);
      for (let i = 0; i < pack; i += 1) spawnWolf();
      say('夜幕降臨，狼群出沒！回到營火旁！');
      if (sound) sound.howl();
    }
    if (night && state.wolves.filter((w) => !w.flee).length < WOLF.maxPack) {
      state.spawnT += dt;
      if (state.spawnT > 14) {
        state.spawnT = 0;
        spawnWolf();
      }
    }
    state.wasNight = night;

    // --- movement ---
    p.moving = dir.x !== 0 || dir.y !== 0;
    if (p.moving) {
      const inPond = dist(p.x, p.y, POND.x, POND.y) < POND.r;
      const speed = PLAYER.speed * (inPond ? 0.55 : 1);
      p.x += dir.x * speed * dt;
      p.y += dir.y * speed * dt;
      p.face = Math.atan2(dir.y, dir.x);
    }
    p.x = Math.min(WORLD.width - 24, Math.max(24, p.x));
    p.y = Math.min(WORLD.height - 24, Math.max(24, p.y));
    for (const node of state.nodes) {
      if (node.hp > 0 && (node.kind === 'tree' || node.kind === 'rock')) pushOutCircle(p, node.x, node.y, node.r);
    }
    for (const build of state.builds) {
      if (build.kind === 'campfire') pushOutCircle(p, build.x, build.y, 20);
      else pushOutCircle(p, build.x, build.y, 22);
    }
    if (p.invuln > 0) p.invuln -= dt;

    // --- hunger / health ---
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDps * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        state.over = true;
        return EVENT_OVER;
      }
    }
    const nearFire = state.builds.some((b) => b.kind === 'campfire' && dist(p.x, p.y, b.x, b.y) < 150);
    if (nearFire && p.hp > 0 && p.hp < PLAYER.maxHp) p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.fireHealDps * dt);

    // --- gathering: one E press starts chopping until the node is gone ---
    if (actions.has(1)) {
      const node = nearestNode(PLAYER.gatherReach);
      if (node) {
        state.gathering = node;
        state.gatherT = PLAYER.gatherTime;
        p.face = Math.atan2(node.y - p.y, node.x - p.x);
      }
    }
    if (state.gathering) {
      const node = state.gathering;
      if (node.hp <= 0 || dist(p.x, p.y, node.x, node.y) - node.r > PLAYER.gatherReach + 10 || p.moving) {
        state.gathering = null;
      } else {
        state.gatherT -= dt;
        if (state.gatherT <= 0) {
          state.gatherT = PLAYER.gatherTime;
          node.hp -= 1;
          if (sound) sound.chop();
          burst(node.x, node.y - 10, node.kind === 'tree' ? '#7fae5a' : node.kind === 'rock' ? '#b9bec6' : '#d94f6a', 8, 70);
          if (node.hp <= 0) {
            addYield(node.kind, node.x, node.y);
            if (sound) sound.pickup();
            if (node.kind === 'bush') node.regrow = NODE.bush.regrow;
            state.gathering = null;
          }
        }
      }
    }
    // Bushes regrow after a while.
    for (const node of state.nodes) {
      if (node.kind === 'bush' && node.hp <= 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) node.hp = node.maxHp;
      }
    }

    // --- axe swing ---
    if (actions.has(2) && p.swingT <= 0) {
      p.swingT = PLAYER.swingTime;
      p.swingDone = false;
      const wolf = nearestWolf(PLAYER.swingReach + 30);
      if (wolf) p.face = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    }
    if (p.swingT > 0) {
      p.swingT -= dt;
      if (!p.swingDone && p.swingT <= PLAYER.swingTime / 2) {
        p.swingDone = true;
        for (const wolf of state.wolves) {
          if (wolf.hp <= 0) continue;
          const d = dist(p.x, p.y, wolf.x, wolf.y);
          if (d > PLAYER.swingReach + WOLF.radius) continue;
          const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
          let diff = Math.abs(ang - p.face);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < PLAYER.swingArc / 2) {
            wolf.hp -= PLAYER.swingDamage;
            burst(wolf.x, wolf.y, '#ff5340', 8, 110);
            if (wolf.hp <= 0) {
              state.stats.kills += 1;
              state.inv.meat += 1;
              floatText(wolf.x, wolf.y - 20, '+1 狼肉', '#ffd23c');
              if (sound) sound.wolfDie();
            }
          }
        }
      }
    }

    // --- eating ---
    if (actions.has(4)) {
      if (state.inv.berry > 0) {
        state.inv.berry -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berry.hunger);
        floatText(p.x, p.y - 26, `+${FOOD.berry.hunger} 飽食`, '#8be28b');
        if (sound) sound.eat();
      } else if (state.inv.meat > 0) {
        state.inv.meat -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meat.hunger);
        floatText(p.x, p.y - 26, `+${FOOD.meat.hunger} 飽食`, '#8be28b');
        if (sound) sound.eat();
      } else {
        say('背包裡沒有食物，先採漿果。');
        if (sound) sound.denied();
      }
    }

    // --- wolves ---
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0) continue;
      if (wolf.flee) {
        const a = Math.atan2(wolf.y - p.y, wolf.x - p.x);
        wolf.x += Math.cos(a) * WOLF.speed * 1.2 * dt;
        wolf.y += Math.sin(a) * WOLF.speed * 1.2 * dt;
        wolf.alpha -= dt * 0.5;
        continue;
      }
      wolf.attackT -= dt;
      wolf.spikeT -= dt;
      const d = dist(wolf.x, wolf.y, p.x, p.y);
      // Spikes hurt wolves that step on them.
      for (const build of state.builds) {
        if (build.kind === 'spike' && wolf.spikeT <= 0 && dist(wolf.x, wolf.y, build.x, build.y) < 34) {
          wolf.hp -= 10;
          wolf.spikeT = 0.8;
          burst(wolf.x, wolf.y, '#c9c2b4', 6, 90);
          if (wolf.hp <= 0) {
            state.stats.kills += 1;
            state.inv.meat += 1;
            floatText(wolf.x, wolf.y - 20, '+1 狼肉', '#ffd23c');
            if (sound) sound.wolfDie();
          }
          break;
        }
      }
      if (wolf.hp <= 0) continue;
      // Walls block the pack: a wolf chews the wall instead of walking through it.
      let blocked = false;
      for (const build of state.builds) {
        if (build.kind !== 'wall') continue;
        if (dist(wolf.x, wolf.y, build.x, build.y) < 40) {
          blocked = true;
          if (wolf.attackT <= 0) {
            build.hp -= 8;
            wolf.attackT = WOLF.attackCooldown;
            burst(build.x, build.y, '#8a6b42', 5, 60);
            if (build.hp <= 0) {
              state.builds.splice(state.builds.indexOf(build), 1);
              say('一面木牆被狼群撞倒了！');
            }
          }
          break;
        }
      }
      if (blocked) continue;
      if (d > WOLF.attackReach) {
        const a = Math.atan2(p.y - wolf.y, p.x - wolf.x);
        wolf.x += Math.cos(a) * WOLF.speed * dt;
        wolf.y += Math.sin(a) * WOLF.speed * dt;
      } else if (wolf.attackT <= 0) {
        wolf.attackT = WOLF.attackCooldown;
        damagePlayer(WOLF.damage, sound);
        events |= EVENT_HIT;
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0 && w.alpha > 0);

    // --- build-mode placement (mouse click in world space) ---
    if (mouseWorld && mouseWorld.clicked) {
      const placed = tryBuild(state.buildKind || 'campfire', mouseWorld.x, mouseWorld.y, sound);
      if (!placed && state.buildMode) say('這裡不能建造：材料不夠或位置被佔用了。');
    }

    // --- particles / floats / log ---
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floats) {
      f.life -= dt;
      f.y -= 26 * dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    if (state.logT > 0) state.logT -= dt;

    if (state.over) return events | EVENT_OVER;
    return events;
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([key, amount]) => state.inv[key] >= amount);
  }

  function tryBuild(kind, x, y, sound) {
    const def = BUILD[kind];
    if (!def) return false;
    if (x < 50 || x > WORLD.width - 50 || y < 50 || y > WORLD.height - 50) return false;
    if (!canAfford(def.cost)) {
      if (sound) sound.denied();
      return false;
    }
    if (dist(x, y, state.player.x, state.player.y) < 56) return false;
    if (dist(x, y, POND.x, POND.y) < POND.r + 30) return false;
    if (state.nodes.some((n) => n.hp > 0 && dist(x, y, n.x, n.y) < 52)) return false;
    if (state.builds.some((b) => dist(x, y, b.x, b.y) < 56)) return false;
    for (const [key, amount] of Object.entries(def.cost)) state.inv[key] -= amount;
    state.builds.push({ kind, x, y, hp: def.hp ?? 999, maxHp: def.hp ?? 999, flame: Math.random() * 10 });
    state.stats.built += 1;
    burst(x, y, '#ffd23c', 12, 80);
    floatText(x, y - 26, `${def.name}建好了`, '#ffd23c');
    if (sound) sound.build();
    if (kind === 'campfire') say('營火升起來了。靠近它回血、驅狼。');
    return true;
  }

  function eat(sound) {
    return step(0, { x: 0, y: 0 }, new Set([4]), null, sound);
  }

  reset();
  return {
    state,
    reset,
    step,
    tryBuild,
    eat,
    say,
    daylight: () => daylight(state.time),
    pond: POND,
  };
}
