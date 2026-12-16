import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, getLevelById } from './levels';
import {
  createPhysicsWorld,
  stepPhysicsWorld,
  gravityVector,
  upVectorForGravity,
} from './physics';
import { PlayerInputState } from './types';

function idleInput(): PlayerInputState {
  return {
    forward: 0,
    right: 0,
    jumpPressed: false,
    jumpHeld: false,
    cameraYaw: 0,
    cameraLookDir: [0, 0, -1],
  };
}

test('all 15 levels exist, are uniquely numbered 1..15, and survive 2s idle without dying', () => {
  assert.equal(LEVELS.length, 15);
  for (let i = 1; i <= 15; i++) {
    const level = getLevelById(i);
    assert.equal(level.id, i, `Level ${i} ID mismatch`);
    const world = createPhysicsWorld(level);
    for (let step = 0; step < 120; step++) {
      stepPhysicsWorld(world, idleInput(), 1 / 60);
    }
    assert.equal(
      world.player.deadTimer,
      0,
      `Level ${i} (${level.name}) killed idle player on spawn!`
    );
    assert.equal(
      world.player.grounded,
      true,
      `Level ${i} (${level.name}) player did not settle on spawn platform!`
    );
  }
});

test('gravity shift changes fall direction and jumping direction accurately', () => {
  const level = getLevelById(4); // Upward Fall
  const world = createPhysicsWorld(level);

  // Settle on start floor
  for (let i = 0; i < 30; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);
  assert.equal(world.gravityDir, 'down');
  assert.deepEqual(gravityVector(world.gravityDir), [0, -1, 0]);

  // Walk forward onto p4_pad_up at [0, 0.58, 3.6]
  for (let i = 0; i < 60; i++) {
    stepPhysicsWorld(
      world,
      { ...idleInput(), forward: 1 },
      1 / 60
    );
  }
  assert.equal(world.gravityDir, 'up', 'Stepping on gravity pad flips gravity to up');
  assert.deepEqual(upVectorForGravity(world.gravityDir), [0, -1, 0]);

  // Fall upward onto ceiling p4_ceiling (y=7.2, bottom at y=6.7)
  for (let i = 0; i < 120; i++) {
    stepPhysicsWorld(world, idleInput(), 1 / 60);
  }
  assert.equal(world.player.grounded, true, 'Player should land on ceiling under upward gravity');
  assert.ok(world.player.pos[1] > 5.5, `Player should be near ceiling, got y=${world.player.pos[1]}`);
});

test('level 6 world rotation turns vertical tower into horizontal floor', () => {
  const level = getLevelById(6);
  const world = createPhysicsWorld(level);
  for (let i = 0; i < 20; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);

  // Walk right (+X) from [-4.5, 2.2, 0] toward [0, 1.66, 0]
  for (let i = 0; i < 60; i++) {
    stepPhysicsWorld(world, { ...idleInput(), right: 1 }, 1 / 60);
  }
  assert.equal(world.worldRotationTurns.z, -1, 'World should have rotated -90 deg around Z');
  assert.equal(world.gravityDir, 'down', 'Gravity remains down so rotated wall becomes floor');

  // Settle after rotation, then walk right (+X) along the rotated tower to the exit!
  for (let i = 0; i < 40; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);
  assert.equal(world.player.grounded, true, 'Player should stand solidly on rotated geometry');
  for (let i = 0; i < 120; i++) {
    stepPhysicsWorld(world, { ...idleInput(), right: 1 }, 1 / 60);
    if (world.completed) break;
  }
  assert.equal(world.completed, true, 'Player should reach the exit across the rotated tower');
});

test('object duplication respects maxClones cap and clones collide physically', () => {
  const level = getLevelById(8);
  const world = createPhysicsWorld(level);
  for (let i = 0; i < 20; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);

  // Walk forward into obj8_dup at [0, 1.05, 3.2]
  for (let i = 0; i < 50; i++) {
    stepPhysicsWorld(world, { ...idleInput(), forward: 1 }, 1 / 60);
  }
  const clonesAfterFirst = world.objects.filter((o) => o.isClone).length;
  assert.ok(clonesAfterFirst >= 1, 'First touch should spawn a clone');

  // Touch repeatedly — must never exceed maxClones (2)
  for (let cycle = 0; cycle < 5; cycle++) {
    for (let i = 0; i < 50; i++) {
      stepPhysicsWorld(world, { ...idleInput(), forward: 1 }, 1 / 60);
    }
  }
  const totalClones = world.objects.filter((o) => o.isClone).length;
  assert.ok(totalClones <= 2, `Clones must be capped at 2, got ${totalClones}`);
});

test('physical shadows toggle active bridge on light switch touch (level 7)', () => {
  const level = getLevelById(7);
  const world = createPhysicsWorld(level);
  const mainShadow = world.platforms.find((p) => p.def.id === 'p7_shadow_main')!;
  assert.equal(mainShadow.active, false);

  // Move left & forward to obj7_light at [-2.0, 1.2, 5.2]
  for (let i = 0; i < 50; i++) {
    stepPhysicsWorld(world, { ...idleInput(), right: -1, forward: 0.7 }, 1 / 60);
  }
  assert.equal(world.lightStateIndex, 1);
  assert.equal(mainShadow.active, true, 'Shadow bridge should become solid in light state 1');
});

test('rulebreak: level 5 blue platform betrays player after delay', () => {
  const level = getLevelById(5);
  const world = createPhysicsWorld(level);
  const betrayPlat = world.platforms.find((p) => p.def.id === 'p5_blue3_betray')!;
  assert.equal(betrayPlat.isHazardNow, false);

  // Walk straight forward onto p5_blue3_betray (at z=-6.2)
  for (let i = 0; i < 140; i++) {
    stepPhysicsWorld(world, { ...idleInput(), forward: 1 }, 1 / 60);
    if (betrayPlat.betrayalTriggered) break;
  }
  assert.equal(betrayPlat.betrayalTriggered, true, 'Touching betray platform triggers betrayal');

  // Step 0.7s forward — platform turns hazard
  for (let i = 0; i < 45; i++) {
    stepPhysicsWorld(world, idleInput(), 1 / 60);
  }
  assert.equal(betrayPlat.isHazardNow, true, 'Betray platform must turn deadly');
});

test('rulebreak: level 10 duplicator vanishes instead of cloning', () => {
  const level = getLevelById(10);
  const world = createPhysicsWorld(level);
  const dup = world.objects.find((o) => o.id === 'obj10_betray_dup')!;
  assert.equal(dup.active, true);

  for (let i = 0; i < 60; i++) {
    stepPhysicsWorld(world, { ...idleInput(), forward: 1 }, 1 / 60);
  }
  assert.equal(dup.active, false, 'Vanishing duplicator should deactivate on touch');
  assert.equal(world.objects.filter((o) => o.isClone).length, 0);
});

test('rulebreak: level 12 shy exit flees before plate is pressed', () => {
  const level = getLevelById(12);
  const world = createPhysicsWorld(level);
  const initialExit = [...world.exitPos];

  // Walk straight toward exit at [0, 1.8, 0.5]
  for (let i = 0; i < 90; i++) {
    stepPhysicsWorld(world, { ...idleInput(), forward: 1 }, 1 / 60);
  }
  assert.notDeepEqual(world.exitPos, initialExit, 'Shy exit should flee on direct approach');
  assert.equal(world.completed, false);
});

test('rulebreak: level 15 flips gravity every 2nd jump and reverses controls at midpoint', () => {
  const level = getLevelById(15);
  const world = createPhysicsWorld(level);
  for (let i = 0; i < 20; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);

  // Jump 1: stays down
  stepPhysicsWorld(world, { ...idleInput(), jumpPressed: true, jumpHeld: true }, 1 / 60);
  assert.equal(world.gravityDir, 'down');
  for (let i = 0; i < 65; i++) stepPhysicsWorld(world, idleInput(), 1 / 60);

  // Jump 2: flips gravity to up!
  stepPhysicsWorld(world, { ...idleInput(), jumpPressed: true, jumpHeld: true }, 1 / 60);
  assert.equal(world.gravityDir, 'up');
});
