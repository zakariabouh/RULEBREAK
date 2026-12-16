import * as THREE from 'three';
import { InteractiveObjectKind } from './types';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  halo: THREE.Mesh;
  visorMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.Mesh;
}

/**
 * Composite 6-part stylized geometric automaton player (Monument Valley aesthetic)
 */
export function createPlayerRig(
  contactShadowTex: THREE.Texture
): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mattePorcelain = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.72,
    metalness: 0.08,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.55,
    roughness: 0.28,
    metalness: 0.25,
  });

  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.78,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.1,
  });

  // 1. Primary silhouette: tapered geometric cloak/torso (LatheGeometry)
  const cloakProfile = [
    new THREE.Vector2(0.01, -0.26),
    new THREE.Vector2(0.32, -0.24),
    new THREE.Vector2(0.24, 0.12),
    new THREE.Vector2(0.16, 0.28),
    new THREE.Vector2(0.01, 0.3),
  ];
  const cloakGeo = new THREE.LatheGeometry(cloakProfile, 16);
  const cloak = new THREE.Mesh(cloakGeo, coreMat);
  cloak.castShadow = true;
  cloak.position.y = 0.02;
  body.add(cloak);

  // 2. Shoulder collar ring (metallic contrast)
  const collarGeo = new THREE.TorusGeometry(0.19, 0.045, 8, 20);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.22;
  collar.castShadow = true;
  body.add(collar);

  // 3. Geometric head crest (porcelain cone/pyramid)
  const headGeo = new THREE.ConeGeometry(0.21, 0.42, 6);
  const head = new THREE.Mesh(headGeo, mattePorcelain);
  head.position.y = 0.48;
  head.castShadow = true;
  body.add(head);

  // 4. Glowing directional visor (shows facing direction!)
  const visorGeo = new THREE.BoxGeometry(0.22, 0.06, 0.08);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.42, -0.17);
  body.add(visor);

  // 5. Articulated hover/step feet
  const footGeo = new THREE.BoxGeometry(0.12, 0.12, 0.18);
  const leftFoot = new THREE.Mesh(footGeo, collarMat);
  leftFoot.position.set(-0.14, -0.34, 0);
  leftFoot.castShadow = true;
  body.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, collarMat);
  rightFoot.position.set(0.14, -0.34, 0);
  rightFoot.castShadow = true;
  body.add(rightFoot);

  // 6. Floating crown halo
  const haloGeo = new THREE.TorusGeometry(0.14, 0.02, 8, 24);
  const halo = new THREE.Mesh(haloGeo, visorMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.74;
  body.add(halo);

  // Grounding contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.55, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -0.42;
  root.add(contactShadow);

  return {
    root,
    body,
    leftFoot,
    rightFoot,
    halo,
    visorMat,
    coreMat,
    contactShadow,
  };
}

export interface ExitPortalRig {
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
}

/**
 * Composite 6-part glowing emerald geometric portal
 */
export function createExitPortalRig(): ExitPortalRig {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
    metalness: 0.15,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.3,
    metalness: 0.8,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
  });

  // 1. Stepped octagonal base
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 1.0, 0.22, 8),
    stoneMat
  );
  base.position.y = -0.78;
  base.receiveShadow = true;
  root.add(base);

  // 2 & 3. Twin architectural portal pillars
  const pillarGeo = new THREE.BoxGeometry(0.24, 1.85, 0.28);
  const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
  leftPillar.position.set(-0.68, 0.15, 0);
  leftPillar.castShadow = true;
  root.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
  rightPillar.position.set(0.68, 0.15, 0);
  rightPillar.castShadow = true;
  root.add(rightPillar);

  // 4. Lintel crown
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.24, 0.36),
    darkTrimMat
  );
  lintel.position.set(0, 1.12, 0);
  lintel.castShadow = true;
  root.add(lintel);

  // 5. Rotating orbital ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.045, 10, 28),
    coreMat
  );
  ring.position.set(0, 0.2, 0);
  root.add(ring);

  // 6. Floating inner octahedron prism
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
  crystal.position.set(0, 0.2, 0);
  root.add(crystal);

  return { root, crystal, ring, coreMat };
}

/**
 * Composite 3-4 part interactive objects (duplicator, light_switch, time_crystal, push_block)
 */
export function createInteractiveObjectGroup(
  kind: InteractiveObjectKind,
  size: [number, number, number],
  isClone: boolean
): THREE.Group {
  const group = new THREE.Group();
  const [sx, sy, sz] = size;

  if (kind === 'duplicator') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: isClone ? 0xfde047 : 0xf59e0b,
      roughness: 0.25,
      metalness: 0.72,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: isClone ? 0xca8a04 : 0xf59e0b,
      emissiveIntensity: isClone ? 0.5 : 0.9,
      roughness: 0.2,
      metalness: 0.15,
    });

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 0.68, sy * 0.68, sz * 0.68),
      innerMat
    );
    core.castShadow = true;
    group.add(core);

    const ring1 = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 0.96, sy * 0.2, sz * 0.96),
      frameMat
    );
    ring1.castShadow = true;
    group.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 0.2, sy * 0.96, sz * 0.96),
      frameMat
    );
    ring2.castShadow = true;
    group.add(ring2);
  } else if (kind === 'light_switch') {
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.65,
      metalness: 0.35,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.2,
    });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(sx * 0.42, sx * 0.5, sy * 0.35, 8),
      pedMat
    );
    base.position.y = -sy * 0.3;
    group.add(base);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(sx * 0.32, 0),
      beaconMat
    );
    orb.position.y = sy * 0.2;
    group.add(orb);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(sx * 0.46, 0.04, 8, 24),
      beaconMat
    );
    halo.position.y = sy * 0.2;
    group.add(halo);
  } else if (kind === 'time_crystal') {
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.3,
      roughness: 0.1,
      metalness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.85,
    });
    const shard = new THREE.Mesh(
      new THREE.OctahedronGeometry(sx * 0.44, 0),
      crystalMat
    );
    shard.scale.set(1, 1.45, 1);
    group.add(shard);

    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(sx * 0.58, 0.04, 8, 24),
      trimMat
    );
    orbit.rotation.x = Math.PI / 3;
    group.add(orbit);
  } else {
    // push_block
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.25,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.7,
    });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 0.94, sy * 0.94, sz * 0.94),
      bodyMat
    );
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const bandH = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 1.0, sy * 0.18, sz * 1.0),
      bandMat
    );
    group.add(bandH);

    const bandV = new THREE.Mesh(
      new THREE.BoxGeometry(sx * 0.18, sy * 1.0, sz * 1.0),
      bandMat
    );
    group.add(bandV);
  }

  return group;
}
