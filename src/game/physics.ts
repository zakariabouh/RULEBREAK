import {
  GravityDir,
  LevelDef,
  PhysicsWorldState,
  PlayerInputState,
  RuntimeObject,
  RuntimePlatform,
  Vec3,
} from './types';

export const GRAVITY_ACCEL = 26;
export const PLAYER_RADIUS = 0.44;
export const PLAYER_MOVE_SPEED = 7.4;
export const PLAYER_GROUND_ACCEL = 42;
export const PLAYER_AIR_ACCEL = 22;
export const PLAYER_JUMP_SPEED = 11.2;
export const COYOTE_TIME = 0.12;
export const JUMP_BUFFER_TIME = 0.13;

export function gravityVector(dir: GravityDir): Vec3 {
  switch (dir) {
    case 'down':
      return [0, -1, 0];
    case 'up':
      return [0, 1, 0];
    case 'left':
      return [-1, 0, 0];
    case 'right':
      return [1, 0, 0];
    case 'forward':
      return [0, 0, -1];
    case 'backward':
      return [0, 0, 1];
  }
}

export function upVectorForGravity(dir: GravityDir): Vec3 {
  const g = gravityVector(dir);
  return [-g[0] || 0, -g[1] || 0, -g[2] || 0];
}

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function length3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function normalize3(v: Vec3): Vec3 {
  const len = length3(v);
  if (len < 1e-6) return [0, 1, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Computes orthonormal movement basis (up, forward, right) perpendicular to active gravity.
 */
export function buildMovementBasis(
  gravityDir: GravityDir,
  cameraLookDir: Vec3,
  cameraUpHint: Vec3 = [0, 1, 0]
): { up: Vec3; forward: Vec3; right: Vec3 } {
  const up = upVectorForGravity(gravityDir);
  // Project cameraLookDir onto the plane perpendicular to up
  const projDot = dot3(cameraLookDir, up);
  let fwd: Vec3 = [
    cameraLookDir[0] - up[0] * projDot,
    cameraLookDir[1] - up[1] * projDot,
    cameraLookDir[2] - up[2] * projDot,
  ];
  if (length3(fwd) < 0.15) {
    // Fallback if camera looks straight along gravity axis
    const altDot = dot3(cameraUpHint, up);
    fwd = [
      cameraUpHint[0] - up[0] * altDot,
      cameraUpHint[1] - up[1] * altDot,
      cameraUpHint[2] - up[2] * altDot,
    ];
    if (length3(fwd) < 0.15) {
      fwd = Math.abs(up[2]) < 0.9 ? [0, 0, -1] : [1, 0, 0];
      const d = dot3(fwd, up);
      fwd = [fwd[0] - up[0] * d, fwd[1] - up[1] * d, fwd[2] - up[2] * d];
    }
  }
  const forward = normalize3(fwd);
  const right = normalize3(cross3(forward, up));
  return { up, forward, right };
}

export function rotatePoint90(v: Vec3, axis: 'x' | 'z', step: 1 | -1): Vec3 {
  const [x, y, z] = v;
  if (axis === 'x') {
    return step === 1 ? [x, -z, y] : [x, z, -y];
  }
  return step === 1 ? [-y, x, z] : [y, -x, z];
}

export function rotateSize90(s: Vec3, axis: 'x' | 'z'): Vec3 {
  const [sx, sy, sz] = s;
  if (axis === 'x') return [sx, sz, sy];
  return [sy, sx, sz];
}

export function rotateGravity90(
  dir: GravityDir,
  axis: 'x' | 'z',
  step: 1 | -1
): GravityDir {
  const g = gravityVector(dir);
  const r = rotatePoint90(g, axis, step);
  if (r[1] < -0.5) return 'down';
  if (r[1] > 0.5) return 'up';
  if (r[0] < -0.5) return 'left';
  if (r[0] > 0.5) return 'right';
  if (r[2] < -0.5) return 'forward';
  return 'backward';
}

export function createPhysicsWorld(
  level: LevelDef,
  attempts = 1
): PhysicsWorldState {
  const platforms: RuntimePlatform[] = level.platforms.map((def) => ({
    def,
    pos: [...def.pos] as Vec3,
    size: [...def.size] as Vec3,
    active: !def.startsInactive && def.kind !== 'shadow_bridge',
    isHazardNow: def.kind === 'hazard',
    betrayalTimer: 0,
    betrayalTriggered: false,
    visibleAlpha: def.kind === 'invisible' ? 0 : 1,
    pressed: false,
  }));

  // Initialize shadow bridges for lightStateIndex === 0
  for (const p of platforms) {
    if (p.def.kind === 'shadow_bridge') {
      p.active = (p.def.lightStateIndex ?? 0) === 0;
    }
  }

  const objects: RuntimeObject[] = level.objects.map((def) => ({
    id: def.id,
    kind: def.kind,
    pos: [...def.pos] as Vec3,
    vel: [0, 0, 0],
    size: [...def.size] as Vec3,
    isClone: false,
    clonesSpawned: 0,
    maxClones: def.maxClones ?? 2,
    vanishesOnTouch: Boolean(def.vanishesOnTouch),
    lightStatesCount: def.lightStatesCount ?? 2,
    active: true,
    touchCooldown: 0,
  }));

  return {
    level,
    player: {
      pos: [...level.spawn] as Vec3,
      vel: [0, 0, 0],
      radius: PLAYER_RADIUS,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpHeld: false,
      facingYaw: 0,
      squash: 1,
      walkCycle: 0,
      jumpCount: 0,
      deadTimer: 0,
    },
    gravityDir: level.initialGravity,
    controlsReversed: Boolean(level.initialControlsReversed),
    timeFrozen: false,
    lightStateIndex: 0,
    worldRotationTurns: { x: 0, z: 0 },
    platforms,
    objects,
    activatedSwitches: new Set<string>(),
    exitPos: [...level.exit] as Vec3,
    shyExitStep: 0,
    triggeredRuleBreaks: new Set<string>(),
    elapsedTime: 0,
    simTime: 0,
    attempts,
    completed: false,
    padCooldown: 0,
    cameraShake: 0,
    lastBannerTitle: level.introTitle ?? null,
    lastBannerText: level.introBody ?? null,
    bannerTimer: level.introTitle ? 4.2 : 0,
    events: [],
  };
}

export function resolveSphereBox(
  center: Vec3,
  radius: number,
  boxCenter: Vec3,
  boxSize: Vec3
): { hit: boolean; normal: Vec3; penetration: number } {
  const hx = boxSize[0] * 0.5;
  const hy = boxSize[1] * 0.5;
  const hz = boxSize[2] * 0.5;

  const dx = center[0] - boxCenter[0];
  const dy = center[1] - boxCenter[1];
  const dz = center[2] - boxCenter[2];

  const cx = Math.max(-hx, Math.min(hx, dx));
  const cy = Math.max(-hy, Math.min(hy, dy));
  const cz = Math.max(-hz, Math.min(hz, dz));

  const rx = dx - cx;
  const ry = dy - cy;
  const rz = dz - cz;
  const distSq = rx * rx + ry * ry + rz * rz;

  if (distSq >= radius * radius) {
    return { hit: false, normal: [0, 0, 0], penetration: 0 };
  }

  const dist = Math.sqrt(distSq);
  if (dist > 1e-5) {
    return {
      hit: true,
      normal: [rx / dist, ry / dist, rz / dist],
      penetration: radius - dist,
    };
  }

  // Center is inside box: push out along shallowest axis
  const ox = hx - Math.abs(dx);
  const oy = hy - Math.abs(dy);
  const oz = hz - Math.abs(dz);
  if (ox <= oy && ox <= oz) {
    return {
      hit: true,
      normal: [dx >= 0 ? 1 : -1, 0, 0],
      penetration: radius + ox,
    };
  }
  if (oy <= ox && oy <= oz) {
    return {
      hit: true,
      normal: [0, dy >= 0 ? 1 : -1, 0],
      penetration: radius + oy,
    };
  }
  return {
    hit: true,
    normal: [0, 0, dz >= 0 ? 1 : -1],
    penetration: radius + oz,
  };
}

function boxesOverlap(
  aPos: Vec3,
  aSize: Vec3,
  bPos: Vec3,
  bSize: Vec3
): boolean {
  return (
    Math.abs(aPos[0] - bPos[0]) < (aSize[0] + bSize[0]) * 0.5 &&
    Math.abs(aPos[1] - bPos[1]) < (aSize[1] + bSize[1]) * 0.5 &&
    Math.abs(aPos[2] - bPos[2]) < (aSize[2] + bSize[2]) * 0.5
  );
}

function triggerDeath(world: PhysicsWorldState) {
  if (world.player.deadTimer > 0 || world.completed) return;
  world.player.deadTimer = 0.45;
  world.cameraShake = Math.max(world.cameraShake, 0.7);
  world.events.push({ type: 'death' });
}

function respawnInPlace(world: PhysicsWorldState) {
  const nextAttempts = world.attempts + 1;
  const fresh = createPhysicsWorld(world.level, nextAttempts);
  world.player = fresh.player;
  world.gravityDir = fresh.gravityDir;
  world.controlsReversed = fresh.controlsReversed;
  world.timeFrozen = fresh.timeFrozen;
  world.lightStateIndex = fresh.lightStateIndex;
  world.worldRotationTurns = fresh.worldRotationTurns;
  world.platforms = fresh.platforms;
  world.objects = fresh.objects;
  world.activatedSwitches = fresh.activatedSwitches;
  world.exitPos = fresh.exitPos;
  world.shyExitStep = fresh.shyExitStep;
  world.triggeredRuleBreaks = fresh.triggeredRuleBreaks;
  world.simTime = 0;
  world.padCooldown = 0;
  world.attempts = nextAttempts;
  // Keep elapsedTime ticking? Actually reset elapsedTime per attempt or keep cumulative—keeping attempt timer clean feels fairer:
  world.elapsedTime = 0;
}

export function stepPhysicsWorld(
  world: PhysicsWorldState,
  input: PlayerInputState,
  rawDt: number
): void {
  world.events.length = 0;
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0 || world.completed) return;

  if (world.bannerTimer > 0) {
    world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  }
  world.cameraShake = Math.max(0, world.cameraShake - dt * 2.2);
  world.padCooldown = Math.max(0, world.padCooldown - dt);

  // Handle death respawn countdown
  if (world.player.deadTimer > 0) {
    world.player.deadTimer -= dt;
    if (world.player.deadTimer <= 0) {
      respawnInPlace(world);
    }
    return;
  }

  world.elapsedTime += dt;
  if (!world.timeFrozen) {
    world.simTime += dt;
  }

  const gVec = gravityVector(world.gravityDir);
  const upVec = upVectorForGravity(world.gravityDir);

  // 1. Update dynamic platform states (moving, shadow bridges, invisible, betrayal timers)
  for (const plat of world.platforms) {
    if (plat.def.kind === 'moving' && plat.def.moveOffset) {
      const spd = plat.def.moveSpeed ?? 1.2;
      const phase = 0.5 - 0.5 * Math.cos(world.simTime * spd);
      const prevPos: Vec3 = [...plat.pos] as Vec3;
      plat.pos = [
        plat.def.pos[0] + plat.def.moveOffset[0] * phase,
        plat.def.pos[1] + plat.def.moveOffset[1] * phase,
        plat.def.pos[2] + plat.def.moveOffset[2] * phase,
      ];
      // Carry player if standing on this moving platform
      if (world.player.grounded) {
        const delta = sub3(plat.pos, prevPos);
        const expand: Vec3 = [
          plat.size[0] + 0.3,
          plat.size[1] + 0.3,
          plat.size[2] + 0.3,
        ];
        const probe = resolveSphereBox(
          world.player.pos,
          world.player.radius + 0.14,
          plat.pos,
          expand
        );
        if (probe.hit && dot3(probe.normal, upVec) > 0.5) {
          world.player.pos = add3(world.player.pos, delta);
        }
      }
    }

    if (plat.def.kind === 'shadow_bridge') {
      plat.active = (plat.def.lightStateIndex ?? 0) === world.lightStateIndex;
    }

    if (plat.def.startsInactive && plat.def.kind !== 'shadow_bridge') {
      // Activated via switch ID matching either plat.def.id or requiresSwitchId
      plat.active =
        world.activatedSwitches.has(plat.def.id) ||
        (plat.def.requiresSwitchId
          ? world.activatedSwitches.has(plat.def.requiresSwitchId)
          : false);
    }

    if (plat.def.kind === 'invisible') {
      if (plat.def.revealMode === 'switch' && plat.def.requiresSwitchId) {
        const on = world.activatedSwitches.has(plat.def.requiresSwitchId);
        plat.active = on;
        plat.visibleAlpha = on ? 1 : 0.08;
      } else {
        // Revealed when player/camera is NOT looking directly at it
        const toPlat = normalize3(sub3(plat.pos, world.player.pos));
        const lookDot = dot3(normalize3(input.cameraLookDir), toPlat);
        const isLookedAway = lookDot < 0.45;
        plat.active = isLookedAway;
        const targetAlpha = isLookedAway ? 0.92 : 0.08;
        plat.visibleAlpha += (targetAlpha - plat.visibleAlpha) * Math.min(1, dt * 10);
      }
    }

    if (plat.betrayalTimer > 0) {
      plat.betrayalTimer -= dt;
      if (plat.betrayalTimer <= 0) {
        plat.betrayalTimer = 0;
        plat.isHazardNow = true;
        world.cameraShake = Math.max(world.cameraShake, 0.35);
      }
    }
  }

  // 2. Check silent_reverse rulebreak trigger
  if (world.level.ruleBreaks) {
    for (const rb of world.level.ruleBreaks) {
      if (
        rb.type === 'silent_reverse' &&
        !world.triggeredRuleBreaks.has(rb.id)
      ) {
        const d = length3(sub3(world.player.pos, rb.triggerPos));
        if (d <= rb.triggerRadius) {
          world.triggeredRuleBreaks.add(rb.id);
          world.controlsReversed = !world.controlsReversed;
          world.cameraShake = Math.max(world.cameraShake, 0.45);
          world.lastBannerTitle = rb.bannerTitle;
          world.lastBannerText = rb.bannerText;
          world.bannerTimer = 4.0;
          world.events.push({
            type: 'rule_break',
            bannerTitle: rb.bannerTitle,
            bannerText: rb.bannerText,
          });
        }
      }
    }
  }

  // 3. Player input & movement along gravity-orthogonal plane
  const inv = world.controlsReversed ? -1 : 1;
  const moveForwardInput = input.forward * inv;
  const moveRightInput = input.right * inv;

  const basis = buildMovementBasis(world.gravityDir, input.cameraLookDir);
  let wishDir: Vec3 = [
    basis.forward[0] * moveForwardInput + basis.right[0] * moveRightInput,
    basis.forward[1] * moveForwardInput + basis.right[1] * moveRightInput,
    basis.forward[2] * moveForwardInput + basis.right[2] * moveRightInput,
  ];
  const wishLen = length3(wishDir);
  if (wishLen > 1) {
    wishDir = scale3(wishDir, 1 / wishLen);
  }

  const p = world.player;
  // Separate current velocity into planar (tangent) and vertical (along upVec)
  const vUp = dot3(p.vel, upVec);
  const vPlanar: Vec3 = sub3(p.vel, scale3(upVec, vUp));
  const targetPlanar = scale3(wishDir, PLAYER_MOVE_SPEED);
  const accel = p.grounded ? PLAYER_GROUND_ACCEL : PLAYER_AIR_ACCEL;
  const diff = sub3(targetPlanar, vPlanar);
  const diffLen = length3(diff);
  const maxStep = accel * dt;
  const nextPlanar =
    diffLen <= maxStep
      ? targetPlanar
      : add3(vPlanar, scale3(diff, maxStep / Math.max(diffLen, 1e-6)));

  let nextUp = vUp - GRAVITY_ACCEL * dt;

  // Coyote & jump buffering
  if (p.grounded) {
    p.coyoteTimer = COYOTE_TIME;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    p.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  }

  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    nextUp = PLAYER_JUMP_SPEED;
    p.grounded = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.squash = 1.24;
    p.jumpCount += 1;
    world.events.push({ type: 'jump' });

    // Check jump_shifts_gravity rulebreak
    if (world.level.ruleBreaks) {
      for (const rb of world.level.ruleBreaks) {
        if (
          rb.type === 'jump_shifts_gravity' &&
          p.jumpCount % rb.everyNthJump === 0
        ) {
          const idx =
            Math.floor(p.jumpCount / rb.everyNthJump) % rb.cycleDirs.length;
          const nextDir = rb.cycleDirs[idx];
          if (nextDir !== world.gravityDir) {
            world.gravityDir = nextDir;
            world.cameraShake = Math.max(world.cameraShake, 0.4);
            world.events.push({
              type: 'gravity_shift',
              bannerTitle: rb.bannerTitle,
              bannerText: rb.bannerText,
            });
            if (!world.triggeredRuleBreaks.has(rb.id)) {
              world.triggeredRuleBreaks.add(rb.id);
              world.lastBannerTitle = rb.bannerTitle;
              world.lastBannerText = rb.bannerText;
              world.bannerTimer = 3.8;
            }
          }
        }
      }
    }
  }

  // Variable jump height when button released early
  if (!input.jumpHeld && nextUp > 2.5) {
    nextUp *= Math.pow(0.42, dt * 12);
  }

  p.vel = add3(nextPlanar, scale3(upVec, nextUp));
  p.pos = add3(p.pos, scale3(p.vel, dt));

  // Walk cycle & squash recovery
  const planarSpeed = length3(nextPlanar);
  if (p.grounded && planarSpeed > 0.3) {
    p.walkCycle += planarSpeed * dt * 2.1;
  }
  p.squash += (1 - p.squash) * Math.min(1, dt * 14);

  // 4. Interactive objects physics + player interaction
  for (let i = 0; i < world.objects.length; i++) {
    const obj = world.objects[i];
    if (!obj.active) continue;
    obj.touchCooldown = Math.max(0, obj.touchCooldown - dt);

    if (obj.kind === 'push_block' || (obj.kind === 'duplicator' && obj.isClone)) {
      // Gravity & friction for movable physical blocks
      const objUp = dot3(obj.vel, upVec);
      const objPlanar = sub3(obj.vel, scale3(upVec, objUp));
      const dampedPlanar = scale3(objPlanar, Math.max(0, 1 - dt * 8));
      const newObjUp = objUp - GRAVITY_ACCEL * dt;
      obj.vel = add3(dampedPlanar, scale3(upVec, newObjUp));
      obj.pos = add3(obj.pos, scale3(obj.vel, dt));

      // Collide object against active solid platforms
      for (const plat of world.platforms) {
        if (!plat.active) continue;
        const half = Math.max(obj.size[0], obj.size[1], obj.size[2]) * 0.5;
        const res = resolveSphereBox(obj.pos, half, plat.pos, plat.size);
        if (res.hit) {
          obj.pos = add3(obj.pos, scale3(res.normal, res.penetration));
          const vn = dot3(obj.vel, res.normal);
          if (vn < 0) {
            obj.vel = sub3(obj.vel, scale3(res.normal, vn));
          }
        }
      }

      // Collide object against other active objects (clones stack / collide!)
      for (let j = 0; j < world.objects.length; j++) {
        if (i === j) continue;
        const other = world.objects[j];
        if (!other.active) continue;
        const half = Math.max(obj.size[0], obj.size[1], obj.size[2]) * 0.5;
        const res = resolveSphereBox(obj.pos, half, other.pos, other.size);
        if (res.hit) {
          obj.pos = add3(obj.pos, scale3(res.normal, res.penetration * 0.5));
          other.pos = sub3(other.pos, scale3(res.normal, res.penetration * 0.5));
          const vn = dot3(obj.vel, res.normal);
          if (vn < 0) {
            obj.vel = sub3(obj.vel, scale3(res.normal, vn));
          }
        }
      }
    }

    // Player vs Object collision & interaction
    const pRes = resolveSphereBox(p.pos, p.radius, obj.pos, obj.size);
    if (pRes.hit) {
      if (obj.kind === 'duplicator' && obj.touchCooldown <= 0) {
        obj.touchCooldown = 0.75;
        if (obj.vanishesOnTouch) {
          obj.active = false;
          world.cameraShake = Math.max(world.cameraShake, 0.35);
          const rb = world.level.ruleBreaks?.find(
            (r) => r.type === 'duplicator_vanish'
          );
          if (rb && !world.triggeredRuleBreaks.has(rb.id)) {
            world.triggeredRuleBreaks.add(rb.id);
            world.lastBannerTitle = rb.bannerTitle;
            world.lastBannerText = rb.bannerText;
            world.bannerTimer = 4.0;
          }
          world.events.push({
            type: 'vanish',
            bannerTitle: rb?.bannerTitle,
            bannerText: rb?.bannerText,
          });
          continue;
        } else if (!obj.isClone && obj.clonesSpawned < obj.maxClones) {
          obj.clonesSpawned += 1;
          const offsetDir = normalize3(
            add3(
              scale3(basis.right, obj.clonesSpawned % 2 === 1 ? 1.35 : -1.35),
              scale3(upVec, 0.5)
            )
          );
          const clonePos = add3(obj.pos, scale3(offsetDir, 1.35));
          world.objects.push({
            id: `${obj.id}_clone_${obj.clonesSpawned}`,
            kind: 'duplicator',
            pos: clonePos,
            vel: [0, 0, 0],
            size: [...obj.size] as Vec3,
            isClone: true,
            sourceId: obj.id,
            clonesSpawned: 0,
            maxClones: 0,
            vanishesOnTouch: false,
            lightStatesCount: 1,
            active: true,
            touchCooldown: 0.5,
          });
          world.events.push({ type: 'duplicate' });
        }
      } else if (obj.kind === 'light_switch' && obj.touchCooldown <= 0) {
        obj.touchCooldown = 0.7;
        const totalStates = Math.max(
          2,
          world.level.lightStates?.length ?? obj.lightStatesCount
        );
        world.lightStateIndex = (world.lightStateIndex + 1) % totalStates;
        world.events.push({ type: 'shadow_shift' });
      } else if (obj.kind === 'time_crystal' && obj.touchCooldown <= 0) {
        obj.touchCooldown = 0.7;
        world.timeFrozen = !world.timeFrozen;
        world.events.push({ type: 'time_toggle' });
      }

      // Physical separation & push impulse
      p.pos = add3(p.pos, scale3(pRes.normal, pRes.penetration));
      const vn = dot3(p.vel, pRes.normal);
      if (vn < 0) {
        p.vel = sub3(p.vel, scale3(pRes.normal, vn));
      }
      if (dot3(pRes.normal, upVec) > 0.6) {
        p.grounded = true;
      }
      if (
        (obj.kind === 'push_block' || (obj.kind === 'duplicator' && obj.isClone)) &&
        Math.abs(dot3(pRes.normal, upVec)) < 0.5
      ) {
        // Push horizontally
        const pushDir: Vec3 = [-pRes.normal[0], -pRes.normal[1], -pRes.normal[2]];
        obj.vel = add3(obj.vel, scale3(pushDir, 4.2));
      }
    }
  }

  // 5. Player vs Platforms collision & triggers
  const wasGrounded = p.grounded;
  let nowGrounded = false;

  for (const plat of world.platforms) {
    if (plat.def.kind === 'pressure_plate') {
      // Check if player or any active block is on the plate
      let weightOnPlate = false;
      const plateZonePos = add3(plat.pos, scale3(upVec, 0.35));
      const plateZoneSize: Vec3 = [
        plat.size[0] + 0.25,
        plat.size[1] + 0.8,
        plat.size[2] + 0.25,
      ];
      if (
        boxesOverlap(
          p.pos,
          [p.radius * 2, p.radius * 2, p.radius * 2],
          plateZonePos,
          plateZoneSize
        )
      ) {
        weightOnPlate = true;
      } else {
        for (const obj of world.objects) {
          if (!obj.active) continue;
          if (
            (obj.kind === 'push_block' || obj.kind === 'duplicator') &&
            boxesOverlap(obj.pos, obj.size, plateZonePos, plateZoneSize)
          ) {
            weightOnPlate = true;
            break;
          }
        }
      }
      if (weightOnPlate && !plat.pressed) {
        plat.pressed = true;
        if (plat.def.activatesId) {
          world.activatedSwitches.add(plat.def.activatesId);
        }
        world.events.push({ type: 'plate_press' });
      } else if (!weightOnPlate && plat.pressed) {
        // Keep switch pressed once activated unless a block was moved off?
        // Allowing latching for player-only plates, or continuous if blocks exist on level:
        const hasMovableBlocks = world.objects.some(
          (o) => o.kind === 'push_block' || o.kind === 'duplicator'
        );
        if (hasMovableBlocks && plat.def.activatesId) {
          plat.pressed = false;
          world.activatedSwitches.delete(plat.def.activatesId);
        }
      }
    }

    if (!plat.active) continue;

    const res = resolveSphereBox(p.pos, p.radius, plat.pos, plat.size);
    if (!res.hit) continue;

    if (plat.isHazardNow) {
      triggerDeath(world);
      return;
    }

    // Resolve penetration
    p.pos = add3(p.pos, scale3(res.normal, res.penetration));
    const vn = dot3(p.vel, res.normal);
    if (vn < 0) {
      p.vel = sub3(p.vel, scale3(res.normal, vn));
    }

    if (dot3(res.normal, upVec) > 0.62) {
      nowGrounded = true;
    }

    // Blue Betrayal Rulebreak check
    if (
      plat.def.kind === 'blue_safe' &&
      !plat.betrayalTriggered &&
      world.level.ruleBreaks
    ) {
      for (const rb of world.level.ruleBreaks) {
        if (
          rb.type === 'blue_betrayal' &&
          rb.targetPlatformIds.includes(plat.def.id)
        ) {
          plat.betrayalTriggered = true;
          plat.betrayalTimer = rb.delaySeconds;
          if (!world.triggeredRuleBreaks.has(rb.id)) {
            world.triggeredRuleBreaks.add(rb.id);
            world.lastBannerTitle = rb.bannerTitle;
            world.lastBannerText = rb.bannerText;
            world.bannerTimer = 4.2;
            world.events.push({
              type: 'rule_break',
              bannerTitle: rb.bannerTitle,
              bannerText: rb.bannerText,
            });
          }
        }
      }
    }

    // Gravity Pad
    if (
      plat.def.kind === 'gravity_pad' &&
      plat.def.gravityTarget &&
      world.padCooldown <= 0 &&
      plat.def.gravityTarget !== world.gravityDir
    ) {
      world.gravityDir = plat.def.gravityTarget;
      world.padCooldown = 0.65;
      world.cameraShake = Math.max(world.cameraShake, 0.35);
      world.events.push({ type: 'gravity_shift' });
    }

    // World Rotation Pad
    if (
      plat.def.kind === 'rotation_pad' &&
      plat.def.rotateAxis &&
      plat.def.rotateStep &&
      world.padCooldown <= 0
    ) {
      const axis = plat.def.rotateAxis;
      const step = plat.def.rotateStep;
      world.padCooldown = 0.9;
      world.cameraShake = Math.max(world.cameraShake, 0.45);
      if (axis === 'x') world.worldRotationTurns.x += step;
      else world.worldRotationTurns.z += step;

      // Rotate all platforms, objects, player, exit, and gravity around origin
      for (const rp of world.platforms) {
        rp.pos = rotatePoint90(rp.pos, axis, step);
        rp.size = rotateSize90(rp.size, axis);
        if (rp.def.moveOffset) {
          // Keep runtime consistent
        }
      }
      for (const ro of world.objects) {
        ro.pos = rotatePoint90(ro.pos, axis, step);
        ro.size = rotateSize90(ro.size, axis);
        ro.vel = [0, 0, 0];
      }
      p.pos = rotatePoint90(p.pos, axis, step);
      p.vel = [0, 0, 0];
      world.exitPos = rotatePoint90(world.exitPos, axis, step);
      world.events.push({ type: 'world_rotate' });
    }
  }

  if (nowGrounded && !wasGrounded && dot3(p.vel, upVec) <= 0.5) {
    p.squash = 0.78;
    world.events.push({ type: 'land' });
  }
  p.grounded = nowGrounded;

  // 6. Shy Exit Rulebreak check
  if (world.level.ruleBreaks) {
    for (const rb of world.level.ruleBreaks) {
      if (rb.type === 'shy_exit') {
        const switchesOk =
          !rb.requiresSwitchIds ||
          rb.requiresSwitchIds.every((id) => world.activatedSwitches.has(id));
        const distToExit = length3(sub3(p.pos, world.exitPos));
        if (
          !switchesOk &&
          distToExit < rb.triggerDistance &&
          world.shyExitStep < rb.fleePositions.length
        ) {
          world.exitPos = [...rb.fleePositions[world.shyExitStep]] as Vec3;
          world.shyExitStep += 1;
          world.cameraShake = Math.max(world.cameraShake, 0.35);
          if (!world.triggeredRuleBreaks.has(rb.id)) {
            world.triggeredRuleBreaks.add(rb.id);
            world.lastBannerTitle = rb.bannerTitle;
            world.lastBannerText = rb.bannerText;
            world.bannerTimer = 4.2;
          }
          world.events.push({
            type: 'rule_break',
            bannerTitle: rb.bannerTitle,
            bannerText: rb.bannerText,
          });
        }
      }
    }
  }

  // 7. Exit Goal Check
  const exitSize = world.level.exitSize ?? [1.5, 2.0, 1.5];
  if (
    boxesOverlap(
      p.pos,
      [p.radius * 1.8, p.radius * 1.8, p.radius * 1.8],
      world.exitPos,
      exitSize
    )
  ) {
    world.completed = true;
    world.events.push({ type: 'victory' });
    return;
  }

  // 8. Void Fall Check along active gravity direction
  const distAlongGravity = dot3(p.pos, gVec);
  if (distAlongGravity > world.level.voidDistance || length3(p.pos) > 75) {
    triggerDeath(world);
  }
}
