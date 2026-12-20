import type {
  AsciiParticle,
  BlightCluster,
  GameAudioCallbacks,
  GrassBlade,
  HudSnapshot,
  InputState,
  LanternShrine,
  MothWisp,
  PlayerAttack,
  PlayerRig,
  RibbonNode,
  RockObstacle,
  ShadowMoth,
} from './mothlightTypes'

/* ──────────────────────────────────────────────────────────────────────────
 * Constants
 * ────────────────────────────────────────────────────────────────────────── */

const ARENA_RADIUS = 20

// Grass lives in a toroidal patch that follows the camera.
const GRASS_COUNT = 8400
const GRASS_SPAN_X = 18
const GRASS_SPAN_Z = 17
const GRASS_CENTER_DZ = -2.6

// Perspective camera (fixed yaw, looking down at the ronin from behind).
const CAM_DISTANCE = 12.5
const CAM_PITCH = 0.74
const CAM_FOCAL = 2.15 // focal length as a multiple of min(width, height)
const CAM_TARGET_Y = 0.7

const SWINGS = [
  { windup: 0.08, strike: 0.14, follow: 0.14, lunge: 4.4, arc: 2.2, range: 2.35, overhead: false },
  { windup: 0.07, strike: 0.14, follow: 0.14, lunge: 4.8, arc: -2.2, range: 2.4, overhead: false },
  { windup: 0.11, strike: 0.17, follow: 0.19, lunge: 6.4, arc: 2.8, range: 2.85, overhead: true },
] as const

const BLADE_LEN = 1.18

/* ──────────────────────────────────────────────────────────────────────────
 * Small math helpers
 * ────────────────────────────────────────────────────────────────────────── */

function seededRand(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1)
  return 1 - u * u * u
}

function easeOutQuad(t: number): number {
  const u = 1 - clamp(t, 0, 1)
  return 1 - u * u
}

function wrapCoord(v: number, center: number, span: number): number {
  const half = span * 0.5
  let d = (v - center) % span
  if (d > half) d -= span
  if (d < -half) d += span
  return center + d
}

function angleDiff(a: number, b: number): number {
  let d = a - b
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}

/* ──────────────────────────────────────────────────────────────────────────
 * Cloth ribbons (hat tail, scarf, obi)
 * ────────────────────────────────────────────────────────────────────────── */

function createRibbon(x: number, y: number, z: number, count: number): RibbonNode[] {
  return Array.from({ length: count }, (_, i) => ({
    x,
    y: y - i * 0.04,
    z: z - i * 0.1,
  }))
}

function updateRibbon(
  nodes: RibbonNode[],
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  windX: number,
  windZ: number,
  dt: number,
  segLen: number,
  time: number,
  flutter: number,
) {
  nodes[0].x = anchorX
  nodes[0].y = anchorY
  nodes[0].z = anchorZ

  for (let i = 1; i < nodes.length; i += 1) {
    const prev = nodes[i - 1]
    const cur = nodes[i]
    cur.x += (windX + Math.sin(time * 7 + i * 0.9) * flutter) * dt * 1.5
    cur.z += (windZ + Math.cos(time * 6 + i * 1.1) * flutter * 0.6) * dt * 1.5
    cur.y -= dt * 1.1

    const dx = cur.x - prev.x
    const dy = cur.y - prev.y
    const dz = cur.z - prev.z
    const dist = Math.hypot(dx, dy, dz) || 0.0001
    if (dist > segLen) {
      const scale = segLen / dist
      cur.x = prev.x + dx * scale
      cur.y = prev.y + dy * scale
      cur.z = prev.z + dz * scale
    }
    if (cur.y < 0.08) cur.y = 0.08
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * World
 * ────────────────────────────────────────────────────────────────────────── */

export interface MothlightWorld {
  status: 'ready' | 'running' | 'gameover'
  time: number
  score: number
  bestScore: number
  wave: number
  purifiedTotal: number
  combo: number
  comboDecay: number
  shake: number
  hitStop: number
  /** Camera "punch" zoom that decays back to 0 (adds impact to hits and slashes). */
  zoomPunch: number
  camX: number
  camZ: number
  nextEntityId: number
  /** Bumped when trees spawn / get purified so grass clearings can be recomputed. */
  obstacleVersion: number
  player: PlayerRig
  grass: GrassBlade[]
  rocks: RockObstacle[]
  shrines: LanternShrine[]
  wisps: MothWisp[]
  blights: BlightCluster[]
  moths: ShadowMoth[]
  particles: AsciiParticle[]
}

function spawnWaveEntities(world: MothlightWorld, wave: number) {
  const rand = seededRand(90210 + wave * 7919)
  const P = world.player

  world.wisps = world.wisps.filter((w) => !w.collected)
  world.blights = world.blights.filter((b) => !b.purified || world.time - b.purifyTime < 9)

  const blightCount = Math.min(5, 2 + Math.floor((wave + 1) / 2))

  for (let i = 0; i < blightCount; i += 1) {
    // First tree of the first wave is always placed up-right so it grows into view early.
    const angle =
      wave === 1 && i === 0
        ? -1.05
        : (i / blightCount) * Math.PI * 2 + rand() * 0.9 + wave * 0.7
    const dist = wave === 1 && i === 0 ? 7.4 : 6.5 + rand() * 7
    let bx = P.x + Math.cos(angle) * dist
    let bz = P.z + Math.sin(angle) * dist
    const r = Math.hypot(bx, bz)
    const maxR = ARENA_RADIUS - 3
    if (r > maxR) {
      bx *= maxR / r
      bz *= maxR / r
    }
    const hp = 3 + Math.floor(wave / 3)
    world.blights.push({
      id: world.nextEntityId++,
      x: bx,
      z: bz,
      hp,
      maxHp: hp,
      purified: false,
      purifyTime: 0,
      hitFlash: 0,
      spawnCooldown: 2.2 + rand() * 2.0,
      seed: Math.floor(rand() * 10000),
    })
  }

  for (let i = 0; i < 4; i += 1) {
    const angle = rand() * Math.PI * 2
    const dist = 3.5 + rand() * 8
    world.wisps.push({
      id: world.nextEntityId++,
      x: clamp(P.x + Math.cos(angle) * dist, -ARENA_RADIUS + 2, ARENA_RADIUS - 2),
      z: clamp(P.z + Math.sin(angle) * dist, -ARENA_RADIUS + 2, ARENA_RADIUS - 2),
      y: 1.2 + rand() * 0.5,
      vx: (rand() - 0.5) * 0.6,
      vz: (rand() - 0.5) * 0.6,
      phase: rand() * Math.PI * 2,
      collected: false,
    })
  }

  world.shrines.forEach((s, idx) => {
    s.lit = idx === 0 || wave > 1
  })
  world.obstacleVersion += 1
}

export function createMothlightWorld(bestScore = 0): MothlightWorld {
  const rand = seededRand(4242)

  const grass: GrassBlade[] = []
  for (let i = 0; i < GRASS_COUNT; i += 1) {
    grass.push({
      x: (rand() - 0.5) * GRASS_SPAN_X,
      z: (rand() - 0.5) * GRASS_SPAN_Z + GRASS_CENTER_DZ,
      height: 0.46 + rand() * 0.62,
      phase: rand() * Math.PI * 2,
      tone: rand(),
      bendX: 0,
      bendZ: 0,
      cutTimer: 0,
      clear: 1,
      clearVersion: -1,
    })
  }

  const rocks: RockObstacle[] = [{ x: -3.5, z: 1.8, radius: 0.85, seed: 777 }]
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.9
    const d = 5.2 + rand() * 11
    rocks.push({
      x: Math.cos(a) * d,
      z: Math.sin(a) * d,
      radius: 0.65 + rand() * 0.4,
      seed: Math.floor(rand() * 10000),
    })
  }

  const shrines: LanternShrine[] = [
    { id: 1, x: 3.6, z: -2.8, lit: true, pulse: 0 },
    { id: 2, x: -8.2, z: 5.8, lit: true, pulse: 1.5 },
    { id: 3, x: 8.6, z: 7.4, lit: false, pulse: 3.1 },
  ]

  const player: PlayerRig = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: Math.PI,
    stridePhase: 0,
    speedNorm: 0,
    lean: 0,
    dashTimer: 0,
    dashCooldown: 0,
    ghostTimer: 0,
    invulnTimer: 0,
    hp: 5,
    maxHp: 5,
    comboStep: 0,
    comboWindow: 0,
    attackBuffer: 0,
    attack: null,
    hatTail: createRibbon(0, 1.62, 0, 8),
    scarfTail: createRibbon(0, 1.3, 0, 6),
    obiTail: createRibbon(0, 0.9, 0, 5),
    footsteps: [],
    slashTrail: [],
    ghosts: [],
  }

  const world: MothlightWorld = {
    status: 'ready',
    time: 0,
    score: 0,
    bestScore,
    wave: 1,
    purifiedTotal: 0,
    combo: 0,
    comboDecay: 0,
    shake: 0,
    hitStop: 0,
    zoomPunch: 0,
    camX: 0,
    camZ: 0,
    nextEntityId: 100,
    obstacleVersion: 0,
    player,
    grass,
    rocks,
    shrines,
    wisps: [
      {
        id: 99,
        x: -2.6,
        y: 1.7,
        z: -3.9,
        vx: 0,
        vz: 0,
        phase: 0.4,
        collected: false,
      },
    ],
    blights: [],
    moths: [],
    particles: [],
  }

  spawnWaveEntities(world, 1)
  return world
}

/* ──────────────────────────────────────────────────────────────────────────
 * Particles
 * ────────────────────────────────────────────────────────────────────────── */

const SPARK_PALETTE = ['#ff7ad9', '#b57bff', '#ffd36b', '#ffffff', '#ff9ec7']
const PURIFY_PALETTE = ['#a6ecff', '#ffffff', '#7fdcff', '#d8f8ff']
const BLIGHT_PALETTE = ['#ff3b2a', '#ff6a4d', '#ff8a70', '#d8221a']
const GRASS_PALETTE = ['#7fe0d8', '#bff5ee', '#4fb7b0']
const HURT_PALETTE = ['#ff4d00', '#ffb27a', '#ffffff']

function emitBurst(
  world: MothlightWorld,
  x: number,
  y: number,
  z: number,
  count: number,
  palette: string[],
  chars: string,
  speed = 4.5,
  opts: { size?: number; grav?: number; up?: number; life?: number } = {},
) {
  const size = (opts.size ?? 0.2) * 0.7
  const grav = opts.grav ?? 1
  const up = opts.up ?? 1
  const lifeBase = opts.life ?? 0.35
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2
    const spd = (0.35 + Math.random() * 0.85) * speed
    world.particles.push({
      x,
      y,
      z,
      vx: Math.cos(a) * spd,
      vy: (1.5 + Math.random() * 3.8) * up,
      vz: Math.sin(a) * spd,
      life: 0,
      maxLife: lifeBase + Math.random() * 0.5,
      char: chars[Math.floor(Math.random() * chars.length)],
      color: palette[Math.floor(Math.random() * palette.length)],
      glow: true,
      size: size * (0.7 + Math.random() * 0.7),
      grav: grav * 3.8,
    })
  }
  if (world.particles.length > 900) world.particles.splice(0, world.particles.length - 900)
}

/* ──────────────────────────────────────────────────────────────────────────
 * Sword pose (shared by simulation: slash ribbon, and renderer: the katana)
 * ────────────────────────────────────────────────────────────────────────── */

export interface SwordPose {
  hx: number
  hy: number
  hz: number
  dx: number
  dy: number
  dz: number
}

/** 0 → start of strike, 1 → end of strike; slightly negative while winding up, >1 on follow-through. */
function swingProgress(A: PlayerAttack, t: number): number {
  if (t < A.windup) return -0.2 * easeOutQuad(t / A.windup)
  const t2 = t - A.windup
  if (t2 < A.strike) return -0.2 + 1.2 * easeOutCubic(t2 / A.strike)
  const t3 = t2 - A.strike
  return 1 + 0.08 * easeOutQuad(t3 / A.follow)
}

function swordPoseAt(
  P: PlayerRig,
  A: PlayerAttack | null,
  t: number,
  bodyYaw: number,
  bob: number,
  lean: number,
  out: SwordPose,
) {
  if (A) {
    const sw = SWINGS[A.comboIndex]
    const u = swingProgress(A, t)
    if (sw.overhead) {
      const uc = clamp(u, 0, 1)
      const phi = lerp(2.15, -0.5, clamp(u, -0.2, 1.1))
      const ax = Math.sin(A.aimAngle)
      const az = Math.cos(A.aimAngle)
      const hf = lerp(0.08, 0.5, uc)
      out.hx = P.x + ax * hf
      out.hz = P.z + az * hf
      out.hy = lerp(1.5, 1.05, uc)
      out.dx = ax * Math.cos(phi)
      out.dy = Math.sin(phi)
      out.dz = az * Math.cos(phi)
    } else {
      const a = A.aimAngle + (u - 0.5) * sw.arc
      const tilt = 0.14 + Math.sin(clamp(u, 0, 1) * Math.PI) * 0.1
      const ct = Math.cos(tilt)
      out.hx = P.x + Math.sin(a) * 0.46
      out.hz = P.z + Math.cos(a) * 0.46
      out.hy = 1.14
      out.dx = Math.sin(a) * ct
      out.dy = Math.sin(tilt)
      out.dz = Math.cos(a) * ct
    }
    return
  }

  const s = Math.sin(bodyYaw)
  const c = Math.cos(bodyYaw)
  const dashing = P.dashTimer > 0
  // Local frame: x = right, y = up, z = forward
  const lhx = dashing ? 0.3 : 0.34
  const lhy = (dashing ? 1.0 : 1.14) + bob
  const lhz = (dashing ? 0 : 0.16) + lean * 0.3
  let ldx = dashing ? 0.35 : 0.55
  let ldy = dashing ? 0.3 : 0.82
  let ldz = dashing ? -0.89 : 0.16
  const il = 1 / Math.hypot(ldx, ldy, ldz)
  ldx *= il
  ldy *= il
  ldz *= il
  out.hx = P.x + lhx * c + lhz * s
  out.hz = P.z - lhx * s + lhz * c
  out.hy = lhy
  out.dx = ldx * c + ldz * s
  out.dz = -ldx * s + ldz * c
  out.dy = ldy
}

const _pose: SwordPose = { hx: 0, hy: 0, hz: 0, dx: 0, dy: 0, dz: 1 }

/* ──────────────────────────────────────────────────────────────────────────
 * Simulation
 * ────────────────────────────────────────────────────────────────────────── */

export function stepMothlightWorld(
  world: MothlightWorld,
  input: InputState,
  rawDt: number,
  audio?: GameAudioCallbacks,
) {
  const dt = Math.min(0.05, rawDt)
  world.time += dt
  world.shake = Math.max(0, world.shake - dt * 2.4)
  world.zoomPunch = Math.max(0, world.zoomPunch - dt * 0.6)

  if (world.status !== 'running') {
    updateAmbientEntities(world, dt)
    updatePlayerRibbons(world, dt)
    world.camX = lerp(world.camX, world.player.x, clamp(4 * dt, 0, 1))
    world.camZ = lerp(world.camZ, world.player.z, clamp(4 * dt, 0, 1))
    return
  }

  if (world.hitStop > 0) {
    world.hitStop = Math.max(0, world.hitStop - dt)
    return
  }

  const P = world.player

  if (world.comboDecay > 0) {
    world.comboDecay -= dt
    if (world.comboDecay <= 0) world.combo = 0
  }

  P.dashCooldown = Math.max(0, P.dashCooldown - dt)
  P.invulnTimer = Math.max(0, P.invulnTimer - dt)
  P.comboWindow = Math.max(0, P.comboWindow - dt)
  P.attackBuffer = Math.max(0, P.attackBuffer - dt)
  if (input.attackPressed) P.attackBuffer = 0.28

  const mag = Math.hypot(input.moveX, input.moveZ)
  const clampedMag = Math.min(1, mag)
  const dirX = mag > 0.04 ? input.moveX / mag : 0
  const dirZ = mag > 0.04 ? input.moveZ / mag : 0

  // ── Dash ───────────────────────────────────────────────────────────────
  if (input.dashPressed && P.dashCooldown <= 0 && P.dashTimer <= 0) {
    const dashAngle = mag > 0.15 ? Math.atan2(dirX, dirZ) : P.yaw
    P.yaw = dashAngle
    P.dashTimer = 0.18
    P.dashCooldown = 0.65
    P.invulnTimer = Math.max(P.invulnTimer, 0.24)
    P.vx = Math.sin(dashAngle) * 12.5
    P.vz = Math.cos(dashAngle) * 12.5
    P.attack = null // dashing cancels a swing
    P.ghostTimer = 0
    emitBurst(world, P.x, 0.4, P.z, 10, PURIFY_PALETTE, ':*+=.', 3.2, { size: 0.16 })
    audio?.onDash?.()
  }

  // ── 3-hit katana combo (buffered input, chained during follow-through) ─
  if (P.attackBuffer > 0 && (!P.attack || P.attack.t > P.attack.windup + P.attack.strike)) {
    const nextStep: 0 | 1 | 2 = P.attack
      ? (((P.attack.comboIndex + 1) % 3) as 0 | 1 | 2)
      : P.comboWindow > 0
        ? (((P.comboStep + 1) % 3) as 0 | 1 | 2)
        : 0

    const swing = SWINGS[nextStep]

    let aimAngle: number
    if (input.aimAngle !== null) {
      aimAngle = input.aimAngle
    } else if (mag > 0.12) {
      aimAngle = Math.atan2(dirX, dirZ)
    } else {
      // Gentle aim assist: snap toward the closest threat in front of us.
      aimAngle = P.yaw
      let best = 3.6
      for (const b of world.blights) {
        if (b.purified) continue
        const d = Math.hypot(b.x - P.x, b.z - P.z)
        if (d < best) {
          best = d
          aimAngle = Math.atan2(b.x - P.x, b.z - P.z)
        }
      }
      for (const m of world.moths) {
        const d = Math.hypot(m.x - P.x, m.z - P.z)
        if (d < best) {
          best = d
          aimAngle = Math.atan2(m.x - P.x, m.z - P.z)
        }
      }
    }

    P.yaw = aimAngle
    P.comboStep = nextStep
    P.comboWindow = 0.6
    P.attackBuffer = 0
    P.attack = {
      comboIndex: nextStep,
      t: 0,
      windup: swing.windup,
      strike: swing.strike,
      follow: swing.follow,
      aimAngle,
      hitIds: new Set(),
    }
    world.zoomPunch = Math.max(world.zoomPunch, 0.025)
    audio?.onSlash?.(nextStep)
  }

  // ── Active attack ──────────────────────────────────────────────────────
  if (P.attack) {
    const A = P.attack
    const prevT = A.t
    A.t += dt
    const swing = SWINGS[A.comboIndex]
    const total = A.windup + A.strike + A.follow

    if (prevT < A.windup + A.strike && A.t >= A.windup) {
      P.vx = Math.sin(A.aimAngle) * swing.lunge
      P.vz = Math.cos(A.aimAngle) * swing.lunge
      resolveSwordStrike(world, A, swing.range, audio)
    }

    // Ribbon samples (3 sub-steps per frame so the golden arc stays smooth)
    const lo = A.windup * 0.55
    const hi = A.windup + A.strike + A.follow * 0.4
    for (let k = 1; k <= 3; k += 1) {
      const tt = lerp(prevT, A.t, k / 3)
      if (tt < lo || tt > hi) continue
      swordPoseAt(P, A, tt, P.yaw, 0, P.lean, _pose)
      P.slashTrail.push({
        tx: _pose.hx + _pose.dx * BLADE_LEN,
        ty: Math.max(0.1, _pose.hy + _pose.dy * BLADE_LEN),
        tz: _pose.hz + _pose.dz * BLADE_LEN,
        ix: _pose.hx + _pose.dx * BLADE_LEN * 0.86,
        iy: Math.max(0.1, _pose.hy + _pose.dy * BLADE_LEN * 0.86),
        iz: _pose.hz + _pose.dz * BLADE_LEN * 0.86,
        age: 0,
      })
    }

    if (A.t >= total) P.attack = null
  }

  for (const tr of P.slashTrail) tr.age += dt
  P.slashTrail = P.slashTrail.filter((tr) => tr.age < 0.4)

  // Dash afterimages
  if (P.dashTimer > 0) {
    P.ghostTimer -= dt
    if (P.ghostTimer <= 0) {
      P.ghostTimer = 0.03
      P.ghosts.push({ x: P.x, z: P.z, yaw: P.yaw, age: 0 })
    }
  }
  for (const g of P.ghosts) g.age += dt
  P.ghosts = P.ghosts.filter((g) => g.age < 0.36)

  // ── Velocity integration ───────────────────────────────────────────────
  if (P.dashTimer > 0) {
    P.dashTimer = Math.max(0, P.dashTimer - dt)
  } else if (!P.attack) {
    const maxSpeed = 5.4
    const targetVx = dirX * clampedMag * maxSpeed
    const targetVz = dirZ * clampedMag * maxSpeed
    const accel = clampedMag > 0.05 ? 16 : 14
    P.vx = lerp(P.vx, targetVx, clamp(accel * dt, 0, 1))
    P.vz = lerp(P.vz, targetVz, clamp(accel * dt, 0, 1))

    if (clampedMag > 0.08) {
      const targetYaw = Math.atan2(dirX, dirZ)
      P.yaw += angleDiff(targetYaw, P.yaw) * clamp(14 * dt, 0, 1)
    }
  } else {
    P.vx *= Math.pow(0.03, dt)
    P.vz *= Math.pow(0.03, dt)
  }

  P.x += P.vx * dt
  P.z += P.vz * dt

  const distFromCenter = Math.hypot(P.x, P.z)
  if (distFromCenter > ARENA_RADIUS) {
    const s = ARENA_RADIUS / distFromCenter
    P.x *= s
    P.z *= s
  }

  // Rocks, lantern posts and tree trunks are solid
  for (const rock of world.rocks) pushOut(P, rock.x, rock.z, rock.radius + 0.38)
  for (const sh of world.shrines) pushOut(P, sh.x, sh.z, 0.42)
  for (const b of world.blights) if (!b.purified) pushOut(P, b.x, b.z, 0.55)

  const speed = Math.hypot(P.vx, P.vz)
  P.speedNorm = clamp(speed / 5.4, 0, 1.5)
  if (speed > 0.25) {
    const prevCycle = Math.floor(P.stridePhase / Math.PI)
    P.stridePhase += speed * dt * 2.3
    if (Math.floor(P.stridePhase / Math.PI) !== prevCycle) {
      P.footsteps.push({ x: P.x, z: P.z, age: 0 })
    }
  }
  const leanTarget = P.dashTimer > 0 ? 0.36 : Math.min(1, P.speedNorm) * 0.14 + (P.attack ? 0.1 : 0)
  P.lean = lerp(P.lean, leanTarget, clamp(12 * dt, 0, 1))
  for (const f of P.footsteps) f.age += dt
  P.footsteps = P.footsteps.filter((f) => f.age < 2.2)

  // Camera spring with a little lookahead
  const tx = P.x + P.vx * 0.1
  const tz = P.z + P.vz * 0.1
  world.camX = lerp(world.camX, tx, clamp(6.5 * dt, 0, 1))
  world.camZ = lerp(world.camZ, tz, clamp(6.5 * dt, 0, 1))

  updateGrass(world, dt)
  updateAmbientEntities(world, dt, audio)
  updatePlayerRibbons(world, dt)

  // ── Wave progression ───────────────────────────────────────────────────
  if (world.status === 'running' && world.blights.every((b) => b.purified)) {
    world.wave += 1
    world.score += 200
    world.bestScore = Math.max(world.bestScore, world.score)
    P.hp = Math.min(P.maxHp, P.hp + 1)
    spawnWaveEntities(world, world.wave)
    emitBurst(world, P.x, 1.3, P.z, 22, PURIFY_PALETTE, '*+o.', 5.4, { size: 0.22 })
  }
}

function pushOut(P: PlayerRig, ox: number, oz: number, minD: number) {
  const dx = P.x - ox
  const dz = P.z - oz
  const d = Math.hypot(dx, dz) || 0.001
  if (d < minD) {
    P.x = ox + (dx / d) * minD
    P.z = oz + (dz / d) * minD
  }
}

function updateGrass(world: MothlightWorld, dt: number) {
  const P = world.player
  const cx = world.camX
  const cz = world.camZ + GRASS_CENTER_DZ
  const ver = world.obstacleVersion
  const recover = Math.pow(0.08, dt)

  for (const g of world.grass) {
    const nx = wrapCoord(g.x, cx, GRASS_SPAN_X)
    const nz = wrapCoord(g.z, cz, GRASS_SPAN_Z)
    const moved = nx !== g.x || nz !== g.z
    g.x = nx
    g.z = nz
    if (g.cutTimer > 0) g.cutTimer = Math.max(0, g.cutTimer - dt)

    if (moved || g.clearVersion !== ver) {
      g.clearVersion = ver
      let vis = 1
      for (const r of world.rocks) {
        const dx = g.x - r.x
        const dz = g.z - r.z
        const lim = r.radius + 0.7
        if (dx > lim || dx < -lim || dz > lim || dz < -lim) continue
        vis = Math.min(vis, clamp((Math.hypot(dx, dz) - r.radius * 0.75) / 0.65, 0, 1))
      }
      for (const s of world.shrines) {
        const dx = g.x - s.x
        const dz = g.z - s.z
        if (dx > 2.5 || dx < -2.5 || dz > 2.5 || dz < -2.5) continue
        vis = Math.min(vis, clamp((Math.hypot(dx, dz) - 1.55) / 0.7, 0, 1))
      }
      for (const b of world.blights) {
        if (b.purified) continue
        const dx = g.x - b.x
        const dz = g.z - b.z
        if (dx > 1.9 || dx < -1.9 || dz > 1.9 || dz < -1.9) continue
        vis = Math.min(vis, clamp((Math.hypot(dx, dz) - 0.9) / 0.9, 0, 1))
      }
      g.clear = vis
    }

    const dx = g.x - P.x
    const dz = g.z - P.z
    const d2 = dx * dx + dz * dz
    if (d2 < 1.3 && d2 > 0.0001) {
      const d = Math.sqrt(d2)
      const push = (1 - d / 1.14) * (P.dashTimer > 0 ? 1.15 : 0.7)
      g.bendX = lerp(g.bendX, (dx / d) * push, 0.35)
      g.bendZ = lerp(g.bendZ, (dz / d) * push, 0.35)
    } else if (g.bendX !== 0 || g.bendZ !== 0) {
      g.bendX *= recover
      g.bendZ *= recover
      if (Math.abs(g.bendX) < 0.002 && Math.abs(g.bendZ) < 0.002) {
        g.bendX = 0
        g.bendZ = 0
      }
    }
  }
}

function resolveSwordStrike(
  world: MothlightWorld,
  A: PlayerAttack,
  range: number,
  audio?: GameAudioCallbacks,
) {
  const P = world.player
  const fwdX = Math.sin(A.aimAngle)
  const fwdZ = Math.cos(A.aimAngle)
  const swing = SWINGS[A.comboIndex]
  const halfCone = swing.overhead ? 0.95 : Math.abs(swing.arc) * 0.5 + 0.5

  // Cut tall grass in front of us
  let cutCount = 0
  for (const g of world.grass) {
    const dx = g.x - P.x
    const dz = g.z - P.z
    const d = Math.hypot(dx, dz)
    if (d < range * 0.95) {
      const dot = (dx * fwdX + dz * fwdZ) / (d || 1)
      if (dot > -0.1) {
        if (g.cutTimer <= 0 && g.clear > 0.5 && cutCount < 26 && Math.random() < 0.05) {
          cutCount += 1
          world.particles.push({
            x: g.x,
            y: 0.3 + Math.random() * 0.4,
            z: g.z,
            vx: fwdX * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.5,
            vy: 1.2 + Math.random() * 2.2,
            vz: fwdZ * (1.5 + Math.random() * 2) + (Math.random() - 0.5) * 1.5,
            life: 0,
            maxLife: 0.5 + Math.random() * 0.45,
            char: '/\\|-'[Math.floor(Math.random() * 4)],
            color: GRASS_PALETTE[Math.floor(Math.random() * GRASS_PALETTE.length)],
            glow: false,
            size: 0.2,
            grav: 3.2,
          })
        }
        g.cutTimer = 4.5
        g.bendX = fwdX * 0.9
        g.bendZ = fwdZ * 0.9
      }
    }
  }

  // Blight trees
  for (const b of world.blights) {
    if (b.purified) continue
    const key = `b-${b.id}`
    if (A.hitIds.has(key)) continue
    const dx = b.x - P.x
    const dz = b.z - P.z
    const d = Math.hypot(dx, dz)
    if (d > range + 0.95) continue
    if (d > 1.2 && Math.abs(angleDiff(Math.atan2(dx, dz), A.aimAngle)) > halfCone + 0.35) continue

    A.hitIds.add(key)
    b.hp -= 1
    b.hitFlash = 0.16
    world.hitStop = 0.032
    world.shake = Math.max(world.shake, 0.25)
    world.zoomPunch = Math.max(world.zoomPunch, 0.05)
    world.combo += 1
    world.comboDecay = 3.2

    if (b.hp <= 0) {
      b.purified = true
      b.purifyTime = world.time
      world.obstacleVersion += 1
      world.purifiedTotal += 1
      world.score += 150 + world.combo * 15
      world.bestScore = Math.max(world.bestScore, world.score)
      emitBurst(world, b.x, 2.6, b.z, 40, PURIFY_PALETTE, '*%+o', 6.2, { size: 0.26, life: 0.7 })
      emitBurst(world, b.x, 2.4, b.z, 24, SPARK_PALETTE, '*+:.o', 4.5, { size: 0.22, life: 0.8 })
      audio?.onHit?.(true)
    } else {
      world.score += 35
      world.bestScore = Math.max(world.bestScore, world.score)
      emitBurst(world, b.x, 1.6, b.z, 22, SPARK_PALETTE, '*+o.:', 5.0, { size: 0.22, life: 0.5 })
      emitBurst(world, b.x, 2.6, b.z, 10, BLIGHT_PALETTE, 'o*', 2.4, { size: 0.24, grav: 0.35, up: 0.4, life: 1.0 })
      audio?.onHit?.(false)
    }
  }

  // Shadow moths
  for (const m of world.moths) {
    const key = `m-${m.id}`
    if (A.hitIds.has(key) || m.hp <= 0) continue
    const dx = m.x - P.x
    const dz = m.z - P.z
    const d = Math.hypot(dx, dz)
    if (d > range + 0.6) continue
    if (d > 0.9 && Math.abs(angleDiff(Math.atan2(dx, dz), A.aimAngle)) > halfCone + 0.3) continue

    A.hitIds.add(key)
    m.hp -= 1
    m.hitFlash = 0.14
    const inv = 1 / (d || 1)
    m.vx = dx * inv * 6.5
    m.vz = dz * inv * 6.5
    world.hitStop = 0.025
    world.shake = Math.max(world.shake, 0.18)
    world.zoomPunch = Math.max(world.zoomPunch, 0.035)
    world.combo += 1
    world.comboDecay = 3.0
    world.score += 60 + world.combo * 10
    world.bestScore = Math.max(world.bestScore, world.score)
    emitBurst(world, m.x, 0.85, m.z, 18, SPARK_PALETTE, '*+o.', 4.8, { size: 0.2 })
    audio?.onHit?.(m.hp <= 0)
  }
}

function updateAmbientEntities(
  world: MothlightWorld,
  dt: number,
  audio?: GameAudioCallbacks,
) {
  const P = world.player

  for (const w of world.wisps) {
    if (w.collected) continue
    w.phase += dt * 2.2
    w.x += Math.sin(w.phase * 0.8) * dt * 0.45
    w.z += Math.cos(w.phase * 0.7) * dt * 0.45
    w.y = 1.35 + Math.sin(w.phase * 1.4) * 0.2

    if (world.status === 'running') {
      const dx = P.x - w.x
      const dz = P.z - w.z
      const d = Math.hypot(dx, dz)
      if (d < 2.8) {
        w.x += (dx / (d || 1)) * dt * 4.5
        w.z += (dz / (d || 1)) * dt * 4.5
      }
      if (d < 0.85) {
        w.collected = true
        world.score += 75
        world.bestScore = Math.max(world.bestScore, world.score)
        P.dashCooldown = 0
        emitBurst(world, w.x, w.y, w.z, 18, PURIFY_PALETTE, '*+o:.', 3.8, { size: 0.2 })
        audio?.onWisp?.()
      }
    }
  }

  for (const b of world.blights) {
    b.hitFlash = Math.max(0, b.hitFlash - dt)
    if (b.purified) {
      // gentle cyan petals drifting from a purified canopy
      if (Math.random() < dt * 6 && world.time - b.purifyTime < 8) {
        world.particles.push({
          x: b.x + (Math.random() - 0.5) * 2.6,
          y: 2.6 + Math.random() * 1.6,
          z: b.z + (Math.random() - 0.5) * 2.6,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -0.2,
          vz: (Math.random() - 0.5) * 0.5,
          life: 0,
          maxLife: 1.6 + Math.random() * 1.2,
          char: Math.random() > 0.5 ? '*' : '.',
          color: '#a6ecff',
          glow: true,
          size: 0.2,
          grav: 0.25,
        })
      }
      continue
    }

    // drifting red petals from the canopy
    if (Math.random() < dt * 9) {
      world.particles.push({
        x: b.x + (Math.random() - 0.5) * 3.2,
        y: 2.0 + Math.random() * 2.2,
        z: b.z + (Math.random() - 0.5) * 3.2,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -0.1,
        vz: (Math.random() - 0.5) * 0.4,
        life: 0,
        maxLife: 1.4 + Math.random() * 1.1,
        char: Math.random() > 0.5 ? 'o' : '*',
        color: Math.random() > 0.5 ? '#ff3b28' : '#ff6a4d',
        glow: true,
        size: 0.16,
        grav: 0.22,
      })
    }

    if (world.status === 'running') {
      b.spawnCooldown -= dt
      const activeMoths = world.moths.length
      if (b.spawnCooldown <= 0 && activeMoths < 4 + world.wave) {
        b.spawnCooldown = Math.max(2.6, 5.2 - world.wave * 0.35)
        const angle = Math.random() * Math.PI * 2
        world.moths.push({
          id: world.nextEntityId++,
          x: b.x + Math.cos(angle) * 1.3,
          z: b.z + Math.sin(angle) * 1.3,
          vx: 0,
          vz: 0,
          hp: 1,
          maxHp: 1,
          phase: Math.random() * Math.PI * 2,
          hitFlash: 0,
          windup: 0,
          lungeCooldown: 1.0 + Math.random() * 1.2,
        })
      }
    }
  }

  for (const m of world.moths) {
    m.phase += dt * 7.5
    m.hitFlash = Math.max(0, m.hitFlash - dt)
    if (m.hp <= 0 || world.status !== 'running') continue

    const dx = P.x - m.x
    const dz = P.z - m.z
    const d = Math.hypot(dx, dz) || 0.001

    if (m.windup > 0) {
      m.windup -= dt
      m.vx *= 0.85
      m.vz *= 0.85
      if (m.windup <= 0) {
        m.vx = (dx / d) * 7.6
        m.vz = (dz / d) * 7.6
        m.lungeCooldown = 1.9
      }
    } else {
      m.lungeCooldown = Math.max(0, m.lungeCooldown - dt)
      if (d < 3.4 && m.lungeCooldown <= 0) {
        m.windup = 0.38
      } else {
        const orbit = m.phase * 0.25
        const targetVx = (dx / d) * 2.15 + Math.cos(orbit) * 0.85
        const targetVz = (dz / d) * 2.15 + Math.sin(orbit) * 0.85
        m.vx = lerp(m.vx, targetVx, clamp(4 * dt, 0, 1))
        m.vz = lerp(m.vz, targetVz, clamp(4 * dt, 0, 1))
      }
    }

    m.x += m.vx * dt
    m.z += m.vz * dt

    if (d < 0.72 && P.invulnTimer <= 0) {
      P.hp -= 1
      P.invulnTimer = 1.1
      world.combo = 0
      world.shake = 0.42
      const inv = 1 / d
      P.vx = dx * inv * 6.5
      P.vz = dz * inv * 6.5
      P.attack = null
      emitBurst(world, P.x, 0.9, P.z, 20, HURT_PALETTE, '*+o!', 5.0, { size: 0.22 })
      audio?.onHurt?.()

      if (P.hp <= 0) {
        world.status = 'gameover'
        world.bestScore = Math.max(world.bestScore, world.score)
      }
    }
  }
  world.moths = world.moths.filter((m) => m.hp > 0)

  for (const pt of world.particles) {
    pt.life += dt
    pt.x += pt.vx * dt
    pt.y += pt.vy * dt
    pt.z += pt.vz * dt
    pt.vy -= dt * pt.grav
    if (pt.grav < 1) {
      pt.vx *= Math.pow(0.5, dt)
      pt.vz *= Math.pow(0.5, dt)
    }
    if (pt.y < 0.05) {
      pt.y = 0.05
      pt.vy *= -0.3
    }
  }
  world.particles = world.particles.filter((pt) => pt.life < pt.maxLife)
}

function updatePlayerRibbons(world: MothlightWorld, dt: number) {
  const P = world.player
  const backX = -Math.sin(P.yaw)
  const backZ = -Math.cos(P.yaw)
  const gust = 1.2 + P.speedNorm * 3.2 + (P.dashTimer > 0 ? 4 : 0)
  const windX = Math.sin(world.time * 1.8) * 1.1 + backX * gust
  const windZ = Math.cos(world.time * 1.3) * 0.7 + backZ * gust
  const lean = P.lean

  updateRibbon(P.hatTail, P.x + backX * 0.36, 1.58, P.z + backZ * 0.36 + lean * 0.1, windX, windZ, dt, 0.15, world.time, 0.3)
  updateRibbon(P.scarfTail, P.x + backX * 0.2, 1.3, P.z + backZ * 0.2, windX * 0.9, windZ * 0.9, dt, 0.14, world.time + 1, 0.25)
  updateRibbon(P.obiTail, P.x + backX * 0.22, 0.9, P.z + backZ * 0.22, windX * 0.8, windZ * 0.8, dt, 0.12, world.time + 2, 0.2)
}

export function getHudSnapshot(world: MothlightWorld, fps: number): HudSnapshot {
  return {
    status: world.status,
    score: world.score,
    bestScore: world.bestScore,
    wave: world.wave,
    hp: world.player.hp,
    maxHp: world.player.maxHp,
    blightsRemaining: world.blights.filter((b) => !b.purified).length,
    purifiedTotal: world.purifiedTotal,
    combo: world.combo,
    fps,
    dashReady: world.player.dashCooldown <= 0,
  }
}

/* ══════════════════════════════════════════════════════════════════════════
 * RENDERING
 * ══════════════════════════════════════════════════════════════════════════ */

const FONT = 'ui-monospace, "SF Mono", Consolas, monospace'

/* ── Camera ─────────────────────────────────────────────────────────────── */

interface Cam {
  px: number
  py: number
  pz: number
  S: number
  C: number
  focal: number
  cx: number
  cy: number
}

function getCamera(world: MothlightWorld, w: number, h: number, withShake: boolean): Cam {
  const S = Math.sin(CAM_PITCH)
  const C = Math.cos(CAM_PITCH)
  const shx = withShake && world.shake > 0 ? (Math.random() - 0.5) * world.shake * 12 : 0
  const shy = withShake && world.shake > 0 ? (Math.random() - 0.5) * world.shake * 12 : 0
  return {
    px: world.camX,
    py: CAM_TARGET_Y + S * CAM_DISTANCE,
    pz: world.camZ + C * CAM_DISTANCE,
    S,
    C,
    focal: Math.min(w, h) * CAM_FOCAL * (1 + world.zoomPunch),
    cx: w * 0.5 + shx,
    cy: h * 0.55 + shy,
  }
}

const PR = { sx: 0, sy: 0, zc: 0, s: 0 }

/** Projects a world point. Writes into PR; returns false if behind the camera. */
function proj(cam: Cam, x: number, y: number, z: number): boolean {
  const dx = x - cam.px
  const dy = y - cam.py
  const dz = z - cam.pz
  const zc = -cam.S * dy - cam.C * dz
  if (zc < 0.8) return false
  const yc = dy * cam.C - dz * cam.S
  const s = cam.focal / zc
  PR.sx = cam.cx + dx * s
  PR.sy = cam.cy - yc * s
  PR.zc = zc
  PR.s = s
  return true
}

/** Converts a screen position (CSS px inside the canvas) into a ground-plane position. */
export function screenToGround(
  world: MothlightWorld,
  width: number,
  height: number,
  sx: number,
  sy: number,
): { x: number; z: number } | null {
  const cam = getCamera(world, width, height, false)
  const a = (sx - cam.cx) / cam.focal
  const b = -(sy - cam.cy) / cam.focal
  const dy = -cam.S + b * cam.C
  const dz = -cam.C - b * cam.S
  if (dy >= -1e-4) return null
  const t = -cam.py / dy
  return { x: cam.px + a * t, z: cam.pz + dz * t }
}

/* ── Materials (pre-shaded palettes so the hot loop makes no strings) ──── */

const LEVELS = 24

interface Mat {
  fill: string[]
  glyph: string[]
}

function makeMat(r: number, g: number, b: number, fillScale = 0.62, glyphBoost = 1): Mat {
  const fill: string[] = []
  const glyph: string[] = []
  for (let i = 0; i < LEVELS; i += 1) {
    const lv = i / (LEVELS - 1)
    const f = 0.14 + fillScale * lv
    fill.push(`rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f + 4)})`)
    const q = (0.38 + 0.95 * lv) * glyphBoost
    const w = lv * lv * lv * 46
    glyph.push(
      `rgb(${Math.min(255, Math.round(r * q + w))},${Math.min(255, Math.round(g * q + w))},${Math.min(255, Math.round(b * q + w))})`,
    )
  }
  return { fill, glyph }
}

const MAT = {
  kimono: makeMat(150, 166, 200),
  hakama: makeMat(98, 112, 152),
  sleeve: makeMat(198, 208, 228),
  collar: makeMat(236, 241, 252),
  scarf: makeMat(232, 72, 48, 0.7),
  obi: makeMat(218, 94, 54, 0.7),
  skin: makeMat(216, 172, 136),
  straw: makeMat(226, 200, 146, 0.95, 1.05),
  strawDark: makeMat(160, 134, 92, 0.8),
  geta: makeMat(84, 70, 64),
  rock: makeMat(92, 116, 146, 0.34),
  stone: makeMat(176, 190, 206, 0.55),
}

const RAMP = ['.', ':', '+', 'o', '*', '#']

/* ── Draw item pool ─────────────────────────────────────────────────────── */

interface Item {
  k: 0 | 1 | 2 // 0 glyph, 1 rect, 2 line
  d: number
  x: number
  y: number
  x2: number
  y2: number
  size: number
  w: number
  color: string
  ch: string
  a: number
}

const pool: Item[] = []
let poolN = 0
let itemAlpha = 1
let VW = 640
let VH = 480

function nextItem(): Item {
  if (poolN >= pool.length) {
    pool.push({ k: 0, d: 0, x: 0, y: 0, x2: 0, y2: 0, size: 10, w: 1, color: '#fff', ch: '', a: 1 })
  }
  return pool[poolN++]
}

function pushGlyph(d: number, x: number, y: number, ch: string, color: string, size: number, a = 1) {
  if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) return
  const it = nextItem()
  it.k = 0
  it.d = d
  it.x = x
  it.y = y
  it.ch = ch
  it.color = color
  it.size = size
  it.a = a * itemAlpha
}

function pushRect(d: number, x: number, y: number, size: number, color: string, a = 1) {
  if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) return
  const it = nextItem()
  it.k = 1
  it.d = d
  it.x = x
  it.y = y
  it.size = size
  it.color = color
  it.a = a * itemAlpha
}

function pushLine(
  d: number,
  x: number,
  y: number,
  x2: number,
  y2: number,
  w: number,
  color: string,
  a = 1,
) {
  const it = nextItem()
  it.k = 2
  it.d = d
  it.x = x
  it.y = y
  it.x2 = x2
  it.y2 = y2
  it.w = w
  it.color = color
  it.a = a * itemAlpha
}

/* ── Additive glow sprites ──────────────────────────────────────────────── */

const glowCache = new Map<string, HTMLCanvasElement>()

function getGlow(r: number, g: number, b: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const key = `${r},${g},${b}`
  let c = glowCache.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    const gx = c.getContext('2d')
    if (!gx) return null
    const grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`)
    grad.addColorStop(0.25, `rgba(${r},${g},${b},0.55)`)
    grad.addColorStop(0.6, `rgba(${r},${g},${b},0.14)`)
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`)
    gx.fillStyle = grad
    gx.fillRect(0, 0, 64, 64)
    glowCache.set(key, c)
  }
  return c
}

interface GlowReq {
  x: number
  y: number
  rx: number
  ry: number
  r: number
  g: number
  b: number
  a: number
}

const glowQ: GlowReq[] = []
const groundGlowQ: GlowReq[] = []

function queueGlow(q: GlowReq[], x: number, y: number, rx: number, ry: number, r: number, g: number, b: number, a: number) {
  if (x < -rx || x > VW + rx || y < -ry || y > VH + ry) return
  q.push({ x, y, rx, ry, r, g, b, a })
}

function drawGlowQueue(ctx: CanvasRenderingContext2D, q: GlowReq[]) {
  if (q.length === 0) return
  ctx.globalCompositeOperation = 'lighter'
  for (const gq of q) {
    const sprite = getGlow(gq.r, gq.g, gq.b)
    if (!sprite) continue
    ctx.globalAlpha = Math.min(1, gq.a)
    ctx.drawImage(sprite, gq.x - gq.rx, gq.y - gq.ry, gq.rx * 2, gq.ry * 2)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  q.length = 0
}

/* ── Surface point emitter (the dotted, shaded "ASCII volume" look) ─────── */

const LX = -0.35 / 1.0
const LY = 0.85
const LZ = 0.42
const LN = 1 / Math.hypot(LX, LY, LZ)
const MOON = { x: LX * LN, y: LY * LN, z: LZ * LN }

function emitSurf(
  cam: Cam,
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  mat: Mat,
  tex: number,
  step: number,
  jit: number,
) {
  const vx = cam.px - x
  const vy = cam.py - y
  const vz = cam.pz - z
  const ndv = (nx * vx + ny * vy + nz * vz) / Math.hypot(vx, vy, vz)
  if (ndv < -0.12) return
  if (!proj(cam, x, y, z)) return
  const sx = PR.sx
  const sy = PR.sy
  if (sx < -30 || sx > VW + 30 || sy < -30 || sy > VH + 30) return

  const diff = Math.max(0, nx * MOON.x + ny * MOON.y + nz * MOON.z)
  const rim = Math.pow(1 - Math.max(0, ndv), 2.2)
  const L = clamp(0.2 + 0.58 * diff + 0.14 * (0.5 + 0.5 * ny) + 0.34 * rim * (0.4 + 0.6 * diff) + tex, 0, 1)
  const lvl = Math.round(L * (LEVELS - 1))
  const rs = step * PR.s
  const zc = PR.zc
  pushRect(zc, sx, sy, rs * 1.28, mat.fill[lvl])
  const ci = clamp(Math.floor(L * 5.2 + jit * 0.9 - 0.15), 0, RAMP.length - 1)
  pushGlyph(zc - 0.0005, sx, sy, RAMP[ci], mat.glyph[lvl], rs * 1.5)
}

function sampleTube(
  cam: Cam,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r0: number,
  r1: number,
  mat: Mat,
  step: number,
  pleats = 0,
) {
  let dx = bx - ax
  let dy = by - ay
  let dz = bz - az
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  dx /= len
  dy /= len
  dz /= len
  let hx = 0
  let hy = 1
  const hz = 0
  if (Math.abs(dy) > 0.9) {
    hx = 1
    hy = 0
  }
  let ux = dy * hz - dz * hy
  let uy = dz * hx - dx * hz
  let uz = dx * hy - dy * hx
  const ul = Math.hypot(ux, uy, uz) || 1
  ux /= ul
  uy /= ul
  uz /= ul
  const vx = dy * uz - dz * uy
  const vy = dz * ux - dx * uz
  const vz = dx * uy - dy * ux

  const rows = Math.max(2, Math.ceil(len / step))
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows
    const r = lerp(r0, r1, t)
    const cols = Math.max(7, Math.ceil((Math.PI * 2 * r) / step))
    const cx = ax + dx * len * t
    const cy = ay + dy * len * t
    const cz = az + dz * len * t
    for (let j = 0; j < cols; j += 1) {
      const frac = (j + (i & 1) * 0.5) / cols
      const ang = frac * Math.PI * 2
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const nx = ux * ca + vx * sa
      const ny = uy * ca + vy * sa
      const nz = uz * ca + vz * sa
      const tex = pleats > 0 ? (Math.floor(frac * pleats) & 1 ? -0.13 : 0.07) : 0
      emitSurf(cam, cx + nx * r, cy + ny * r, cz + nz * r, nx, ny, nz, mat, tex, step, ((i * 31 + j * 17) & 15) / 15)
    }
  }
}

function sampleEllipsoid(
  cam: Cam,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  mat: Mat,
  step: number,
  minY = -Infinity,
) {
  const rmax = Math.max(rx, ry, rz)
  const rows = Math.max(3, Math.ceil((Math.PI * rmax) / step))
  for (let i = 0; i <= rows; i += 1) {
    const phi = (i / rows) * Math.PI
    const sp = Math.sin(phi)
    const cp = Math.cos(phi)
    const cols = Math.max(1, Math.ceil((Math.PI * 2 * sp * rmax) / step))
    for (let j = 0; j < cols; j += 1) {
      const th = ((j + (i & 1) * 0.5) / cols) * Math.PI * 2
      const ex = sp * Math.cos(th)
      const ez = sp * Math.sin(th)
      const py = cy + ry * cp
      if (py < minY) continue
      let nx = ex / rx
      let ny = cp / ry
      let nz = ez / rz
      const nl = Math.hypot(nx, ny, nz) || 1
      nx /= nl
      ny /= nl
      nz /= nl
      emitSurf(cam, cx + rx * ex, py, cz + rz * ez, nx, ny, nz, mat, 0, step, ((i * 13 + j * 7) & 15) / 15)
    }
  }
}

/** Conical straw kasa: woven rings (alternating shade), thick rim, slight tilt. */
function sampleHat(
  cam: Cam,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  shiftX: number,
  shiftZ: number,
  step: number,
) {
  const slant = Math.hypot(radius, height)
  const rows = Math.max(4, Math.ceil(slant / step))
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows // 0 at rim → 1 at apex
    const r = radius * (1 - t)
    const y = baseY + height * Math.pow(t, 0.92)
    const slope = height * 0.92 * Math.pow(Math.max(t, 0.06), -0.08)
    const nl = Math.hypot(slope, radius)
    const nh = slope / nl
    const nv = radius / nl
    const cols = Math.max(1, Math.ceil((Math.PI * 2 * r) / step))
    const ring = i & 1 ? -0.1 : 0.06
    for (let j = 0; j < cols; j += 1) {
      const th = ((j + (i & 1) * 0.5) / cols) * Math.PI * 2
      const ca = Math.cos(th)
      const sa = Math.sin(th)
      emitSurf(
        cam,
        cx + ca * r + shiftX * t,
        y,
        cz + sa * r + shiftZ * t,
        ca * nh,
        nv,
        sa * nh,
        MAT.straw,
        ring,
        step,
        ((i * 29 + j * 11) & 15) / 15,
      )
    }
  }
  // Brim edge (darker, thicker rim line)
  const rimCols = Math.ceil((Math.PI * 2 * radius) / (step * 0.8))
  for (let j = 0; j < rimCols; j += 1) {
    const th = (j / rimCols) * Math.PI * 2
    const ca = Math.cos(th)
    const sa = Math.sin(th)
    emitSurf(cam, cx + ca * radius, baseY - 0.01, cz + sa * radius, ca * 0.85, 0.15, sa * 0.85, MAT.strawDark, 0, step, (j & 7) / 7)
  }
}

/* ── Two-bone IK (arms, legs) ───────────────────────────────────────────── */

const IK = { x: 0, y: 0, z: 0 }

function solveIK(
  sx: number,
  sy: number,
  sz: number,
  hx: number,
  hy: number,
  hz: number,
  l1: number,
  l2: number,
  px: number,
  py: number,
  pz: number,
) {
  let dx = hx - sx
  let dy = hy - sy
  let dz = hz - sz
  let d = Math.hypot(dx, dy, dz) || 0.0001
  const maxD = (l1 + l2) * 0.999
  if (d > maxD) {
    d = maxD
  }
  dx /= Math.hypot(hx - sx, hy - sy, hz - sz) || 1
  dy /= Math.hypot(hx - sx, hy - sy, hz - sz) || 1
  dz /= Math.hypot(hx - sx, hy - sy, hz - sz) || 1
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  // Pole direction made perpendicular to the limb axis
  const dot = px * dx + py * dy + pz * dz
  let qx = px - dx * dot
  let qy = py - dy * dot
  let qz = pz - dz * dot
  const ql = Math.hypot(qx, qy, qz) || 1
  qx /= ql
  qy /= ql
  qz /= ql
  IK.x = sx + dx * a + qx * hh
  IK.y = sy + dy * a + qy * hh
  IK.z = sz + dz * a + qz * hh
}

/* ── Ribbons ────────────────────────────────────────────────────────────── */

function emitRibbon(
  cam: Cam,
  nodes: RibbonNode[],
  wStart: number,
  wEnd: number,
  fill: string,
  glyphColor: string,
  chars: string,
  yOff: number,
) {
  const n = nodes.length
  for (let i = 0; i < n - 1; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      const f = k / 3
      const x = lerp(nodes[i].x, nodes[i + 1].x, f)
      const y = lerp(nodes[i].y, nodes[i + 1].y, f) + yOff
      const z = lerp(nodes[i].z, nodes[i + 1].z, f)
      const t = (i + f) / (n - 1)
      const w = lerp(wStart, wEnd, t)
      for (const off of [-0.5, 0.5]) {
        if (!proj(cam, x + off * w, y, z)) continue
        const s = PR.s
        pushRect(PR.zc, PR.sx, PR.sy, 0.055 * s, fill)
        pushGlyph(PR.zc - 0.0005, PR.sx, PR.sy, chars[(i + k) % chars.length], glyphColor, 0.085 * s)
      }
    }
  }
}

/* ── Player rig ─────────────────────────────────────────────────────────── */

const STEP = 0.05

function emitPlayer(cam: Cam, world: MothlightWorld) {
  const P = world.player
  const A = P.attack
  const t = world.time
  const speed = Math.hypot(P.vx, P.vz)
  const run = clamp(speed / 5.4, 0, 1.3)
  const runC = Math.min(1, run)
  const dashing = P.dashTimer > 0
  const sw = A ? SWINGS[A.comboIndex] : null
  const u = A ? swingProgress(A, A.t) : 0

  const twist = A && sw && !sw.overhead ? (u - 0.5) * sw.arc * 0.28 : 0
  const by = (A ? A.aimAngle : P.yaw) + twist
  const sY = Math.sin(by)
  const cY = Math.cos(by)

  const hop =
    A && sw && sw.overhead ? Math.sin(clamp(A.t / (A.windup + A.strike), 0, 1) * Math.PI) * 0.3 : 0
  const crouch = A && sw && !sw.overhead ? -0.05 : 0
  const bob = Math.abs(Math.cos(P.stridePhase)) * 0.055 * runC + hop + crouch + Math.sin(t * 2.1) * 0.012 * (1 - runC)
  const lean = P.lean
  const hurt = P.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0 && !dashing
  itemAlpha = hurt ? 0.45 : 1

  // local (x right, z forward) → world helpers
  const WX = (lx: number, lz: number) => P.x + lx * cY + lz * sY
  const WZ = (lx: number, lz: number) => P.z - lx * sY + lz * cY
  const DX = (lx: number, lz: number) => lx * cY + lz * sY
  const DZ = (lx: number, lz: number) => -lx * sY + lz * cY

  const hipY = 0.88 + bob * 0.6
  const chestY = 1.2 + bob * 0.9
  const chestLz = lean * 0.28
  const neckLz = lean * 0.42

  /* Legs (pleated hakama) */
  for (const side of [-1, 1] as const) {
    let footLz: number
    let footLy = 0.06
    const footLx = side * 0.13
    if (A) {
      footLz = side > 0 ? 0.34 : -0.28
    } else if (dashing) {
      footLz = side > 0 ? 0.48 : -0.5
      footLy = side > 0 ? 0.06 : 0.3
    } else {
      const ph = P.stridePhase + (side > 0 ? 0 : Math.PI)
      footLz = Math.sin(ph) * 0.32 * runC
      footLy = 0.06 + Math.max(0, Math.cos(ph)) * 0.17 * runC
    }
    const hipLx = side * 0.11
    const hx = WX(hipLx, lean * 0.12)
    const hz = WZ(hipLx, lean * 0.12)
    const fx = WX(footLx, footLz)
    const fz = WZ(footLx, footLz)
    solveIK(hx, hipY, hz, fx, footLy + 0.06, fz, 0.41, 0.41, DX(0, 1), 0.25, DZ(0, 1))
    const kx = IK.x
    const ky = IK.y
    const kz = IK.z
    sampleTube(cam, hx, hipY, hz, kx, ky, kz, 0.17, 0.155, MAT.hakama, STEP * 1.05, 12)
    sampleTube(cam, kx, ky, kz, fx, footLy + 0.06, fz, 0.155, 0.13, MAT.hakama, STEP * 1.05, 12)
    sampleEllipsoid(cam, WX(footLx, footLz + 0.06), footLy + 0.025, WZ(footLx, footLz + 0.06), 0.075, 0.05, 0.13, MAT.geta, 0.04)
  }

  /* Torso, collar, obi, scarf */
  const tx0 = WX(0, 0.0)
  const tz0 = WZ(0, 0.0)
  const tx1 = WX(0, chestLz)
  const tz1 = WZ(0, chestLz)
  sampleTube(cam, tx0, hipY, tz0, tx1, chestY, tz1, 0.19, 0.215, MAT.kimono, STEP)
  sampleTube(cam, tx0, hipY - 0.07, tz0, tx0, hipY + 0.09, tz0, 0.228, 0.228, MAT.obi, STEP)
  sampleEllipsoid(cam, WX(0, -0.23), hipY + 0.02, WZ(0, -0.23), 0.1, 0.07, 0.06, MAT.obi, 0.04)
  // crossed white collar (V)
  const nxw = WX(0, neckLz + 0.06)
  const nzw = WZ(0, neckLz + 0.06)
  for (const side of [-1, 1] as const) {
    sampleTube(
      cam,
      WX(side * 0.085, neckLz + 0.08),
      chestY + 0.17,
      WZ(side * 0.085, neckLz + 0.08),
      WX(-side * 0.03, chestLz + 0.17),
      chestY - 0.12,
      WZ(-side * 0.03, chestLz + 0.17),
      0.036,
      0.032,
      MAT.collar,
      0.035,
    )
  }
  // red scarf
  sampleTube(cam, nxw, chestY + 0.1, nzw, nxw, chestY + 0.2, nzw, 0.16, 0.145, MAT.scarf, STEP * 0.95)
  // head (mostly hidden beneath the kasa)
  sampleEllipsoid(cam, WX(0, neckLz + 0.03), chestY + 0.27, WZ(0, neckLz + 0.03), 0.115, 0.135, 0.115, MAT.skin, 0.04)

  /* Arms + katana */
  swordPoseAt(P, A, A ? A.t : 0, by, bob, lean, _pose)
  const rhx = _pose.hx
  const rhy = _pose.hy
  const rhz = _pose.hz
  const bdx = _pose.dx
  const bdy = _pose.dy
  const bdz = _pose.dz

  const shLy = chestY + 0.03
  const shR = { x: WX(0.25, chestLz), z: WZ(0.25, chestLz) }
  const shL = { x: WX(-0.25, chestLz), z: WZ(-0.25, chestLz) }

  // Left hand target
  let lhx: number
  let lhy: number
  let lhz: number
  if (A && sw) {
    if (sw.overhead) {
      lhx = rhx - bdx * 0.17
      lhy = rhy - bdy * 0.17
      lhz = rhz - bdz * 0.17
    } else {
      const a = A.aimAngle + (u - 0.5) * sw.arc
      const a2 = a + Math.PI * 0.72 * (sw.arc >= 0 ? 1 : -1)
      lhx = P.x + Math.sin(a2) * 0.5
      lhz = P.z + Math.cos(a2) * 0.5
      lhy = 1.08
    }
  } else if (dashing) {
    lhx = WX(-0.32, -0.35)
    lhz = WZ(-0.32, -0.35)
    lhy = 0.95
  } else {
    const sg = Math.sin(P.stridePhase) * 0.24 * runC
    lhx = WX(-0.31, 0.04 - sg)
    lhz = WZ(-0.31, 0.04 - sg)
    lhy = 0.84 + bob
  }

  // right arm
  solveIK(shR.x, shLy, shR.z, rhx, rhy, rhz, 0.3, 0.33, DX(0.6, -0.3), -0.5, DZ(0.6, -0.3))
  {
    const ex = IK.x
    const ey = IK.y
    const ez = IK.z
    sampleTube(cam, shR.x, shLy, shR.z, ex, ey, ez, 0.085, 0.1, MAT.sleeve, STEP * 0.95)
    sampleTube(cam, ex, ey, ez, rhx, rhy, rhz, 0.105, 0.135, MAT.sleeve, STEP * 0.95, 8)
  }
  sampleEllipsoid(cam, rhx, rhy, rhz, 0.06, 0.06, 0.06, MAT.skin, 0.035)
  // left arm
  solveIK(shL.x, shLy, shL.z, lhx, lhy, lhz, 0.3, 0.33, DX(-0.6, -0.3), -0.5, DZ(-0.6, -0.3))
  {
    const ex = IK.x
    const ey = IK.y
    const ez = IK.z
    sampleTube(cam, shL.x, shLy, shL.z, ex, ey, ez, 0.085, 0.1, MAT.sleeve, STEP * 0.95)
    sampleTube(cam, ex, ey, ez, lhx, lhy, lhz, 0.105, 0.135, MAT.sleeve, STEP * 0.95, 8)
  }
  sampleEllipsoid(cam, lhx, lhy, lhz, 0.06, 0.06, 0.06, MAT.skin, 0.035)

  /* Kasa hat */
  const hatX = WX(0, neckLz + 0.02)
  const hatZ = WZ(0, neckLz + 0.02)
  sampleHat(cam, hatX, 1.47 + bob, hatZ, 0.5, 0.3, sY * lean * 0.2, cY * lean * 0.2, STEP * 1.05)

  /* Cloth tails */
  emitRibbon(cam, P.hatTail, 0.11, 0.04, 'rgb(150,36,24)', 'rgb(255,92,64)', '%*:', 0)
  emitRibbon(cam, P.scarfTail, 0.1, 0.04, 'rgb(140,32,22)', 'rgb(240,80,56)', '%:', 0)
  emitRibbon(cam, P.obiTail, 0.08, 0.03, 'rgb(130,50,26)', 'rgb(226,110,66)', ':%', 0)

  /* Katana: glowing steel blade + dark wrapped grip */
  {
    const gx0 = rhx - bdx * 0.2
    const gy0 = rhy - bdy * 0.2
    const gz0 = rhz - bdz * 0.2
    const tipx = rhx + bdx * BLADE_LEN
    const tipy = Math.max(0.05, rhy + bdy * BLADE_LEN)
    const tipz = rhz + bdz * BLADE_LEN
    if (proj(cam, rhx, rhy, rhz)) {
      const hx2 = PR.sx
      const hy2 = PR.sy
      const dz = PR.zc
      const s = PR.s
      if (proj(cam, tipx, tipy, tipz)) {
        const tx2 = PR.sx
        const ty2 = PR.sy
        const tdz = PR.zc
        const md = Math.min(dz, tdz) - 0.4
        const swinging = !!A && u > -0.1 && u < 1.15
        pushLine(md, hx2, hy2, tx2, ty2, 0.15 * s, 'rgb(120,210,255)', swinging ? 0.32 : 0.2)
        pushLine(md - 0.001, hx2, hy2, tx2, ty2, 0.075 * s, 'rgb(190,235,255)', 0.8)
        pushLine(md - 0.002, hx2, hy2, tx2, ty2, 0.032 * s, 'rgb(250,253,255)', 1)
        queueGlow(glowQ, tx2, ty2, 0.34 * s, 0.34 * s, 150, 225, 255, swinging ? 0.9 : 0.55)
        if (proj(cam, gx0, gy0, gz0)) {
          pushLine(md - 0.003, PR.sx, PR.sy, hx2, hy2, 0.062 * s, 'rgb(34,38,52)', 1)
        }
      }
    }
  }

  itemAlpha = 1
}

function emitGhosts(cam: Cam, world: MothlightWorld) {
  for (const g of world.player.ghosts) {
    const a = (1 - g.age / 0.36) * 0.55
    const px = Math.cos(g.yaw)
    const pz = -Math.sin(g.yaw)
    for (let y = 0.1; y < 1.75; y += 0.11) {
      for (const off of [-0.16, 0, 0.16]) {
        if (!proj(cam, g.x + px * off, y, g.z + pz * off)) continue
        const s = PR.s
        pushGlyph(PR.zc + 0.2, PR.sx, PR.sy, off === 0 ? '|' : ':', 'rgb(170,225,255)', 0.12 * s, a * (off === 0 ? 1 : 0.6))
      }
    }
  }
}

/* ── World entities ─────────────────────────────────────────────────────── */

function emitShrine(cam: Cam, sh: LanternShrine, time: number) {
  if (!proj(cam, sh.x, 0.8, sh.z)) return
  if (PR.sx < -220 || PR.sx > VW + 220 || PR.sy < -260 || PR.sy > VH + 260) return
  const stone = sh.lit ? 'rgb(150,166,184)' : 'rgb(66,76,88)'
  const stoneHi = sh.lit ? 'rgb(206,218,230)' : 'rgb(104,116,128)'

  // ring of '#' stones on the cleared ground
  const ringN = 24
  for (let i = 0; i < ringN; i += 1) {
    const a = (i / ringN) * Math.PI * 2
    if (!proj(cam, sh.x + Math.cos(a) * 1.62, 0.03, sh.z + Math.sin(a) * 1.62)) continue
    const s = PR.s
    pushGlyph(PR.zc, PR.sx, PR.sy, i % 3 === 0 ? '#' : '*', stone, 0.16 * s, 0.9)
  }
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + 0.2
    if (!proj(cam, sh.x + Math.cos(a) * 1.05, 0.03, sh.z + Math.sin(a) * 1.05)) continue
    pushGlyph(PR.zc, PR.sx, PR.sy, '.', stone, 0.12 * PR.s, 0.6)
  }

  // pillar (four dotted posts) and the roof
  for (const [ox, oz] of [
    [0.13, 0.13],
    [-0.13, 0.13],
    [0.13, -0.13],
    [-0.13, -0.13],
  ]) {
    for (let y = 0.08; y <= 1.15; y += 0.1) {
      if (!proj(cam, sh.x + ox, y, sh.z + oz)) continue
      pushGlyph(PR.zc, PR.sx, PR.sy, '|', y > 0.9 ? stoneHi : stone, 0.12 * PR.s)
    }
  }
  const roofRows: Array<[number, number, number]> = [
    [1.22, 0.5, 12],
    [1.34, 0.36, 9],
    [1.44, 0.2, 6],
  ]
  for (const [ry, rr, cnt] of roofRows) {
    for (let i = 0; i < cnt; i += 1) {
      const a = (i / cnt) * Math.PI * 2
      if (!proj(cam, sh.x + Math.cos(a) * rr, ry, sh.z + Math.sin(a) * rr)) continue
      pushGlyph(PR.zc, PR.sx, PR.sy, '#', stoneHi, 0.15 * PR.s)
    }
  }

  if (sh.lit) {
    const pulse = 0.85 + Math.sin(time * 3.6 + sh.pulse) * 0.15
    if (proj(cam, sh.x, 1.05, sh.z)) {
      const s = PR.s
      pushGlyph(PR.zc - 0.3, PR.sx, PR.sy, '@', 'rgb(255,232,170)', 0.3 * s * pulse)
      queueGlow(glowQ, PR.sx, PR.sy, 0.85 * s * pulse, 0.85 * s * pulse, 255, 205, 120, 0.8)
    }
    // dotted light shafts falling from the lantern
    for (let k = 0; k < 4; k += 1) {
      const ox = Math.sin(k * 1.9 + sh.pulse) * 0.16
      const oz = Math.cos(k * 2.3 + sh.pulse) * 0.16
      for (let y = 0.05; y < 0.95; y += 0.09) {
        if (!proj(cam, sh.x + ox, y, sh.z + oz)) continue
        pushGlyph(PR.zc - 0.2, PR.sx, PR.sy, y % 0.18 < 0.09 ? ':' : '.', 'rgb(255,226,160)', 0.1 * PR.s, 0.45 * pulse)
      }
    }
  }
}

function emitRock(cam: Cam, rock: RockObstacle) {
  if (!proj(cam, rock.x, 0.3, rock.z)) return
  const reach = rock.radius * PR.s * 1.6
  if (PR.sx < -reach || PR.sx > VW + reach || PR.sy < -reach || PR.sy > VH + reach) return
  sampleEllipsoid(cam, rock.x, 0, rock.z, rock.radius, rock.radius * 0.62, rock.radius, MAT.rock, 0.085, 0)
}

function emitWisp(cam: Cam, w: MothWisp, time: number) {
  if (!proj(cam, w.x, w.y, w.z)) return
  const s = PR.s
  const sx = PR.sx
  const sy = PR.sy
  const zc = PR.zc
  queueGlow(glowQ, sx, sy, 1.1 * s, 1.1 * s, 90, 170, 255, 0.85)
  queueGlow(glowQ, sx, sy, 0.42 * s, 0.42 * s, 235, 250, 255, 1)
  queueGlow(glowQ, sx, sy, 0.22 * s, 0.22 * s, 255, 255, 255, 1)
  for (let k = 0; k < 6; k += 1) {
    const a = time * 2 + k * 1.05 + w.phase
    pushGlyph(zc - 0.1, sx + Math.cos(a) * 0.3 * s, sy + Math.sin(a) * 0.17 * s, k % 2 ? '*' : '.', 'rgb(150,225,255)', 0.14 * s, 0.8)
  }
  // soft pool of light on the ground beneath
  if (proj(cam, w.x, 0, w.z)) {
    queueGlow(groundGlowQ, PR.sx, PR.sy, 1.7 * PR.s, 1.1 * PR.s, 80, 170, 230, 0.28)
  }
}

const CANOPY_RED = ['rgb(255,59,42)', 'rgb(255,106,77)', 'rgb(216,34,26)', 'rgb(255,138,112)', 'rgb(255,47,75)']
const CANOPY_CYAN = ['rgb(166,236,255)', 'rgb(255,255,255)', 'rgb(127,220,255)', 'rgb(216,248,255)']

function emitBlight(cam: Cam, b: BlightCluster, time: number, worldTime: number) {
  if (!proj(cam, b.x, 2.6, b.z)) return
  const cs = PR.s
  if (PR.sx < -3.2 * cs || PR.sx > VW + 3.2 * cs || PR.sy < -3.2 * cs || PR.sy > VH + 3.2 * cs) return

  const rand = seededRand(b.seed)
  const purified = b.purified
  const fade = purified ? clamp(1 - (worldTime - b.purifyTime) / 9, 0, 1) : 1
  if (fade <= 0) return
  const flash = b.hitFlash > 0

  // trunk: dark red dotted bars with a few reaching branches
  for (let t = 0; t < 4; t += 1) {
    const rx = b.x + (t - 1.5) * 0.17
    const rz = b.z + Math.sin(t * 2.1) * 0.14
    for (let y = 0.05; y < 2.7; y += 0.14) {
      if (!proj(cam, rx + Math.sin(y * 1.7 + t) * 0.04, y, rz)) continue
      pushGlyph(
        PR.zc,
        PR.sx,
        PR.sy,
        '|',
        purified ? 'rgb(120,170,190)' : flash ? '#fff' : 'rgb(150,40,28)',
        0.18 * PR.s,
        fade,
      )
    }
  }
  for (let t = 0; t < 6; t += 1) {
    const a = (t / 6) * Math.PI * 2 + 0.4
    for (let k = 0; k < 6; k += 1) {
      const f = k / 5
      if (!proj(cam, b.x + Math.cos(a) * f * 1.1, 2.3 + f * 0.7, b.z + Math.sin(a) * f * 1.1)) continue
      pushGlyph(PR.zc, PR.sx, PR.sy, f < 0.5 ? '/' : '-', purified ? 'rgb(110,160,180)' : 'rgb(130,34,24)', 0.14 * PR.s, fade * 0.9)
    }
  }

  // canopy: a cloud of glowing red rings
  const count = purified ? 150 : 520
  const palette = purified ? CANOPY_CYAN : CANOPY_RED
  for (let i = 0; i < count; i += 1) {
    const th = rand() * Math.PI * 2
    const ph = Math.acos(rand() * 2 - 1)
    const rr = 0.55 + rand() * 0.45
    const sway = Math.sin(time * 1.3 + i * 0.37) * 0.07
    const px = b.x + Math.sin(ph) * Math.cos(th) * 1.7 * rr + sway
    const py = 3.2 + Math.cos(ph) * 1.2 * rr + Math.sin(time * 1.9 + i) * 0.03
    const pz = b.z + Math.sin(ph) * Math.sin(th) * 1.7 * rr
    if (!proj(cam, px, py, pz)) continue
    const s = PR.s
    const big = i % 9 === 0
    const flick = 0.65 + 0.35 * Math.sin(time * 3 + i * 1.7)
    const col = flash ? '#ffffff' : palette[i % palette.length]
    pushGlyph(PR.zc, PR.sx, PR.sy, i % 6 === 0 ? '*' : 'o', col, (big ? 0.2 : 0.14) * s, flick * fade)
    if (i % 4 === 0) {
      queueGlow(
        glowQ,
        PR.sx,
        PR.sy,
        0.26 * s,
        0.26 * s,
        purified ? 130 : 255,
        purified ? 225 : 50,
        purified ? 255 : 40,
        0.34 * flick * fade,
      )
    }
  }
  // ground glow beneath the tree
  if (proj(cam, b.x, 0, b.z)) {
    queueGlow(
      groundGlowQ,
      PR.sx,
      PR.sy,
      (purified ? 2.4 : 3.2) * PR.s,
      (purified ? 1.5 : 2.0) * PR.s,
      purified ? 90 : 255,
      purified ? 200 : 50,
      purified ? 255 : 36,
      (purified ? 0.2 : 0.26) * fade,
    )
  }
}

function emitMoth(cam: Cam, m: ShadowMoth) {
  const hover = 0.8 + Math.sin(m.phase) * 0.14
  if (!proj(cam, m.x, hover, m.z)) return
  const s = PR.s
  const sx = PR.sx
  const sy = PR.sy
  const zc = PR.zc
  const warn = m.windup > 0
  const body = m.hitFlash > 0 ? '#ffffff' : warn ? 'rgb(255,208,96)' : 'rgb(168,112,255)'
  const flap = Math.abs(Math.sin(m.phase * 2))
  const spread = (0.14 + flap * 0.3) * s
  queueGlow(glowQ, sx, sy, 0.7 * s, 0.7 * s, warn ? 255 : 150, warn ? 190 : 70, warn ? 70 : 255, warn ? 0.7 : 0.45)
  pushGlyph(zc - 0.1, sx, sy, '@', body, 0.3 * s)
  for (let k = 1; k <= 4; k += 1) {
    const f = k / 4
    const wy = (flap - 0.35) * 0.34 * s * f
    pushGlyph(zc, sx - spread * f * 1.3, sy - wy, k < 3 ? '<' : '\\', body, 0.22 * s * (1.1 - f * 0.3), 0.95)
    pushGlyph(zc, sx + spread * f * 1.3, sy - wy, k < 3 ? '>' : '/', body, 0.22 * s * (1.1 - f * 0.3), 0.95)
  }
  pushGlyph(zc - 0.2, sx - 0.05 * s, sy - 0.03 * s, '.', 'rgb(255,77,46)', 0.14 * s)
  pushGlyph(zc - 0.2, sx + 0.05 * s, sy - 0.03 * s, '.', 'rgb(255,77,46)', 0.14 * s)
  if (warn) pushGlyph(zc - 0.3, sx, sy - 0.5 * s, '!', 'rgb(255,226,120)', 0.4 * s)
}

function emitParticles(cam: Cam, world: MothlightWorld) {
  for (const pt of world.particles) {
    if (!proj(cam, pt.x, pt.y, pt.z)) continue
    const a = Math.max(0, 1 - pt.life / pt.maxLife)
    const s = PR.s
    pushGlyph(PR.zc - 0.1, PR.sx, PR.sy, pt.char, pt.color, pt.size * s, Math.min(1, a * 1.5))
    if (pt.glow && a > 0.35) queueGlow(glowQ, PR.sx, PR.sy, 0.22 * s, 0.22 * s, 255, 200, 255, a * 0.3)
  }
}

/** Fireflies / pollen drifting around the camera (stateless, purely time-driven). */
function emitMotes(cam: Cam, world: MothlightWorld) {
  const t = world.time
  for (let i = 0; i < 44; i += 1) {
    const h1 = (Math.sin(i * 12.9898) * 43758.5453) % 1
    const h2 = (Math.sin(i * 78.233) * 12543.123) % 1
    const h3 = (Math.sin(i * 39.346) * 9821.77) % 1
    const x = world.camX + (Math.abs(h1) - 0.5) * 14 + Math.sin(t * 0.4 + i) * 1.1
    const y = 0.3 + Math.abs(h3) * 2.6 + Math.sin(t * 0.7 + i * 2) * 0.2
    const z = world.camZ + (Math.abs(h2) - 0.5) * 12 - 0.8 + Math.cos(t * 0.35 + i) * 0.9
    if (!proj(cam, x, y, z)) continue
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + i * 1.3))
    pushGlyph(PR.zc, PR.sx, PR.sy, i % 3 === 0 ? '*' : '.', i % 2 ? 'rgb(255,226,150)' : 'rgb(200,235,255)', 0.1 * PR.s, tw * 0.9)
  }
}

/* ── Grass (stroke-drawn blades, batched by colour) ─────────────────────── */

type StrokeBatch = Map<number, number[]>
const batchBack: StrokeBatch = new Map()
const batchFront: StrokeBatch = new Map()
const strokeStyleCache = new Map<number, string>()
const WIDTHS = [0.9, 1.4, 2.0]

function qc(c: number): number {
  const v = Math.sqrt(Math.max(0, c) / 255) * 8
  return v >= 7 ? 7 : v | 0
}

function dq(q: number): number {
  const f = (q + 0.5) / 8
  return Math.round(f * f * 255)
}

function pushStroke(batch: StrokeBatch, part: number, wl: number, r: number, g: number, b: number, x0: number, y0: number, x1: number, y1: number) {
  const key = ((part * 3 + wl) << 9) | (qc(r) << 6) | (qc(g) << 3) | qc(b)
  let arr = batch.get(key)
  if (!arr) {
    arr = []
    batch.set(key, arr)
  }
  arr.push(x0, y0, x1, y1)
}

function flushBatch(ctx: CanvasRenderingContext2D, batch: StrokeBatch) {
  ctx.lineCap = 'round'
  for (const [key, arr] of batch) {
    if (arr.length === 0) continue
    let style = strokeStyleCache.get(key)
    if (!style) {
      style = `rgb(${dq((key >> 6) & 7)},${dq((key >> 3) & 7)},${dq(key & 7)})`
      strokeStyleCache.set(key, style)
    }
    ctx.strokeStyle = style
    ctx.lineWidth = WIDTHS[((key >> 9) % 3) as 0 | 1 | 2]
    ctx.beginPath()
    for (let i = 0; i < arr.length; i += 4) {
      ctx.moveTo(arr[i], arr[i + 1])
      ctx.lineTo(arr[i + 2], arr[i + 3])
    }
    ctx.stroke()
    arr.length = 0
  }
}

interface LightRec {
  x: number
  z: number
  radius: number
  r: number
  g: number
  b: number
  k: number
}

const SPECK_CHARS = ".',:`"

function emitGrass(cam: Cam, world: MothlightWorld, lights: LightRec[], budget: number, playerZc: number) {
  const t = world.time
  const grass = world.grass
  const nLights = lights.length

  for (let i = 0; i < budget; i += 1) {
    const g = grass[i]
    if (g.clear <= 0.03) continue
    if (!proj(cam, g.x, 0, g.z)) continue
    const bx = PR.sx
    const by = PR.sy
    const zc = PR.zc
    const s = PR.s
    if (bx < -30 || bx > VW + 30 || by < -30 || by > VH + 140) continue

    // wind: travelling wave + gusts + per-blade flutter
    const wave = Math.sin(g.x * 0.35 + g.z * 0.22 - t * 2.1 + g.phase * 0.3) * 0.11
    const gust = Math.sin(g.x * 0.12 - g.z * 0.1 - t * 0.7) * 0.07
    const flutter = Math.sin(t * 1.4 + g.phase) * 0.04
    const leanX = wave + gust + flutter + g.bendX * 0.95
    const leanZ = Math.sin(g.z * 0.3 + t * 1.6 + g.phase) * 0.06 + g.bendZ * 0.8

    const regrow = g.cutTimer > 0 ? 1 - 0.8 * Math.min(1, g.cutTimer / 3.5) : 1
    const H = g.height * g.clear * regrow

    // base colour + dynamic lights
    let r = 8 + 8 * g.tone
    let gg = 32 + 24 * g.tone
    let b = 44 + 26 * g.tone
    for (let li = 0; li < nLights; li += 1) {
      const L = lights[li]
      const dx = g.x - L.x
      const dz = g.z - L.z
      const d2 = dx * dx + dz * dz
      const R2 = L.radius * L.radius
      if (d2 < R2) {
        const w = 1 - Math.sqrt(d2) / L.radius
        const k = w * w * L.k
        r += L.r * k * 0.5
        gg += L.g * k * 0.5
        b += L.b * k * 0.5
      }
    }
    const fog = clamp(1.25 - (zc - 8) / 20, 0.5, 1)
    r *= fog
    gg *= fog
    b *= fog

    // geometry
    const mx = g.x + leanX * 0.22
    const mz = g.z + leanZ * 0.2
    if (!proj(cam, mx, H * 0.5, mz)) continue
    const mxs = PR.sx
    const mys = PR.sy
    if (!proj(cam, g.x + leanX, H, g.z + leanZ)) continue
    const txs = PR.sx
    const tys = PR.sy

    const wpx = clamp(0.017 * s, 0.8, 2.4)
    const wl = wpx < 1.35 ? 0 : wpx < 1.95 ? 1 : 2
    const batch = zc >= playerZc ? batchBack : batchFront

    pushStroke(batch, 0, wl, r * 0.9, gg * 0.9, b * 0.9, bx, by, mxs, mys)
    pushStroke(
      batch,
      1,
      wl,
      Math.min(255, r * 1.18 + 14 * fog),
      Math.min(255, gg * 1.25 + 34 * fog),
      Math.min(255, b * 1.2 + 34 * fog),
      mxs,
      mys,
      txs,
      tys,
    )

    // ASCII speckle: a few blades carry a tiny glyph at their tip
    if (g.tone > 0.86) {
      pushGlyph(zc - 0.02, txs, tys - 3, SPECK_CHARS[(i * 7) % SPECK_CHARS.length], 'rgb(150,225,225)', 0.075 * s, 0.7)
    }
  }
}

/* ── Main frame ─────────────────────────────────────────────────────────── */

export function renderMothlightFrame(
  ctx: CanvasRenderingContext2D,
  world: MothlightWorld,
  width: number,
  height: number,
) {
  VW = width
  VH = height
  poolN = 0
  itemAlpha = 1
  glowQ.length = 0
  groundGlowQ.length = 0

  const cam = getCamera(world, width, height, true)
  const P = world.player
  const t = world.time

  // Backdrop
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#02050a'
  ctx.fillRect(0, 0, width, height)
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.45, height * 0.05, width * 0.5, height * 0.5, Math.max(width, height) * 0.75)
  bg.addColorStop(0, 'rgba(16,40,52,0.55)')
  bg.addColorStop(0.55, 'rgba(7,18,26,0.35)')
  bg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Lights for grass illumination
  const lights: LightRec[] = [{ x: P.x, z: P.z, radius: 3.4, r: 150, g: 215, b: 255, k: 0.75 }]
  for (const s of world.shrines) {
    if (s.lit) lights.push({ x: s.x, z: s.z, radius: 4.6, r: 255, g: 200, b: 120, k: 0.95 })
  }
  for (const w of world.wisps) {
    if (!w.collected) lights.push({ x: w.x, z: w.z, radius: 3.4, r: 100, g: 205, b: 255, k: 0.9 })
  }
  for (const b of world.blights) {
    const fade = b.purified ? clamp(1 - (t - b.purifyTime) / 9, 0, 1) : 1
    if (fade <= 0) continue
    lights.push(
      b.purified
        ? { x: b.x, z: b.z, radius: 3.6, r: 120, g: 225, b: 255, k: 0.6 * fade }
        : { x: b.x, z: b.z, radius: 5.4, r: 255, g: 56, b: 40, k: 0.85 },
    )
  }
  if (P.attack) {
    swordPoseAt(P, P.attack, P.attack.t, P.yaw, 0, P.lean, _pose)
    lights.push({
      x: _pose.hx + _pose.dx * BLADE_LEN,
      z: _pose.hz + _pose.dz * BLADE_LEN,
      radius: 2.6,
      r: 255,
      g: 214,
      b: 120,
      k: 0.9,
    })
  }

  // Ground light pools (queued by entities below, but player + lanterns are added here)
  if (proj(cam, P.x, 0, P.z)) {
    queueGlow(groundGlowQ, PR.sx, PR.sy, 2.6 * PR.s, 1.6 * PR.s, 90, 170, 220, 0.22)
  }
  for (const s of world.shrines) {
    if (!s.lit) continue
    if (proj(cam, s.x, 0, s.z)) {
      queueGlow(groundGlowQ, PR.sx, PR.sy, 3.6 * PR.s, 2.3 * PR.s, 255, 190, 110, 0.2 + Math.sin(t * 3.6 + s.pulse) * 0.03)
    }
  }

  // ── Entities (collected into the depth-sorted pool) ──────────────────
  // footprints
  for (const f of P.footsteps) {
    if (!proj(cam, f.x, 0.02, f.z)) continue
    const a = Math.max(0, 1 - f.age / 2.2) * 0.55
    pushGlyph(PR.zc, PR.sx, PR.sy, ':', 'rgb(170,215,235)', 0.12 * PR.s, a)
  }

  for (const s of world.shrines) emitShrine(cam, s, t)
  for (const rk of world.rocks) emitRock(cam, rk)
  for (const w of world.wisps) if (!w.collected) emitWisp(cam, w, t)
  for (const b of world.blights) emitBlight(cam, b, t, t)
  for (const m of world.moths) emitMoth(cam, m)
  emitGhosts(cam, world)
  emitPlayer(cam, world)
  emitParticles(cam, world)
  emitMotes(cam, world)

  // ── Grass + painter pass ─────────────────────────────────────────────
  const budget = clamp(Math.floor((width * height) / 62), 2600, world.grass.length)
  let playerZc = 12
  if (proj(cam, P.x, 0.4, P.z)) playerZc = PR.zc
  emitGrass(cam, world, lights, budget, playerZc)

  drawGlowQueue(ctx, groundGlowQ)
  flushBatch(ctx, batchBack)

  const order = pool.slice(0, poolN)
  order.sort((a, b) => b.d - a.d)

  let lastFont = ''
  let lastFill = ''
  for (const it of order) {
    ctx.globalAlpha = it.a
    if (it.k === 1) {
      if (it.color !== lastFill) {
        ctx.fillStyle = it.color
        lastFill = it.color
      }
      const h = it.size * 0.5
      ctx.fillRect(it.x - h, it.y - h, it.size, it.size)
    } else if (it.k === 0) {
      const px = Math.max(5, Math.round(it.size))
      const font = `700 ${px}px ${FONT}`
      if (font !== lastFont) {
        ctx.font = font
        lastFont = font
      }
      if (it.color !== lastFill) {
        ctx.fillStyle = it.color
        lastFill = it.color
      }
      ctx.fillText(it.ch, it.x, it.y)
    } else {
      ctx.strokeStyle = it.color
      ctx.lineWidth = Math.max(1, it.w)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(it.x, it.y)
      ctx.lineTo(it.x2, it.y2)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1

  flushBatch(ctx, batchFront)

  // Additive glows (orbs, lantern flames, canopy bokeh, blade tip)
  drawGlowQueue(ctx, glowQ)

  // ── Golden slash ribbon ──────────────────────────────────────────────
  const trail = P.slashTrail
  if (trail.length > 1) {
    ctx.save()
    ctx.shadowColor = 'rgba(255,200,90,0.9)'
    ctx.shadowBlur = 14
    for (let i = 1; i < trail.length; i += 1) {
      const a = trail[i - 1]
      const b = trail[i]
      if (Math.abs(a.age - b.age) > 0.05) continue
      const life = 1 - (a.age + b.age) * 0.5 / 0.4
      if (life <= 0) continue
      if (!proj(cam, a.tx, a.ty, a.tz)) continue
      const p0x = PR.sx
      const p0y = PR.sy
      if (!proj(cam, a.ix, a.iy, a.iz)) continue
      const p1x = PR.sx
      const p1y = PR.sy
      if (!proj(cam, b.ix, b.iy, b.iz)) continue
      const p2x = PR.sx
      const p2y = PR.sy
      if (!proj(cam, b.tx, b.ty, b.tz)) continue
      const p3x = PR.sx
      const p3y = PR.sy
      const al = Math.pow(life, 1.4) * 0.85
      ctx.fillStyle = `rgba(255,${200 + Math.round(life * 40)},${100 + Math.round(life * 90)},${al.toFixed(3)})`
      ctx.beginPath()
      ctx.moveTo(p0x, p0y)
      ctx.lineTo(p1x, p1y)
      ctx.lineTo(p2x, p2y)
      ctx.lineTo(p3x, p3y)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  // Vignette
  const vg = ctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.35, width * 0.5, height * 0.5, Math.max(width, height) * 0.78)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, width, height)
}
