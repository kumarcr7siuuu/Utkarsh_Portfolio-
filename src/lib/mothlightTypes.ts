export interface Vec2 {
  x: number
  z: number
}

export interface GrassBlade {
  x: number
  z: number
  height: number
  phase: number
  bendX: number
  bendZ: number
  cutTimer: number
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
  z: number
  y: number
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
}

export interface SlashTrailPoint {
  x: number
  y: number
  z: number
  age: number
}

export interface RibbonNode {
  x: number
  y: number
  z: number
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
  dashTimer: number
  dashCooldown: number
  invulnTimer: number
  hp: number
  maxHp: number
  comboStep: 0 | 1 | 2
  comboWindow: number
  attackBuffered: boolean
  attack: PlayerAttack | null
  hatTail: RibbonNode[]
  obiTail: RibbonNode[]
  footsteps: Array<{ x: number; z: number; age: number }>
  slashTrail: SlashTrailPoint[]
}

export interface InputState {
  moveX: number
  moveZ: number
  aimAngle: number | null
  attackPressed: boolean
  dashPressed: boolean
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

export interface GameAudioCallbacks {
  onSlash?: (comboIndex: number) => void
  onDash?: () => void
  onHit?: (purified: boolean) => void
  onWisp?: () => void
  onHurt?: () => void
}
