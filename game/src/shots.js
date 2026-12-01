// The four screenshot scenes behind ?shot=day|build|night|dawn. Each one stages a
// real world state directly (same seed, same layout as a live game) and the
// renderer paints it twice, so the frame is what the game really looks like —
// the first by name is the cover. Every scene shows the HUD: health, hunger,
// inventory, day/night, and the threat or the thing built.
import { SCREEN_PLAY } from './render.js';

function nearestNodeOf(state, kind) {
  return state.nodes.find((n) => n.kind === kind && n.hp > 0);
}

function addBuild(state, kind, x, y) {
  const hp = kind === 'wall' ? 40 : kind === 'spike' ? 30 : 999;
  state.builds.push({ kind, x, y, hp, maxHp: hp, flame: 1.3 });
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  const p = s.player;

  if (name === 'build') {
    // Afternoon at the camp: a lit campfire, two walls, a spike trap, and the
    // player about to place another wall (ghost preview in build mode).
    s.time = 0.45;
    s.inv = { wood: 8, stone: 6, berry: 3, fiber: 4, meat: 0 };
    s.stats = { gathered: 9, kills: 0, built: 3 };
    p.x = 930;
    p.y = 620;
    addBuild(s, 'campfire', 900, 580);
    addBuild(s, 'wall', 852, 556);
    addBuild(s, 'wall', 948, 556);
    addBuild(s, 'spike', 996, 640);
    s.log = '營地成形了。入夜前再補一面牆。';
    s.logT = 99;
    return { screen: SCREEN_PLAY, best: 0, buildMode: true, buildKind: 'wall', ghost: { kind: 'wall', x: 1000, y: 556, ok: true } };
  }

  if (name === 'night') {
    // Deep night: three wolves closing in on a wounded, hungry player by the fire.
    s.time = 0.84;
    s.inv = { wood: 4, stone: 2, berry: 1, fiber: 2, meat: 1 };
    s.stats = { gathered: 12, kills: 1, built: 3 };
    p.hp = 68;
    p.hunger = 41;
    p.x = 920;
    p.y = 610;
    p.face = Math.PI / 4;
    addBuild(s, 'campfire', 900, 580);
    addBuild(s, 'wall', 852, 556);
    addBuild(s, 'spike', 996, 640);
    s.wolves = [
      { x: 1060, y: 520, hp: 30, attackT: 0, spikeT: 0, flee: false, alpha: 1 },
      { x: 1100, y: 660, hp: 18, attackT: 0.4, spikeT: 0, flee: false, alpha: 1 },
      { x: 780, y: 700, hp: 30, attackT: 0, spikeT: 0, flee: false, alpha: 1 },
    ];
    s.log = '狼群來了！揮斧驅趕，別離開營火！';
    s.logT = 99;
    return { screen: SCREEN_PLAY, best: 1, buildMode: false, buildKind: 'campfire', ghost: null };
  }

  if (name === 'dawn') {
    // Dawn of day 2: the camp held, a wolf flees into the trees, the sun is up.
    s.time = 0.03;
    s.day = 2;
    s.inv = { wood: 11, stone: 7, berry: 5, fiber: 6, meat: 2 };
    s.stats = { gathered: 16, kills: 2, built: 4 };
    p.x = 930;
    p.y = 620;
    addBuild(s, 'campfire', 900, 580);
    addBuild(s, 'wall', 852, 556);
    addBuild(s, 'wall', 948, 556);
    addBuild(s, 'spike', 996, 640);
    s.wolves = [{ x: 1180, y: 420, hp: 15, attackT: 0, spikeT: 0, flee: true, alpha: 0.6 }];
    s.log = '活過第一夜。天亮了，繼續採集。';
    s.logT = 99;
    return { screen: SCREEN_PLAY, best: 1, buildMode: false, buildKind: 'campfire', ghost: null };
  }

  // day (default): morning gathering — the player is mid-chop on a pine, a berry
  // bush beside them, backpack already holding wood, stone and berries.
  s.time = 0.18;
  s.inv = { wood: 6, stone: 4, berry: 3, fiber: 2, meat: 0 };
  s.stats = { gathered: 5, kills: 0, built: 0 };
  const tree = nearestNodeOf(s, 'tree');
  if (tree) {
    tree.hp = 1;
    p.x = tree.x + 52;
    p.y = tree.y + 8;
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    s.gathering = tree;
    s.gatherT = 0.12;
  }
  s.log = '砍樹、採漿果，入夜前生起營火。';
  s.logT = 99;
  return { screen: SCREEN_PLAY, best: 0, buildMode: false, buildKind: 'campfire', ghost: null };
}
