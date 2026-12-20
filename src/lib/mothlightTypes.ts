export interface RibbonNode {
  x: number
  y: number
  z: number
}

export interface InputState {
  moveX: number
  moveZ: number
  /** World-space aim angle (atan2(dx, dz)) or null to auto-aim. */
  aimAngle: number | null
  attackPressed: boolean
  dashPressed: boolean
}

export interface GameAudioCallbacks {
  onSlash?: (combo: number) => void
  onDash?: () => void
  onHit?: (purified: boolean) => void
  onWisp?: () => void
  onHurt?: () => void
}

export interface HudSnapshot {
  status: 'ready' | 'running' | 'gameover'
  score: number
  bestScore: number
  wave: number
  hp: number
  maxHp: number
  blightsRemaining: number
  purifiedTotal: number
  combo: number
  fps: number
  dashReady: boolean
}

export interface GrassBlade {
  x: number
  z: number
  height: number
  phase: number
  /** 0..1 random tint / variation */
  tone: number
  bendX: number
  bendZ: number
  /** Seconds left of "cut" state (blade is short and regrows). */
  cutTimer: number
  /** 0..1 visibility factor: 0 inside cleared patches (shrines, rocks, trees). */
  clear: number
  /** Obstacle version this blade's `clear` was computed for. */
  clearVersion: number
}

export interface RockObstacle {
  x: number
  z: number
  radius: number
  seed: number
}

export interface LanternShrine {
  id: number
  x: number
  z: number
  lit: boolean
  pulse: number
}

export interface MothWisp {
  id: number
  x: number
  y: number
  z: number
  vx: number
  vz: number
  phase: number
  collected: boolean
}

export interface BlightCluster {
  id: number
  x: number
  z: number
  hp: number
  maxHp: number
  purified: boolean
  purifyTime: number
  hitFlash: number
  spawnCooldown: number
  seed: number
}

export interface ShadowMoth {
  id: number
  x: number
  z: number
  vx: number
  vz: number
  hp: number
  maxHp: number
  phase: number
  hitFlash: number
  windup: number
  lungeCooldown: number
}

export interface AsciiParticle {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  maxLife: number
  char: string
  color: string
  glow: boolean
  /** Glyph height in world units. */
  size: number
  /** Gravity multiplier (petals float, sparks fall). */
  grav: number
}

export interface SlashTrailPoint {
  /** Blade tip */
  tx: number
  ty: number
  tz: number
  /** Point on the blade closer to the hand (gives the ribbon its width) */
  ix: number
  iy: number
  iz: number
  age: number
}

export interface DashGhost {
  x: number
  z: number
  yaw: number
  age: number
}

export interface PlayerAttack {
  comboIndex: 0 | 1 | 2
  t: number
  windup: number
  strike: number
  follow: number
  aimAngle: number
  hitIds: Set<string>
}

export interface PlayerRig {
  x: number
  z: number
  vx: number
  vz: number
  yaw: number
  stridePhase: number
  speedNorm: number
  /** Smoothed forward lean (0..~0.4) */
  lean: number
  dashTimer: number
  dashCooldown: number
  ghostTimer: number
  invulnTimer: number
  hp: number
  maxHp: number
  comboStep: number
  comboWindow: number
  /** Seconds the last attack press stays buffered. */
  attackBuffer: number
  attack: PlayerAttack | null
  hatTail: RibbonNode[]
  scarfTail: RibbonNode[]
  obiTail: RibbonNode[]
  footsteps: Array<{ x: number; z: number; age: number }>
  slashTrail: SlashTrailPoint[]
  ghosts: DashGhost[]
}
