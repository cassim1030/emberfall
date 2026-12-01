// EMBERFALL renderer: all drawing, canvas 2D, no images. The camera follows the
// player across a 1920x1280 clearing; the HUD is drawn in screen space on top.
// Night is a radial darkening centred on the player, with campfire glow.
import { BUILD, FONT, PALETTE, VIEW, WORLD } from './config.js';
import { clockLabel, daylight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function mixColor(c1, c2, t) {
  const a = parseInt(c1.slice(1), 16);
  const b = parseInt(c2.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  // Fixed ground texture: grass tufts and pebbles scattered once, so the ground
  // does not shimmer between frames.
  const dots = [];
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i += 1) {
    dots.push({ x: rnd() * WORLD.width, y: rnd() * WORLD.height, r: 1 + rnd() * 2.4, shade: rnd() });
  }

  function bar(x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawTree(x, y, s, light) {
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(x - 3 * s, y - 4 * s, 6 * s, 14 * s);
    ctx.fillStyle = mixColor(PALETTE.treeDark, PALETTE.tree, light);
    for (let i = 0; i < 3; i += 1) {
      const w = (26 - i * 6) * s;
      const top = y - (10 + i * 16) * s;
      ctx.beginPath();
      ctx.moveTo(x, top - 12 * s);
      ctx.lineTo(x - w / 2, top + 10 * s);
      ctx.lineTo(x + w / 2, top + 10 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWolf(wolf, light) {
    ctx.save();
    ctx.globalAlpha = wolf.alpha;
    ctx.translate(wolf.x, wolf.y);
    const ang = Math.atan2(wolf.flee ? -1 : 0, 0);
    void ang;
    ctx.fillStyle = mixColor('#23262e', PALETTE.wolf, light);
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(15, -11);
    ctx.lineTo(18, -19);
    ctx.lineTo(22, -11);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-32, -6);
    ctx.lineTo(-30, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(22, -6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, light, time) {
    const bob = p.moving ? Math.sin(time * 14) * 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.3);
    if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    // Cloak body.
    ctx.fillStyle = mixColor('#2c4260', PALETTE.cloak, light);
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-13, 12);
    ctx.lineTo(13, 12);
    ctx.closePath();
    ctx.fill();
    // Hooded head.
    ctx.fillStyle = mixColor('#8a6f4d', '#c9a06a', light);
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixColor('#2c4260', PALETTE.cloak, light);
    ctx.beginPath();
    ctx.arc(0, -17, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    // Axe, raised while swinging.
    const swing = p.swingT > 0 ? (1 - p.swingT / 0.32) * Math.PI * 1.1 : 0;
    ctx.save();
    ctx.rotate(p.face + swing - Math.PI / 2 + 0.6);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.fillStyle = '#c9c2b4';
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(10, -20);
    ctx.lineTo(0, -16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawBuild(build, light, time) {
    if (build.kind === 'campfire') {
      ctx.fillStyle = '#5d6167';
      ctx.beginPath();
      ctx.ellipse(build.x, build.y + 6, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      const flick = 1 + Math.sin(time * 9 + build.flame) * 0.18 + Math.sin(time * 23 + build.flame * 2) * 0.1;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(build.x, build.y - 26 * flick);
      ctx.quadraticCurveTo(build.x + 11, build.y - 6, build.x, build.y + 4);
      ctx.quadraticCurveTo(build.x - 11, build.y - 6, build.x, build.y - 26 * flick);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.moveTo(build.x, build.y - 15 * flick);
      ctx.quadraticCurveTo(build.x + 6, build.y - 2, build.x, build.y + 4);
      ctx.quadraticCurveTo(build.x - 6, build.y - 2, build.x, build.y - 15 * flick);
      ctx.fill();
    } else if (build.kind === 'wall') {
      ctx.fillStyle = PALETTE.wall;
      ctx.fillRect(build.x - 24, build.y - 12, 48, 24);
      ctx.strokeStyle = '#5d4526';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(build.x - 24, build.y + i * 8);
        ctx.lineTo(build.x + 24, build.y + i * 8);
        ctx.stroke();
      }
      if (build.hp < 40) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(build.x - 20, build.y - 20, 40, 4);
        ctx.fillStyle = '#ff5340';
        ctx.fillRect(build.x - 20, build.y - 20, 40 * (build.hp / 40), 4);
      }
    } else {
      ctx.fillStyle = PALETTE.spike;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(build.x + i * 14 - 6, build.y + 8);
        ctx.lineTo(build.x + i * 14, build.y - 14);
        ctx.lineTo(build.x + i * 14 + 6, build.y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawHud(world, buildMode, buildKind) {
    const s = world.state;
    const p = s.player;
    const light = daylight(s.time);
    ctx.textBaseline = 'alphabetic';
    // Top bar.
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, VIEW.width, 64);
    bar(16, 12, 220, 16, p.hp / 100, p.hp > 30 ? '#5ec95e' : '#ff5340', `❤ ${Math.ceil(p.hp)}`);
    bar(16, 34, 220, 16, p.hunger / 100, p.hunger > 30 ? '#e8a33c' : '#ff5340', `🍖 ${Math.ceil(p.hunger)}`);
    const clock = clockLabel(s.time, s.day);
    ctx.fillStyle = clock.night ? '#ffd23c' : PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(clock.text, VIEW.width / 2, 28);
    // Day/night dial.
    const cx = VIEW.width / 2;
    const cy = 46;
    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.stroke();
    const dialA = -Math.PI / 2 + s.time * Math.PI * 2;
    ctx.fillStyle = clock.night ? '#ffd23c' : '#ffb62c';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(dialA) * 9, cy + Math.sin(dialA) * 9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`活過 ${s.day - 1} 天 · 採集 ${s.stats.gathered} · 擊殺 ${s.stats.kills} · 建造 ${s.stats.built}`, VIEW.width - 16, 26);
    ctx.fillText(`WASD 移動 · E 採集 · Space 揮斧 · F 進食 · B 建造`, VIEW.width - 16, 46);
    // Objective / log line.
    if (s.logT > 0) {
      ctx.fillStyle = 'rgba(12,16,12,0.72)';
      const w = ctx.measureText(s.log).width + 28;
      ctx.fillRect((VIEW.width - w) / 2, 72, w, 28);
      ctx.fillStyle = '#ffd23c';
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(s.log, VIEW.width / 2, 92);
    }
    // Inventory bar.
    const items = [
      ['🪵 木材', s.inv.wood],
      ['🪨 石頭', s.inv.stone],
      ['🫐 漿果', s.inv.berry],
      ['🌾 纖維', s.inv.fiber],
      ['🍖 狼肉', s.inv.meat],
    ];
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(16, VIEW.height - 52, 400, 40);
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'left';
    let ix = 30;
    for (const [name, count] of items) {
      ctx.fillStyle = count > 0 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`${name} ${count}`, ix, VIEW.height - 26);
      ix += 76;
    }
    // Build palette.
    if (buildMode) {
      const keys = Object.keys(BUILD);
      ctx.fillStyle = PALETTE.hud;
      ctx.fillRect(VIEW.width - 430, VIEW.height - 52, 414, 40);
      ctx.font = `14px ${FONT}`;
      let bx = VIEW.width - 416;
      for (const key of keys) {
        const def = BUILD[key];
        const cost = Object.entries(def.cost).map(([k, v]) => `${v}${k === 'wood' ? '木' : '石'}`).join('+');
        const afford = Object.entries(def.cost).every(([k, v]) => s.inv[k] >= v);
        ctx.fillStyle = buildKind === key ? '#ffd23c' : afford ? PALETTE.text : PALETTE.muted;
        ctx.fillText(`[${def.key}] ${def.name} ${cost}`, bx, VIEW.height - 26);
        bx += 138;
      }
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('按 B 開啟建造（營火 / 木牆 / 尖刺）', VIEW.width - 16, VIEW.height - 26);
    }
    // Low-health warning.
    if (p.hp <= 30 && !s.over) {
      ctx.fillStyle = `rgba(255, 83, 64, ${0.5 + Math.sin(s.elapsed * 6) * 0.2})`;
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 血量危險 — 靠近營火回血，或按 F 進食', VIEW.width / 2, 118);
    }
    void light;
  }

  function draw(state, screen, best, buildMode, buildKind, ghost) {
    const world = state;
    const s = world.state;
    const p = s.player;
    const light = daylight(s.time);
    const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));

    ctx.save();
    // Ground.
    const ground = mixColor(PALETTE.grassNight, PALETTE.grassDay, light);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.translate(-camX, -camY);
    for (const d of dots) {
      ctx.fillStyle = d.shade > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pond.
    ctx.fillStyle = mixColor('#16324a', PALETTE.water, light);
    ctx.beginPath();
    ctx.ellipse(world.pond.x, world.pond.y, world.pond.r, world.pond.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(world.pond.x - 30, world.pond.y - 18, 46, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Nodes, sorted so nearer things draw over farther ones.
    const drawables = [];
    for (const node of s.nodes) drawables.push({ y: node.y, draw: () => drawNode(node, light) });
    for (const build of s.builds) drawables.push({ y: build.y, draw: () => drawBuild(build, light, s.elapsed) });
    for (const wolf of s.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, light) });
    drawables.push({ y: p.y, draw: () => drawPlayer(p, light, s.elapsed) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Gather progress ring over the node being worked.
    if (s.gathering && s.gathering.hp > 0) {
      const n = s.gathering;
      const frac = 1 - s.gatherT / 0.3;
      ctx.strokeStyle = '#ffd23c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(n.x, n.y - 34, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    }
    // Build ghost.
    if (buildMode && ghost) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      drawBuild({ kind: ghost.kind, x: ghost.x, y: ghost.y, hp: 999, maxHp: 999, flame: 0 }, light, s.elapsed);
      ctx.restore();
      ctx.strokeStyle = ghost.ok ? '#8be28b' : '#ff5340';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Particles and floating text.
    for (const pt of s.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of s.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Night darkening: transparent near the player, dark at the edges.
    if (light < 1) {
      const px = p.x - camX;
      const py = p.y - camY;
      const g = ctx.createRadialGradient(px, py, 90, px, py, 620);
      g.addColorStop(0, `rgba(6, 10, 28, ${(1 - light) * 0.12})`);
      g.addColorStop(0.55, `rgba(6, 10, 28, ${(1 - light) * 0.55})`);
      g.addColorStop(1, `rgba(4, 6, 20, ${(1 - light) * 0.88})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      // Campfire glow.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const build of s.builds) {
        if (build.kind !== 'campfire') continue;
        const bx = build.x - camX;
        const by = build.y - camY;
        const fg = ctx.createRadialGradient(bx, by, 8, bx, by, 190);
        fg.addColorStop(0, 'rgba(255, 154, 60, 0.34)');
        fg.addColorStop(1, 'rgba(255, 154, 60, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(bx, by, 190, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHud(world, buildMode, buildKind);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(6, 10, 8, 0.62)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23c';
      ctx.font = `bold 84px ${FONT}`;
      ctx.fillText('EMBERFALL', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `32px ${FONT}`;
      ctx.fillText('餘 燼 求 生', VIEW.width / 2, 300);
      ctx.font = `18px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('白天採集、建造營地；夜晚狼群出沒。活過越多的天，越接近黎明。', VIEW.width / 2, 340);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `17px ${FONT}`;
      ctx.fillText('WASD / 方向鍵 移動　·　E 採集（靠近樹、岩石、漿果叢按一次就會一直砍）', VIEW.width / 2, 400);
      ctx.fillText('Space 揮斧驅狼　·　F 吃漿果 / 狼肉　·　B 建造，1 營火 2 木牆 3 尖刺，滑鼠點擊放置', VIEW.width / 2, 428);
      ctx.fillText('P 暫停　·　R 重新開始　·　靠近營火回血；飢餓歸零會持續扣血', VIEW.width / 2, 456);
      ctx.fillStyle = '#ffd23c';
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText('按空白鍵或點擊開始', VIEW.width / 2, 520);
      if (best > 0) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `16px ${FONT}`;
        ctx.fillText(`最佳紀錄：活過 ${best} 天`, VIEW.width / 2, 556);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(6, 10, 8, 0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 48px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('已暫停', VIEW.width / 2, 340);
      ctx.font = `18px ${FONT}`;
      ctx.fillText('按 P 或空白鍵繼續 · R 重新開始', VIEW.width / 2, 384);
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(10, 4, 4, 0.72)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ff5340';
      ctx.font = `bold 56px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('你在荒野中倒下了', VIEW.width / 2, 300);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `22px ${FONT}`;
      ctx.fillText(`活過 ${s.day - 1} 天 · 採集 ${s.stats.gathered} · 擊殺 ${s.stats.kills} · 建造 ${s.stats.built}`, VIEW.width / 2, 356);
      if (s.day - 1 > best) {
        ctx.fillStyle = '#ffd23c';
        ctx.fillText('新紀錄！', VIEW.width / 2, 394);
      }
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText('按 R 或空白鍵再活一次', VIEW.width / 2, 440);
    }
  }

  function drawNode(node, light) {
    if (node.kind === 'tree') {
      drawTree(node.x, node.y, node.hp < node.maxHp ? 0.85 : 1, light);
      if (node.hp < node.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(node.x - 16, node.y - 58, 32, 5);
        ctx.fillStyle = '#ffd23c';
        ctx.fillRect(node.x - 16, node.y - 58, 32 * (node.hp / node.maxHp), 5);
      }
    } else if (node.kind === 'rock') {
      ctx.fillStyle = mixColor(PALETTE.rockDark, PALETTE.rock, light);
      ctx.beginPath();
      ctx.moveTo(node.x - 20, node.y + 8);
      ctx.lineTo(node.x - 12, node.y - 14);
      ctx.lineTo(node.x + 10, node.y - 16);
      ctx.lineTo(node.x + 20, node.y + 6);
      ctx.closePath();
      ctx.fill();
      if (node.hp < node.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(node.x - 16, node.y - 26, 32, 5);
        ctx.fillStyle = '#ffd23c';
        ctx.fillRect(node.x - 16, node.y - 26, 32 * (node.hp / node.maxHp), 5);
      }
    } else if (node.kind === 'bush') {
      ctx.fillStyle = mixColor('#1e4a26', '#2e6b34', light);
      ctx.beginPath();
      ctx.arc(node.x - 8, node.y, 12, 0, Math.PI * 2);
      ctx.arc(node.x + 8, node.y - 4, 12, 0, Math.PI * 2);
      ctx.arc(node.x, node.y + 4, 12, 0, Math.PI * 2);
      ctx.fill();
      if (node.hp > 0) {
        ctx.fillStyle = PALETTE.berry;
        for (const [dx, dy] of [[-8, -2], [8, -6], [0, 2], [4, 6]]) {
          ctx.beginPath();
          ctx.arc(node.x + dx, node.y + dy, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = mixColor('#3d5a2e', '#7fae5a', light);
      ctx.lineWidth = 2;
      for (const [dx, h] of [[-8, 12], [0, 16], [8, 11]]) {
        ctx.beginPath();
        ctx.moveTo(node.x + dx, node.y + 4);
        ctx.lineTo(node.x + dx + 3, node.y + 4 - h);
        ctx.stroke();
      }
    }
  }

  return { draw };
}
