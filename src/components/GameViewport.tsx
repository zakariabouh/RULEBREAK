import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  buildMovementBasis,
  createPhysicsWorld,
  stepPhysicsWorld,
  upVectorForGravity,
} from '../game/physics';
import { getLevelById } from '../game/levels';
import { createProceduralTextures } from '../game/textures';
import {
  createExitPortalRig,
  createInteractiveObjectGroup,
  createPlayerRig,
} from '../game/models';
import { SoundEngine } from '../game/audio';
import {
  GameScreenState,
  GravityDir,
  PhysicsWorldState,
  RuleId,
  Vec3,
} from '../game/types';

export interface HudSnapshot {
  levelId: number;
  levelName: string;
  chapterTitle: string;
  subtitle: string;
  hint: string;
  activeRules: RuleId[];
  gravityDir: GravityDir;
  controlsReversed: boolean;
  timeFrozen: boolean;
  elapsedTime: number;
  attempts: number;
  bannerTitle: string | null;
  bannerText: string | null;
  bannerVisible: boolean;
}

interface GameViewportProps {
  screenState: GameScreenState;
  currentLevelId: number;
  restartNonce: number;
  mouseSensitivity: number;
  soundEngine: SoundEngine;
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelComplete: (timeSeconds: number, attempts: number) => void;
  onWebglError?: (msg: string) => void;
}

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camUp = new THREE.Vector3(0, 1, 0);
const _targetUp = new THREE.Vector3(0, 1, 0);
const _camPos = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _playerQuat = new THREE.Quaternion();
const _targetPlayerQuat = new THREE.Quaternion();
const _rotMat = new THREE.Matrix4();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export const GameViewport: React.FC<GameViewportProps> = ({
  screenState,
  currentLevelId,
  restartNonce,
  mouseSensitivity,
  soundEngine,
  onHudUpdate,
  onLevelComplete,
  onWebglError,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const screenRef = useRef(screenState);
  screenRef.current = screenState;

  const levelIdRef = useRef(currentLevelId);
  const restartNonceRef = useRef(restartNonce);
  const sensRef = useRef(mouseSensitivity);
  sensRef.current = mouseSensitivity;

  const onHudRef = useRef(onHudUpdate);
  onHudRef.current = onHudUpdate;

  const onCompleteRef = useRef(onLevelComplete);
  onCompleteRef.current = onLevelComplete;

  const soundRef = useRef(soundEngine);
  soundRef.current = soundEngine;

  const rebuildLevelFnRef = useRef<((id: number) => void) | null>(null);

  useEffect(() => {
    if (
      levelIdRef.current !== currentLevelId ||
      restartNonceRef.current !== restartNonce
    ) {
      levelIdRef.current = currentLevelId;
      restartNonceRef.current = restartNonce;
      rebuildLevelFnRef.current?.(currentLevelId);
    }
  }, [currentLevelId, restartNonce]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL probe
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebglError?.('WebGL could not be initialized on this device.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // 2. Scene, Camera, Studio Environment, Lighting
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b18);
    scene.fog = new THREE.FogExp2(0x070b18, 0.019);

    const camera = new THREE.PerspectiveCamera(
      54,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      160
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x0f172a, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.85);
    keyLight.position.set(11, 18, 9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -18;
      keyLight.shadow.camera.right = 18;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.9);
    rimLight.position.set(-10, -4, -12);
    scene.add(rimLight);

    // 3. Procedural Textures & Materials
    const textures = createProceduralTextures(renderer);

    const solidMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.03,
      roughness: 0.76,
      metalness: 0.08,
    });

    const wallFloorMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: textures.stoneAlbedo,
      bumpMap: textures.stoneBump,
      bumpScale: 0.04,
      roughness: 0.68,
      metalness: 0.14,
    });

    const shadowBridgeMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      emissive: 0x312e81,
      emissiveIntensity: 0.35,
      roughness: 0.9,
      metalness: 0.05,
    });

    // 4. Pooled Particles (InstancedMesh)
    const AMBIENT_COUNT = 96;
    const ambientGeo = new THREE.OctahedronGeometry(0.08, 0);
    const ambientMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
    });
    const ambientInstanced = new THREE.InstancedMesh(
      ambientGeo,
      ambientMat,
      AMBIENT_COUNT
    );
    ambientInstanced.frustumCulled = false;
    const ambientSeeds: { x: number; y: number; z: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < AMBIENT_COUNT; i++) {
      ambientSeeds.push({
        x: (Math.sin(i * 12.9898) * 43758.5453 % 1) * 28 - 14,
        y: ((Math.sin(i * 78.233) * 19341.123) % 1) * 18 - 6,
        z: ((Math.sin(i * 39.123) * 91823.412) % 1) * 32 - 16,
        speed: 0.3 + (i % 5) * 0.12,
        phase: i * 0.7,
      });
    }
    scene.add(ambientInstanced);

    const BURST_POOL = 48;
    const burstGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const burstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const burstInstanced = new THREE.InstancedMesh(
      burstGeo,
      burstMat,
      BURST_POOL
    );
    burstInstanced.frustumCulled = false;
    const bursts: BurstParticle[] = [];
    for (let i = 0; i < BURST_POOL; i++) {
      bursts.push({
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0x22d3ee),
      });
      _dummy.position.set(0, -999, 0);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      burstInstanced.setMatrixAt(i, _dummy.matrix);
      burstInstanced.setColorAt(i, _color);
    }
    scene.add(burstInstanced);
    let burstCursor = 0;

    function spawnBurst(
      origin: Vec3,
      hexColor: number,
      count: number,
      speed = 4.5
    ) {
      for (let i = 0; i < count; i++) {
        const bp = bursts[burstCursor];
        burstCursor = (burstCursor + 1) % BURST_POOL;
        bp.pos.set(origin[0], origin[1], origin[2]);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const s = speed * (0.4 + Math.random() * 0.8);
        bp.vel.set(
          Math.sin(phi) * Math.cos(theta) * s,
          Math.cos(phi) * s,
          Math.sin(phi) * Math.sin(theta) * s
        );
        bp.maxLife = 0.4 + Math.random() * 0.35;
        bp.life = bp.maxLife;
        bp.color.setHex(hexColor);
      }
    }

    // 5. Player Rig, Exit Portal, & Dynamic Level Group
    const playerRig = createPlayerRig(textures.contactShadow);
    scene.add(playerRig.root);

    const exitRig = createExitPortalRig();
    scene.add(exitRig.root);

    const levelGroup = new THREE.Group();
    scene.add(levelGroup);

    // Track per-level meshes for sync + disposal
    const platformMeshes = new Map<
      string,
      { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; colliderProxy?: THREE.Mesh }
    >();
    const objectGroups = new Map<string, THREE.Group>();
    const solidRayTargets: THREE.Object3D[] = [];

    let world: PhysicsWorldState = createPhysicsWorld(
      getLevelById(levelIdRef.current)
    );
    let cameraYaw = 0;
    let cameraPitch = 0.44;
    let completionNotified = false;
    let lastHudEmit = 0;

    function clearLevelGroup() {
      platformMeshes.forEach(({ mesh, mat }) => {
        mesh.geometry.dispose();
        if (mat !== solidMat && mat !== wallFloorMat && mat !== shadowBridgeMat) {
          mat.dispose();
        }
      });
      platformMeshes.clear();
      objectGroups.forEach((grp) => {
        grp.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = c as THREE.Mesh;
            m.geometry.dispose();
            if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
            else m.material.dispose();
          }
        });
      });
      objectGroups.clear();
      solidRayTargets.length = 0;
      while (levelGroup.children.length > 0) {
        levelGroup.remove(levelGroup.children[0]);
      }
    }

    function syncObjectMeshes() {
      // Remove meshes for inactive/missing objects, add meshes for newly cloned objects
      for (const obj of world.objects) {
        let grp = objectGroups.get(obj.id);
        if (!grp) {
          grp = createInteractiveObjectGroup(obj.kind, obj.size, obj.isClone);
          levelGroup.add(grp);
          objectGroups.set(obj.id, grp);
          if (obj.isClone) {
            spawnBurst(obj.pos, 0xfacc15, 14, 5.2);
          }
        }
        grp.visible = obj.active;
        grp.position.set(obj.pos[0], obj.pos[1], obj.pos[2]);
        if (obj.kind === 'light_switch' || obj.kind === 'time_crystal') {
          grp.rotation.y += 0.02;
        }
      }
    }

    function buildLevelScene(levelId: number) {
      clearLevelGroup();
      const level = getLevelById(levelId);
      world = createPhysicsWorld(level, 1);
      completionNotified = false;
      cameraYaw = 0;
      cameraPitch = 0.46;

      // Reset camera & player alignment immediately
      const up = upVectorForGravity(world.gravityDir);
      _camUp.set(up[0], up[1], up[2]);
      _targetUp.copy(_camUp);

      for (const plat of world.platforms) {
        const geo = new THREE.BoxGeometry(
          plat.def.size[0],
          plat.def.size[1],
          plat.def.size[2]
        );
        let mat: THREE.MeshStandardMaterial;
        switch (plat.def.kind) {
          case 'solid':
            mat = solidMat;
            break;
          case 'wall_floor':
            mat = wallFloorMat;
            break;
          case 'shadow_bridge':
            mat = shadowBridgeMat;
            break;
          case 'blue_safe':
            mat = new THREE.MeshStandardMaterial({
              color: 0x22d3ee,
              emissive: 0x0891b2,
              emissiveIntensity: 0.35,
              roughness: 0.32,
              metalness: 0.2,
            });
            break;
          case 'hazard':
            mat = new THREE.MeshStandardMaterial({
              color: 0xef4444,
              emissive: 0xb91c1c,
              emissiveIntensity: 0.7,
              roughness: 0.35,
              metalness: 0.15,
            });
            break;
          case 'gravity_pad':
            mat = new THREE.MeshStandardMaterial({
              color: 0xa855f7,
              emissive: 0x7e22ce,
              emissiveIntensity: 0.85,
              map: textures.padGlyph,
              roughness: 0.25,
              metalness: 0.3,
            });
            break;
          case 'rotation_pad':
            mat = new THREE.MeshStandardMaterial({
              color: 0xf59e0b,
              emissive: 0x6366f1,
              emissiveIntensity: 0.7,
              map: textures.padGlyph,
              roughness: 0.25,
              metalness: 0.45,
            });
            break;
          case 'pressure_plate':
            mat = new THREE.MeshStandardMaterial({
              color: 0xfacc15,
              emissive: 0xca8a04,
              emissiveIntensity: 0.6,
              map: textures.padGlyph,
              roughness: 0.3,
              metalness: 0.35,
            });
            break;
          case 'invisible':
            mat = new THREE.MeshStandardMaterial({
              color: 0x67e8f9,
              emissive: 0x06b6d4,
              emissiveIntensity: 0.45,
              roughness: 0.2,
              metalness: 0.2,
              transparent: true,
              opacity: 0.1,
            });
            break;
          case 'moving':
            mat = new THREE.MeshStandardMaterial({
              color: 0x94a3b8,
              emissive: 0x0284c7,
              emissiveIntensity: 0.28,
              roughness: 0.45,
              metalness: 0.4,
            });
            break;
        }

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(plat.pos[0], plat.pos[1], plat.pos[2]);
        mesh.castShadow = plat.def.kind !== 'invisible';
        mesh.receiveShadow = true;
        mesh.visible = plat.active || plat.def.kind === 'invisible';
        levelGroup.add(mesh);

        if (plat.def.kind === 'solid' || plat.def.kind === 'wall_floor') {
          solidRayTargets.push(mesh);
        }
        platformMeshes.set(plat.def.id, { mesh, mat });
      }

      syncObjectMeshes();
      exitRig.root.position.set(world.exitPos[0], world.exitPos[1], world.exitPos[2]);
      playerRig.root.position.set(
        world.player.pos[0],
        world.player.pos[1],
        world.player.pos[2]
      );

      // Snap camera behind player on level load
      _camPos.set(
        world.player.pos[0],
        world.player.pos[1] + 5.5,
        world.player.pos[2] + 9.5
      );
      camera.position.copy(_camPos);
      camera.up.copy(_camUp);
      camera.lookAt(world.player.pos[0], world.player.pos[1], world.player.pos[2]);

      emitHudNow();
    }

    rebuildLevelFnRef.current = buildLevelScene;

    function emitHudNow() {
      onHudRef.current({
        levelId: world.level.id,
        levelName: world.level.name,
        chapterTitle: world.level.chapterTitle,
        subtitle: world.level.subtitle,
        hint: world.level.hint,
        activeRules: world.level.activeRules,
        gravityDir: world.gravityDir,
        controlsReversed: world.controlsReversed,
        timeFrozen: world.timeFrozen,
        elapsedTime: world.elapsedTime,
        attempts: world.attempts,
        bannerTitle: world.lastBannerTitle,
        bannerText: world.lastBannerText,
        bannerVisible: world.bannerTimer > 0 && Boolean(world.lastBannerTitle),
      });
    }

    buildLevelScene(levelIdRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Unified Input State
    const keys = new Set<string>();
    let jumpQueued = false;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      soundRef.current.unlock();
      if (screenRef.current !== 'playing') return;
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!keys.has(code)) {
        if (code === 'Space') {
          jumpQueued = true;
        }
      }
      keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onBlur = () => {
      keys.clear();
      isDragging = false;
      jumpQueued = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      soundRef.current.unlock();
      if (screenRef.current !== 'playing') return;
      isDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || screenRef.current !== 'playing') return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      const s = 0.0055 * sensRef.current;
      cameraYaw -= dx * s;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * s, -0.35, 1.15);
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive viewport
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 7. Animation Loop (afterDraw-paced on software WebGL, rAF on GPU)
    const startMs = performance.now();
    let prevMs = startMs;
    const raycaster = new THREE.Raycaster();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const rawDt = (nowMs - prevMs) * 0.001;
      prevMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const elapsed = (nowMs - startMs) * 0.001;
      const mode = screenRef.current;

      // Ambient floating particles
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        const s = ambientSeeds[i];
        _dummy.position.set(
          s.x + Math.sin(elapsed * s.speed + s.phase) * 0.6,
          s.y + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.5,
          s.z
        );
        _dummy.rotation.set(elapsed * 0.4 + s.phase, elapsed * 0.3, 0);
        _dummy.scale.setScalar(0.8 + 0.3 * Math.sin(elapsed + s.phase));
        _dummy.updateMatrix();
        ambientInstanced.setMatrixAt(i, _dummy.matrix);
      }
      ambientInstanced.instanceMatrix.needsUpdate = true;

      // Update burst particles
      for (let i = 0; i < BURST_POOL; i++) {
        const bp = bursts[i];
        if (bp.life > 0) {
          bp.life -= dt;
          bp.pos.addScaledVector(bp.vel, dt);
          bp.vel.multiplyScalar(Math.max(0, 1 - dt * 3.5));
          const s = Math.max(0, bp.life / bp.maxLife);
          _dummy.position.copy(bp.pos);
          _dummy.rotation.set(bp.life * 6, bp.life * 4, 0);
          _dummy.scale.setScalar(s);
          _dummy.updateMatrix();
          burstInstanced.setMatrixAt(i, _dummy.matrix);
          burstInstanced.setColorAt(i, bp.color);
        } else {
          _dummy.position.set(0, -999, 0);
          _dummy.scale.setScalar(0);
          _dummy.updateMatrix();
          burstInstanced.setMatrixAt(i, _dummy.matrix);
        }
      }
      burstInstanced.instanceMatrix.needsUpdate = true;
      if (burstInstanced.instanceColor) {
        burstInstanced.instanceColor.needsUpdate = true;
      }

      if (mode === 'title') {
        // Live World Camera Tour (oblique Monument Valley framing)
        const angle = 0.72 + elapsed * 0.16;
        const r = 14.5;
        _camPos.set(
          Math.sin(angle) * r,
          7.2 + Math.sin(elapsed * 0.4) * 0.7,
          Math.cos(angle) * r
        );
        camera.position.lerp(_camPos, 1 - Math.exp(-3 * dt));
        camera.up.set(0, 1, 0);
        camera.lookAt(-1.2, 1.4, -1.5);
        exitRig.crystal.rotation.y = elapsed * 1.4;
        exitRig.ring.rotation.z = elapsed * 0.9;
        playerRig.halo.rotation.z = elapsed * 1.5;
      } else if (mode === 'playing') {
        // Keyboard orbit Q/E support
        if (keys.has('KeyQ')) cameraYaw += 1.9 * dt;
        if (keys.has('KeyE')) cameraYaw -= 1.9 * dt;

        // Compute camera look direction in active gravity frame
        const up = upVectorForGravity(world.gravityDir);
        _targetUp.set(up[0], up[1], up[2]);
        _camUp.lerp(_targetUp, 1 - Math.exp(-6.5 * dt)).normalize();

        // Build horizontal camera orbit around _targetUp
        const basis = buildMovementBasis(
          world.gravityDir,
          [-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw)],
          [0, 1, 0]
        );
        // If gravity is horizontal (left/right), rotate forward smoothly via cameraYaw around _targetUp
        _v1.set(basis.forward[0], basis.forward[1], basis.forward[2]);
        _v2.set(basis.right[0], basis.right[1], basis.right[2]);
        // Re-derive clean yaw-rotated look vector around _targetUp when gravity is non-down
        let lookDirArr: Vec3;
        if (world.gravityDir === 'down' || world.gravityDir === 'up') {
          const sign = world.gravityDir === 'up' ? -1 : 1;
          lookDirArr = [
            -Math.sin(cameraYaw * sign),
            0,
            -Math.cos(cameraYaw * sign),
          ];
        } else {
          // Orbit smoothly around the active up vector
          _v3.set(0, 0, -1);
          const d = _v3.dot(_targetUp);
          _v3.addScaledVector(_targetUp, -d);
          if (_v3.lengthSq() < 0.05) _v3.set(0, 1, 0);
          _v3.normalize().applyAxisAngle(_targetUp, cameraYaw);
          lookDirArr = [_v3.x, _v3.y, _v3.z];
        }

        const fwdInput =
          (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const rightInput =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

        const prevGravity = world.gravityDir;
        const prevFrozen = world.timeFrozen;

        stepPhysicsWorld(
          world,
          {
            forward: fwdInput,
            right: rightInput,
            jumpPressed: jumpQueued,
            jumpHeld: keys.has('Space'),
            cameraYaw,
            cameraLookDir: lookDirArr,
          },
          dt
        );
        jumpQueued = false;

        // Process discrete gameplay events (audio + particles + immediate HUD)
        let forceHudEmit = false;
        for (const ev of world.events) {
          soundRef.current.playEvent(ev.type);
          forceHudEmit = true;
          if (ev.type === 'jump') {
            spawnBurst(world.player.pos, 0x22d3ee, 6, 3.0);
          } else if (ev.type === 'land') {
            spawnBurst(world.player.pos, 0x94a3b8, 5, 2.2);
          } else if (ev.type === 'gravity_shift') {
            spawnBurst(world.player.pos, 0xa855f7, 18, 5.5);
          } else if (ev.type === 'world_rotate') {
            spawnBurst(world.player.pos, 0xf59e0b, 20, 6.0);
          } else if (ev.type === 'rule_break') {
            spawnBurst(world.player.pos, 0xef4444, 22, 6.2);
          } else if (ev.type === 'vanish') {
            spawnBurst(world.player.pos, 0xf87171, 18, 5.0);
          } else if (ev.type === 'death') {
            spawnBurst(world.player.pos, 0xef4444, 24, 6.5);
          } else if (ev.type === 'victory') {
            spawnBurst(world.exitPos, 0x10b981, 28, 7.0);
          }
        }

        if (prevGravity !== world.gravityDir || prevFrozen !== world.timeFrozen) {
          soundRef.current.setAtmosphereMode(
            world.gravityDir !== 'down',
            world.timeFrozen
          );
          forceHudEmit = true;
        }

        const pSpeed = Math.hypot(world.player.vel[0], world.player.vel[2]);
        soundRef.current.playFootstep(dt, pSpeed, world.player.grounded);

        // Update platform meshes (positions, betrayal crimson glow, pressure plate depression, invisible alpha)
        for (const plat of world.platforms) {
          const entry = platformMeshes.get(plat.def.id);
          if (!entry) continue;
          const { mesh, mat } = entry;

          // Update geometry dimensions if world rotated 90 deg
          mesh.position.set(plat.pos[0], plat.pos[1], plat.pos[2]);
          const sx = plat.size[0] / plat.def.size[0];
          const sy = plat.size[1] / plat.def.size[1];
          const sz = plat.size[2] / plat.def.size[2];
          mesh.scale.set(sx, sy, sz);

          if (plat.def.kind === 'invisible') {
            mesh.visible = true;
            mat.opacity = plat.visibleAlpha;
            mat.emissiveIntensity = plat.active ? 0.65 : 0.15;
          } else {
            mesh.visible = plat.active;
          }

          if (plat.def.kind === 'blue_safe') {
            if (plat.isHazardNow) {
              mat.color.setHex(0xef4444);
              mat.emissive.setHex(0xb91c1c);
              mat.emissiveIntensity = 0.85;
            } else if (plat.betrayalTriggered) {
              const flash = Math.sin(elapsed * 28) > 0;
              mat.color.setHex(flash ? 0xf87171 : 0x22d3ee);
              mat.emissive.setHex(flash ? 0xdc2626 : 0x0891b2);
              mat.emissiveIntensity = 0.9;
            }
          } else if (plat.def.kind === 'pressure_plate') {
            mat.color.setHex(plat.pressed ? 0x10b981 : 0xfacc15);
            mat.emissive.setHex(plat.pressed ? 0x059669 : 0xca8a04);
          } else if (plat.def.kind === 'moving') {
            mat.emissive.setHex(world.timeFrozen ? 0x38bdf8 : 0x0284c7);
            mat.emissiveIntensity = world.timeFrozen ? 0.75 : 0.28;
          }
        }

        // Sync interactive objects & clones
        syncObjectMeshes();
        // Also hide meshes for objects removed on respawn
        objectGroups.forEach((grp, id) => {
          if (!world.objects.some((o) => o.id === id)) {
            grp.visible = false;
          }
        });

        // Update Exit Portal
        exitRig.root.position.lerp(
          _v1.set(world.exitPos[0], world.exitPos[1], world.exitPos[2]),
          1 - Math.exp(-12 * dt)
        );
        exitRig.crystal.rotation.y = elapsed * 1.6;
        exitRig.ring.rotation.z = elapsed * 1.1;

        // Update Player Rig orientation & walk/squash animation
        playerRig.root.position.set(
          world.player.pos[0],
          world.player.pos[1],
          world.player.pos[2]
        );
        playerRig.root.visible = world.player.deadTimer <= 0;

        // Player color reflects active physics rule!
        if (world.controlsReversed) {
          playerRig.coreMat.color.setHex(0xf59e0b);
          playerRig.coreMat.emissive.setHex(0xd97706);
        } else if (world.gravityDir !== 'down') {
          playerRig.coreMat.color.setHex(0xa855f7);
          playerRig.coreMat.emissive.setHex(0x7e22ce);
        } else {
          playerRig.coreMat.color.setHex(0x22d3ee);
          playerRig.coreMat.emissive.setHex(0x0891b2);
        }

        // Orient player upright to active gravity + facing movement
        const moveBasis = buildMovementBasis(world.gravityDir, lookDirArr);
        _v1.set(moveBasis.up[0], moveBasis.up[1], moveBasis.up[2]);
        // Face velocity direction if moving, else camera look forward
        _v2.set(world.player.vel[0], world.player.vel[1], world.player.vel[2]);
        const vDotUp = _v2.dot(_v1);
        _v2.addScaledVector(_v1, -vDotUp);
        if (_v2.lengthSq() > 0.25) {
          _v2.normalize();
        } else {
          _v2.set(moveBasis.forward[0], moveBasis.forward[1], moveBasis.forward[2]);
        }
        // Construct basis where -Z faces _v2 and +Y faces _v1
        _v3.crossVectors(_v2, _v1).normalize(); // right
        _rotMat.makeBasis(_v3, _v1, _v2.clone().negate());
        _targetPlayerQuat.setFromRotationMatrix(_rotMat);
        _playerQuat.slerp(_targetPlayerQuat, 1 - Math.exp(-14 * dt));
        playerRig.root.quaternion.copy(_playerQuat);

        const sq = world.player.squash;
        const invSq = 1 / Math.sqrt(Math.max(0.5, sq));
        playerRig.body.scale.set(invSq, sq, invSq);
        playerRig.leftFoot.position.z = Math.sin(world.player.walkCycle) * 0.14;
        playerRig.rightFoot.position.z = -Math.sin(world.player.walkCycle) * 0.14;
        playerRig.halo.rotation.z = elapsed * 2.2;

        // Rim light reacts to active rule state
        if (world.controlsReversed) {
          rimLight.color.setHex(0xf59e0b);
        } else if (world.gravityDir !== 'down') {
          rimLight.color.setHex(0xa855f7);
        } else {
          rimLight.color.setHex(0x22d3ee);
        }

        // Smooth Follow Camera with Wall Pull-In + Trauma Shake
        const camDist = 9.2;
        const camHeight = Math.sin(cameraPitch) * camDist;
        const camBack = Math.cos(cameraPitch) * camDist;
        _v1.set(lookDirArr[0], lookDirArr[1], lookDirArr[2]).normalize();
        _camDesired
          .set(world.player.pos[0], world.player.pos[1], world.player.pos[2])
          .addScaledVector(_v1, -camBack)
          .addScaledVector(_targetUp, camHeight);

        // Raycast from player toward desired camera to avoid wall clipping
        _v2.set(world.player.pos[0], world.player.pos[1], world.player.pos[2]);
        _v3.subVectors(_camDesired, _v2);
        const desiredLen = _v3.length();
        if (desiredLen > 0.2 && solidRayTargets.length > 0) {
          _v3.normalize();
          raycaster.set(_v2, _v3);
          raycaster.far = desiredLen;
          const hits = raycaster.intersectObjects(solidRayTargets, false);
          if (hits.length > 0 && hits[0].distance < desiredLen - 0.5) {
            _camDesired.copy(_v2).addScaledVector(_v3, Math.max(2.2, hits[0].distance - 0.45));
          }
        }

        _camPos.lerp(_camDesired, 1 - Math.exp(-8.5 * dt));
        camera.position.copy(_camPos);
        if (world.cameraShake > 0.01) {
          const shakeMag = world.cameraShake * world.cameraShake * 0.35;
          camera.position.x += (Math.random() - 0.5) * shakeMag;
          camera.position.y += (Math.random() - 0.5) * shakeMag;
          camera.position.z += (Math.random() - 0.5) * shakeMag;
        }
        camera.up.copy(_camUp);
        _camLook
          .set(world.player.pos[0], world.player.pos[1], world.player.pos[2])
          .addScaledVector(_targetUp, 0.7);
        camera.lookAt(_camLook);

        // Emit throttled HUD state
        if (forceHudEmit || elapsed - lastHudEmit > 0.12) {
          lastHudEmit = elapsed;
          emitHudNow();
        }

        if (world.completed && !completionNotified) {
          completionNotified = true;
          onCompleteRef.current(world.elapsedTime, world.attempts);
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      clearLevelGroup();
      textures.dispose();
      envTex.dispose();
      solidMat.dispose();
      wallFloorMat.dispose();
      shadowBridgeMat.dispose();
      ambientGeo.dispose();
      ambientMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas-container"
      className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
};
