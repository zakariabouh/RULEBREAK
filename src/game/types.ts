export type Vec3 = [number, number, number];

export type GravityDir =
  | 'down'
  | 'up'
  | 'left'
  | 'right'
  | 'forward'
  | 'backward';

export type RuleId =
  | 'NORMAL'
  | 'GRAVITY_SHIFT'
  | 'WALLS_ARE_FLOORS'
  | 'OBJECT_DUPLICATION'
  | 'PHYSICAL_SHADOWS'
  | 'REVERSED_CONTROLS'
  | 'INVISIBLE_PLATFORMS'
  | 'TIME_DISTORTION'
  | 'WORLD_ROTATION'
  | 'RULE_BETRAYAL';

export type PlatformKind =
  | 'solid'
  | 'blue_safe'
  | 'hazard'
  | 'gravity_pad'
  | 'wall_floor'
  | 'shadow_bridge'
  | 'invisible'
  | 'moving'
  | 'pressure_plate'
  | 'rotation_pad';

export interface PlatformDef {
  id: string;
  kind: PlatformKind;
  pos: Vec3;
  size: Vec3;
  /** For gravity_pad: target gravity direction */
  gravityTarget?: GravityDir;
  /** For moving platforms: travel offset and speed */
  moveOffset?: Vec3;
  moveSpeed?: number;
  /** For shadow_bridge: active only during specific light state index */
  lightStateIndex?: number;
  /** For invisible platforms: revealed when looking away or by switch id */
  revealMode?: 'look_away' | 'switch';
  requiresSwitchId?: string;
  /** For pressure_plate: activates target platform/door/bridge id */
  activatesId?: string;
  /** If true, starts inactive until activated by a switch or plate */
  startsInactive?: boolean;
  /** For rotation_pad: axis and 90-degree step (+1 or -1) */
  rotateAxis?: 'x' | 'z';
  rotateStep?: 1 | -1;
  /** Optional custom tint override */
  label?: string;
}

export type InteractiveObjectKind =
  | 'duplicator'
  | 'light_switch'
  | 'time_crystal'
  | 'push_block';

export interface InteractiveObjectDef {
  id: string;
  kind: InteractiveObjectKind;
  pos: Vec3;
  size: Vec3;
  /** Max clones for duplicator */
  maxClones?: number;
  /** If true, this duplicator betrays the player and vanishes instead of cloning */
  vanishesOnTouch?: boolean;
  /** For light_switch: number of light states to cycle */
  lightStatesCount?: number;
}

export type RuleBreakDef =
  | {
      id: string;
      type: 'blue_betrayal';
      /** Platform IDs that turn deadly after player touches them or enters zone */
      targetPlatformIds: string[];
      delaySeconds: number;
      bannerTitle: string;
      bannerText: string;
    }
  | {
      id: string;
      type: 'jump_shifts_gravity';
      cycleDirs: GravityDir[];
      everyNthJump: number;
      bannerTitle: string;
      bannerText: string;
    }
  | {
      id: string;
      type: 'duplicator_vanish';
      bannerTitle: string;
      bannerText: string;
    }
  | {
      id: string;
      type: 'shy_exit';
      fleePositions: Vec3[];
      triggerDistance: number;
      requiresSwitchIds?: string[];
      bannerTitle: string;
      bannerText: string;
    }
  | {
      id: string;
      type: 'silent_reverse';
      triggerPos: Vec3;
      triggerRadius: number;
      bannerTitle: string;
      bannerText: string;
    };

export interface LightStateDef {
  direction: Vec3;
  color: string;
}

export interface LevelDef {
  id: number;
  chapter: number;
  chapterTitle: string;
  name: string;
  subtitle: string;
  introTitle?: string;
  introBody?: string;
  hint: string;
  activeRules: RuleId[];
  initialGravity: GravityDir;
  initialControlsReversed?: boolean;
  spawn: Vec3;
  exit: Vec3;
  exitSize?: Vec3;
  platforms: PlatformDef[];
  objects: InteractiveObjectDef[];
  lightStates?: LightStateDef[];
  ruleBreaks?: RuleBreakDef[];
  /** Bounding radius/depth before falling into the void */
  voidDistance: number;
}

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameEventType =
  | 'jump'
  | 'land'
  | 'gravity_shift'
  | 'duplicate'
  | 'vanish'
  | 'shadow_shift'
  | 'time_toggle'
  | 'world_rotate'
  | 'plate_press'
  | 'rule_break'
  | 'death'
  | 'victory';

export interface GameEvent {
  type: GameEventType;
  bannerTitle?: string;
  bannerText?: string;
}

export interface RuntimePlatform {
  def: PlatformDef;
  pos: Vec3;
  size: Vec3;
  active: boolean;
  isHazardNow: boolean;
  betrayalTimer: number; // >0 means counting down before turning into hazard
  betrayalTriggered: boolean;
  visibleAlpha: number;
  pressed: boolean;
}

export interface RuntimeObject {
  id: string;
  kind: InteractiveObjectKind;
  pos: Vec3;
  vel: Vec3;
  size: Vec3;
  isClone: boolean;
  sourceId?: string;
  clonesSpawned: number;
  maxClones: number;
  vanishesOnTouch: boolean;
  lightStatesCount: number;
  active: boolean;
  touchCooldown: number;
}

export interface PlayerState {
  pos: Vec3;
  vel: Vec3;
  radius: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpHeld: boolean;
  facingYaw: number;
  squash: number; // 1 = normal, >1 = stretched vertically, <1 = squashed
  walkCycle: number;
  jumpCount: number;
  deadTimer: number;
}

export interface PhysicsWorldState {
  level: LevelDef;
  player: PlayerState;
  gravityDir: GravityDir;
  controlsReversed: boolean;
  timeFrozen: boolean;
  lightStateIndex: number;
  worldRotationTurns: { x: number; z: number };
  platforms: RuntimePlatform[];
  objects: RuntimeObject[];
  activatedSwitches: Set<string>;
  exitPos: Vec3;
  shyExitStep: number;
  triggeredRuleBreaks: Set<string>;
  elapsedTime: number;
  simTime: number;
  attempts: number;
  completed: boolean;
  padCooldown: number;
  cameraShake: number;
  lastBannerTitle: string | null;
  lastBannerText: string | null;
  bannerTimer: number;
  events: GameEvent[];
}

export interface PlayerInputState {
  forward: number; // -1..1
  right: number; // -1..1
  jumpPressed: boolean; // edge-triggered
  jumpHeld: boolean;
  cameraYaw: number;
  cameraLookDir: Vec3;
}

export interface LevelProgress {
  completed: boolean;
  bestTime: number | null;
  attempts: number;
}

export interface SaveData {
  highestUnlockedLevel: number;
  levels: Record<number, LevelProgress>;
  soundEnabled: boolean;
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
}
