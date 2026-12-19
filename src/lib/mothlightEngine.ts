import type {
  AsciiParticle,
  BlightCluster,
  GameAudioCallbacks,
  GrassBlade,
  HudSnapshot,
  InputState,
  LanternShrine,
  MothWisp,
  PlayerRig,
  RibbonNode,
  RockObstacle,
  ShadowMoth,
} from './mothlightTypes'

const GRASS_SPAN = 22
const ARENA_RADIUS = 18

const SWINGS = [
  { windup: 0.08, strike: 0.14, follow: 0.14, lunge: 4.4, arc: 2.2, range: 2.35, overhead: false },
  { windup: 0.07, strike: 0.14, follow: 0.14, lunge: 4.8, arc: -2.2, range: 2.4, overhead: false },
  { windup: 0.11, strike: 0.17, follow: 0.19, lunge: 6.4, arc: 2.8, range: 2.85, overhead: true },
] as const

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

function wrapCoord(v: number, center: number, span: number): number {
  const half = span * 0.5
  let d = (v - center) % span
  if (d > half) d -= span
  if (d < -half) d += span
  return center + d
}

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
) {
  nodes[0].x = anchorX
  nodes[0].y = anchorY
  nodes[0].z = anchorZ

  for (let i = 1; i < nodes.length; i += 1) {
    const prev = nodes[i - 1]
    const cur = nodes[i]
    cur.x += windX * dt * 1.4
    cur.z += windZ * dt * 1.4
    cur.y -= dt * 1.2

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
  camX: number
  camZ: number
  nextEntityId: number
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
  const blightCount = Math.min(5, 2 + Math.floor((wave + 1) / 2))

  for (let i = 0; i < blightCount; i += 1) {
    const angle = (i / blightCount) * Math.PI * 2 + rand() * 0.7
    const dist = 5.5 + rand() * 7.5
    const bx = clamp(Math.cos(angle) * dist, -ARENA_RADIUS + 3, ARENA_RADIUS - 3)
    const bz = clamp(Math.sin(angle) * dist, -ARENA_RADIUS + 3, ARENA_RADIUS - 3)
    world.blights.push({
      id: world.nextEntityId++,
      x: bx,
      z: bz,
      hp: 3 + Math.floor(wave / 3),
      maxHp: 3 + Math.floor(wave / 3),
      purified: false,
      hitFlash: 0,
      spawnCooldown: 1.0 + rand() * 1.8,
      seed: Math.floor(rand() * 10000),
    })
  }

  // Spawn 4 floating mothlight wisps
  for (let i = 0; i < 4; i += 1) {
    const angle = rand() * Math.PI * 2
    const dist = 3.5 + rand() * 9.5
    world.wisps.push({
      id: world.nextEntityId++,
      x: Math.cos(angle) * dist,
      z: Math.sin(angle) * dist,
      y: 0.9 + rand() * 0.4,
      vx: (rand() - 0.5) * 0.6,
      vz: (rand() - 0.5) * 0.6,
      phase: rand() * Math.PI * 2,
      collected: false,
    })
  }

  // Relight shrines gently on wave clear or ensure shrines exist
  world.shrines.forEach((s, idx) => {
    s.lit = idx === 0 || wave > 1
  })
}

export function createMothlightWorld(bestScore = 0): MothlightWorld {
  const rand = seededRand(4242)

  // Dense field of swaying grass blades wrapped toroidally around camera
  const grass: GrassBlade[] = []
  const grassCount = 720
  for (let i = 0; i < grassCount; i += 1) {
    grass.push({
      x: (rand() - 0.5) * GRASS_SPAN,
      z: (rand() - 0.5) * GRASS_SPAN,
      height: 0.42 + rand() * 0.44,
      phase: rand() * Math.PI * 2,
      bendX: 0,
      bendZ: 0,
      cutTimer: 0,
    })
  }

  // Mossy boulders placed outside starting center
  const rocks: RockObstacle[] = []
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.35
    const d = 4.6 + rand() * 10.5
    rocks.push({
      x: Math.cos(a) * d,
      z: Math.sin(a) * d,
      radius: 0.65 + rand() * 0.35,
      seed: Math.floor(rand() * 10000),
    })
  }

  // Stone lantern shrines matching the reference video landmarks
  const shrines: LanternShrine[] = [
    { id: 1, x: 3.4, z: -2.6, lit: true, pulse: 0 },
    { id: 2, x: -7.5, z: 5.4, lit: true, pulse: 1.5 },
    { id: 3, x: 8.2, z: 7.1, lit: false, pulse: 3.1 },
  ]

  const player: PlayerRig = {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: Math.PI,
    stridePhase: 0,
    speedNorm: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invulnTimer: 0,
    hp: 5,
    maxHp: 5,
    comboStep: 0,
    comboWindow: 0,
    attackBuffered: false,
    attack: null,
    hatTail: createRibbon(0, 1.48, 0, 6),
    obiTail: createRibbon(0, 0.92, 0, 5),
    footsteps: [],
    slashTrail: [],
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
    camX: 0,
    camZ: 0,
    nextEntityId: 100,
    player,
    grass,
    rocks,
    shrines,
    wisps: [],
    blights: [],
    moths: [],
    particles: [],
  }

  spawnWaveEntities(world, 1)
  return world
}

function emitBurst(
  world: MothlightWorld,
  x: number,
  y: number,
  z: number,
  count: number,
  color: string,
  chars: string,
  speed = 4.5,
) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2
    const spd = (0.35 + Math.random() * 0.85) * speed
    world.particles.push({
      x,
      y,
      z,
      vx: Math.cos(a) * spd,
      vy: 1.5 + Math.random() * 3.8,
      vz: Math.sin(a) * spd,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.45,
      char: chars[Math.floor(Math.random() * chars.length)],
      color,
      glow: true,
    })
  }
}

export function stepMothlightWorld(
  world: MothlightWorld,
  input: InputState,
  rawDt: number,
  audio?: GameAudioCallbacks,
) {
  const dt = Math.min(0.05, rawDt)
  world.time += dt
  world.shake = Math.max(0, world.shake - dt * 2.4)

  // Ambient idle wind & embers even in 'ready' preview state
  if (world.status !== 'running') {
    updateAmbientEntities(world, dt)
    updatePlayerRibbons(world, dt)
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

  if (input.attackPressed) {
    P.attackBuffered = true
  }

  // Movement vector
  const mag = Math.hypot(input.moveX, input.moveZ)
  const clampedMag = Math.min(1, mag)
  const dirX = mag > 0.04 ? input.moveX / mag : 0
  const dirZ = mag > 0.04 ? input.moveZ / mag : 0

  // Trigger dash
  if (input.dashPressed && P.dashCooldown <= 0 && P.dashTimer <= 0) {
    const dashAngle = mag > 0.15 ? Math.atan2(dirX, dirZ) : P.yaw
    P.yaw = dashAngle
    P.dashTimer = 0.18
    P.dashCooldown = 0.65
    P.invulnTimer = Math.max(P.invulnTimer, 0.24)
    P.vx = Math.sin(dashAngle) * 12.5
    P.vz = Math.cos(dashAngle) * 12.5
    emitBurst(world, P.x, 0.4, P.z, 8, '#b8e8ff', ':*+=.', 3.2)
    audio?.onDash?.()
  }

  // Trigger 3-hit sword combo (matches mothlight/rig.js buffer & SWINGS logic)
  if (
    P.attackBuffered &&
    (!P.attack || P.attack.t > P.attack.windup + P.attack.strike)
  ) {
    const nextStep: 0 | 1 | 2 = P.attack
      ? (((P.attack.comboIndex + 1) % 3) as 0 | 1 | 2)
      : P.comboWindow > 0
        ? (((P.comboStep + 1) % 3) as 0 | 1 | 2)
        : 0

    const swing = SWINGS[nextStep]
    const aimAngle =
      input.aimAngle !== null
        ? input.aimAngle
        : mag > 0.12
          ? Math.atan2(dirX, dirZ)
          : P.yaw

    P.yaw = aimAngle
    P.comboStep = nextStep
    P.comboWindow = 0.6
    P.attackBuffered = false
    P.attack = {
      comboIndex: nextStep,
      t: 0,
      windup: swing.windup,
      strike: swing.strike,
      follow: swing.follow,
      aimAngle,
      hitIds: new Set(),
    }
    audio?.onSlash?.(nextStep)
  }

  // Update active attack
  if (P.attack) {
    const A = P.attack
    const prevT = A.t
    A.t += dt
    const swing = SWINGS[A.comboIndex]
    const total = A.windup + A.strike + A.follow

    if (prevT < A.windup + A.strike && A.t >= A.windup) {
      // Lunge forward during active strike
      P.vx = Math.sin(A.aimAngle) * swing.lunge
      P.vz = Math.cos(A.aimAngle) * swing.lunge

      const frac = clamp((A.t - A.windup) / A.strike, 0, 1)
      const sweep = (frac - 0.5) * swing.arc
      const bladeAngle = A.aimAngle + sweep
      const tipX = P.x + Math.sin(bladeAngle) * (swing.range * 0.88)
      const tipZ = P.z + Math.cos(bladeAngle) * (swing.range * 0.88)
      const tipY = swing.overhead ? 1.5 - frac * 1.0 : 0.95
      P.slashTrail.push({ x: tipX, y: tipY, z: tipZ, age: 0 })

      // Check sword hits against blights, moths, wisps & grass
      resolveSwordStrike(world, A.aimAngle, swing.range, A.hitIds, audio)
    }

    if (A.t >= total) {
      P.attack = null
    }
  }

  // Decay slash trail
  P.slashTrail.forEach((tr) => {
    tr.age += dt
  })
  P.slashTrail = P.slashTrail.filter((tr) => tr.age < 0.2)

  // Velocity integration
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
      let diff = targetYaw - P.yaw
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      P.yaw += diff * clamp(14 * dt, 0, 1)
    }
  } else {
    P.vx *= Math.pow(0.03, dt)
    P.vz *= Math.pow(0.03, dt)
  }

  P.x += P.vx * dt
  P.z += P.vz * dt

  // Keep player inside world arena bounds
  const distFromCenter = Math.hypot(P.x, P.z)
  if (distFromCenter > ARENA_RADIUS) {
    const s = ARENA_RADIUS / distFromCenter
    P.x *= s
    P.z *= s
  }

  // Rock & shrine solid collision
  for (const rock of world.rocks) {
    const dx = P.x - rock.x
    const dz = P.z - rock.z
    const d = Math.hypot(dx, dz) || 0.001
    const minD = rock.radius + 0.42
    if (d < minD) {
      P.x = rock.x + (dx / d) * minD
      P.z = rock.z + (dz / d) * minD
    }
  }

  const speed = Math.hypot(P.vx, P.vz)
  P.speedNorm = clamp(speed / 5.4, 0, 1.5)
  if (speed > 0.25) {
    const prevCycle = Math.floor(P.stridePhase / Math.PI)
    P.stridePhase += speed * dt * 2.5
    if (Math.floor(P.stridePhase / Math.PI) !== prevCycle) {
      P.footsteps.push({ x: P.x, z: P.z, age: 0 })
    }
  }
  P.footsteps.forEach((f) => {
    f.age += dt
  })
  P.footsteps = P.footsteps.filter((f) => f.age < 1.8)

  // Camera spring follow
  world.camX = lerp(world.camX, P.x, clamp(7.5 * dt, 0, 1))
  world.camZ = lerp(world.camZ, P.z, clamp(7.5 * dt, 0, 1))

  // Update grass parting around player & recovery
  for (const g of world.grass) {
    const gx = wrapCoord(g.x, world.camX, GRASS_SPAN)
    const gz = wrapCoord(g.z, world.camZ, GRASS_SPAN)
    g.x = gx
    g.z = gz
    g.cutTimer = Math.max(0, g.cutTimer - dt)

    const dx = gx - P.x
    const dz = gz - P.z
    const d2 = dx * dx + dz * dz
    if (d2 < 1.1 && d2 > 0.0001) {
      const d = Math.sqrt(d2)
      const push = (1 - d / 1.05) * (P.dashTimer > 0 ? 1.1 : 0.65)
      g.bendX = lerp(g.bendX, (dx / d) * push, 0.35)
      g.bendZ = lerp(g.bendZ, (dz / d) * push, 0.35)
    } else {
      g.bendX *= Math.pow(0.08, dt)
      g.bendZ *= Math.pow(0.08, dt)
    }
  }

  updateAmbientEntities(world, dt, audio)
  updatePlayerRibbons(world, dt)

  // Wave progression: when all blights are purified, advance wave!
  if (world.blights.every((b) => b.purified)) {
    world.wave += 1
    world.score += 200
    world.bestScore = Math.max(world.bestScore, world.score)
    P.hp = Math.min(P.maxHp, P.hp + 1)
    spawnWaveEntities(world, world.wave)
    emitBurst(world, P.x, 1.3, P.z, 18, '#a6ecff', '*#@+.', 5.4)
  }
}

function resolveSwordStrike(
  world: MothlightWorld,
  aimAngle: number,
  range: number,
  hitIds: Set<string>,
  audio?: GameAudioCallbacks,
) {
  const P = world.player
  const fwdX = Math.sin(aimAngle)
  const fwdZ = Math.cos(aimAngle)

  // Cut nearby tall grass along the slash arc
  for (const g of world.grass) {
    const dx = g.x - P.x
    const dz = g.z - P.z
    const d = Math.hypot(dx, dz)
    if (d < range * 0.95) {
      const dot = (dx * fwdX + dz * fwdZ) / (d || 1)
      if (dot > -0.15) {
        g.cutTimer = 4.5
        g.bendX = fwdX * 0.9
        g.bendZ = fwdZ * 0.9
      }
    }
  }

  // Hit Crimson Blight Trees
  for (const b of world.blights) {
    if (b.purified) continue
    const key = `b-${b.id}`
    if (hitIds.has(key)) continue
    const dx = b.x - P.x
    const dz = b.z - P.z
    const d = Math.hypot(dx, dz)
    if (d < range + 0.95) {
      hitIds.add(key)
      b.hp -= 1
      b.hitFlash = 0.16
      world.hitStop = 0.032
      world.shake = Math.max(world.shake, 0.25)
      world.combo += 1
      world.comboDecay = 3.2

      if (b.hp <= 0) {
        b.purified = true
        world.purifiedTotal += 1
        world.score += 150 + world.combo * 15
        world.bestScore = Math.max(world.bestScore, world.score)
        emitBurst(world, b.x, 1.3, b.z, 26, '#a6ecff', '*#%@+', 6.2)
        emitBurst(world, b.x, 1.1, b.z, 14, '#ff5630', '*+:.', 4.5)
        audio?.onHit?.(true)
      } else {
        world.score += 35
        world.bestScore = Math.max(world.bestScore, world.score)
        emitBurst(world, b.x, 1.1, b.z, 12, '#ff4d2e', '*%#@', 5.0)
        audio?.onHit?.(false)
      }
    }
  }

  // Hit Shadow Moths
  for (const m of world.moths) {
    const key = `m-${m.id}`
    if (hitIds.has(key) || m.hp <= 0) continue
    const dx = m.x - P.x
    const dz = m.z - P.z
    const d = Math.hypot(dx, dz)
    if (d < range + 0.6) {
      hitIds.add(key)
      m.hp -= 1
      m.hitFlash = 0.14
      const inv = 1 / (d || 1)
      m.vx = dx * inv * 6.5
      m.vz = dz * inv * 6.5
      world.hitStop = 0.025
      world.shake = Math.max(world.shake, 0.18)
      world.combo += 1
      world.comboDecay = 3.0
      world.score += 60 + world.combo * 10
      world.bestScore = Math.max(world.bestScore, world.score)
      emitBurst(world, m.x, 0.85, m.z, 14, '#ff6848', '*%+=', 4.8)
      audio?.onHit?.(m.hp <= 0)
    }
  }
}

function updateAmbientEntities(
  world: MothlightWorld,
  dt: number,
  audio?: GameAudioCallbacks,
) {
  const P = world.player

  // Wisps float softly & magnetize to player when close
  for (const w of world.wisps) {
    if (w.collected) continue
    w.phase += dt * 2.2
    w.x += Math.sin(w.phase * 0.8) * dt * 0.45
    w.z += Math.cos(w.phase * 0.7) * dt * 0.45
    w.y = 0.85 + Math.sin(w.phase * 1.4) * 0.18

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
        emitBurst(world, w.x, w.y, w.z, 14, '#9eeeff', '*+@:.', 3.8)
        audio?.onWisp?.()
      }
    }
  }

  // Crimson Blights shed embers & spawn Shadow Moths
  for (const b of world.blights) {
    b.hitFlash = Math.max(0, b.hitFlash - dt)
    if (b.purified) continue

    if (Math.random() < dt * 7) {
      world.particles.push({
        x: b.x + (Math.random() - 0.5) * 1.9,
        y: 0.4 + Math.random() * 1.9,
        z: b.z + (Math.random() - 0.5) * 1.9,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.55 + Math.random() * 0.7,
        vz: (Math.random() - 0.5) * 0.4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.7,
        char: Math.random() > 0.5 ? '*' : '%',
        color: '#ff3b28',
        glow: true,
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
          x: b.x + Math.cos(angle) * 1.1,
          z: b.z + Math.sin(angle) * 1.1,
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

  // Update Shadow Moths AI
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

    // Damage player on contact (unless dashing / invulnerable)
    if (d < 0.72 && P.invulnTimer <= 0) {
      P.hp -= 1
      P.invulnTimer = 1.1
      world.combo = 0
      world.shake = 0.42
      const inv = 1 / d
      P.vx = dx * inv * 6.5
      P.vz = dz * inv * 6.5
      emitBurst(world, P.x, 0.9, P.z, 16, '#ff4d00', '*#@!', 5.0)
      audio?.onHurt?.()

      if (P.hp <= 0) {
        world.status = 'gameover'
        world.bestScore = Math.max(world.bestScore, world.score)
      }
    }
  }
  world.moths = world.moths.filter((m) => m.hp > 0)

  // Update particles
  for (const pt of world.particles) {
    pt.life += dt
    pt.x += pt.vx * dt
    pt.y += pt.vy * dt
    pt.z += pt.vz * dt
    pt.vy -= dt * 3.8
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
  const windX = Math.sin(world.time * 1.8) * 1.1 + backX * (1.2 + P.speedNorm * 2.8)
  const windZ = Math.cos(world.time * 1.3) * 0.7 + backZ * (1.2 + P.speedNorm * 2.8)

  updateRibbon(P.hatTail, P.x + backX * 0.14, 1.48, P.z + backZ * 0.14, windX, windZ, dt, 0.15)
  updateRibbon(P.obiTail, P.x + backX * 0.18, 0.88, P.z + backZ * 0.18, windX * 0.9, windZ * 0.9, dt, 0.13)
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

interface DrawGlyphItem {
  depth: number
  sx: number
  sy: number
  char: string
  color: string
  size: number
  glow?: string
  alpha?: number
}

/**
 * Renders the 2.5D Mothlight ASCII world onto a 2D Canvas with dynamic lighting,
 * swaying wind grass, glowing sword arcs, stone shrines, and crimson corruption trees.
 */
export function renderMothlightFrame(
  ctx: CanvasRenderingContext2D,
  world: MothlightWorld,
  width: number,
  height: number,
) {
  // Nocturnal void backdrop
  ctx.fillStyle = '#03060a'
  ctx.fillRect(0, 0, width, height)

  const scale = clamp(Math.min(width, height) / 11.2, 28, 62)
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 14 : 0
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 14 : 0
  const originX = width * 0.5 + shakeX
  const originY = height * 0.56 + shakeY

  const project = (wx: number, wy: number, wz: number) => {
    const rx = wx - world.camX
    const rz = wz - world.camZ
    const sx = originX + rx * scale
    const sy = originY + rz * scale * 0.68 - wy * scale * 0.94
    return { sx, sy, depth: rz }
  }

  // Collect light sources for atmospheric grass & rig illumination
  const lights: Array<{ x: number; z: number; radius: number; r: number; g: number; b: number }> = [
    { x: world.player.x, z: world.player.z, radius: 3.6, r: 165, g: 228, b: 255 },
  ]
  for (const s of world.shrines) {
    if (s.lit) lights.push({ x: s.x, z: s.z, radius: 4.2, r: 255, g: 214, b: 140 })
  }
  for (const w of world.wisps) {
    if (!w.collected) lights.push({ x: w.x, z: w.z, radius: 3.2, r: 110, g: 215, b: 255 })
  }
  for (const b of world.blights) {
    if (!b.purified) {
      lights.push({ x: b.x, z: b.z, radius: 4.6, r: 255, g: 64, b: 48 })
    } else {
      lights.push({ x: b.x, z: b.z, radius: 3.2, r: 120, g: 225, b: 255 })
    }
  }

  // Subtle moonlight radial backdrop
  const bgGrad = ctx.createRadialGradient(
    originX,
    originY - scale * 0.4,
    scale * 0.3,
    originX,
    originY,
    Math.max(width, height) * 0.68,
  )
  bgGrad.addColorStop(0, 'rgba(18, 42, 54, 0.28)')
  bgGrad.addColorStop(0.55, 'rgba(8, 18, 26, 0.14)')
  bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // Draw footsteps wake in grass
  ctx.font = `700 ${Math.round(scale * 0.24)}px ui-monospace, "SF Mono", Consolas, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const f of world.player.footsteps) {
    const p = project(f.x, 0.02, f.z)
    const alpha = Math.max(0, 1 - f.age / 1.8) * 0.45
    ctx.fillStyle = `rgba(170, 215, 235, ${alpha.toFixed(2)})`
    ctx.fillText('::', p.sx, p.sy)
  }

  const drawList: DrawGlyphItem[] = []

  // 1) Grass blades
  const bladeSize = Math.max(10, Math.round(scale * 0.29))
  for (const g of world.grass) {
    const base = project(g.x, 0, g.z)
    if (base.sx < -40 || base.sx > width + 40 || base.sy < -40 || base.sy > height + 50) continue

    const wind =
      Math.sin(g.x * 0.42 + g.z * 0.28 - world.time * 2.5 + g.phase * 0.5) * 0.16 +
      Math.sin(world.time * 1.4 + g.phase) * 0.06
    const hScale = g.cutTimer > 0 ? 0.22 : 1.0

    // Compute dynamic lighting color for blade
    let r = 28
    let gr = 56
    let b = 68
    for (const L of lights) {
      const dx = g.x - L.x
      const dz = g.z - L.z
      const d2 = dx * dx + dz * dz
      if (d2 < L.radius * L.radius) {
        const w = 1 - Math.sqrt(d2) / L.radius
        const k = w * w * 0.85
        r += L.r * k
        gr += L.g * k
        b += L.b * k
      }
    }
    const cr = Math.min(245, Math.round(r))
    const cg = Math.min(250, Math.round(gr))
    const cb = Math.min(255, Math.round(b))
    const baseColor = `rgb(${cr}, ${cg}, ${cb})`
    const tipColor = `rgb(${Math.min(255, cr + 30)}, ${Math.min(255, cg + 35)}, ${Math.min(255, cb + 35)})`

    const lean = wind + g.bendX * 0.55
    const glyph = lean > 0.12 ? '/' : lean < -0.12 ? '\\' : '|'

    const segs = g.cutTimer > 0 ? 1 : 3
    for (let s = 0; s < segs; s += 1) {
      const t = (s + 0.5) / 3
      const wy = g.height * t * hScale
      const wx = g.x + lean * t * t * 0.85
      const wz = g.z + g.bendZ * t * 0.4
      const pt = project(wx, wy, wz)
      drawList.push({
        depth: g.z + 0.001 * s,
        sx: pt.sx,
        sy: pt.sy,
        char: s === 2 ? (lean > 0 ? '/' : '\'') : glyph,
        color: s === 2 ? tipColor : baseColor,
        size: bladeSize,
      })
    }
  }

  // 2) Mossy Boulders
  for (const rock of world.rocks) {
    const pCenter = project(rock.x, 0, rock.z)
    if (pCenter.sx < -90 || pCenter.sx > width + 90 || pCenter.sy < -90 || pCenter.sy > height + 90) continue
    const rand = seededRand(rock.seed)
    const glyphs = ['@', '#', '%', '*', ':', '=']
    for (let i = 0; i < 24; i += 1) {
      const a = rand() * Math.PI * 2
      const rad = Math.sqrt(rand()) * rock.radius
      const h = (1 - rad / rock.radius) * rock.radius * 0.65
      const px = rock.x + Math.cos(a) * rad
      const pz = rock.z + Math.sin(a) * rad
      const pt = project(px, h, pz)
      const shade = Math.round(70 + (h / rock.radius) * 90)
      drawList.push({
        depth: pz,
        sx: pt.sx,
        sy: pt.sy,
        char: glyphs[i % glyphs.length],
        color: `rgb(${shade}, ${shade + 12}, ${shade + 26})`,
        size: Math.round(scale * 0.27),
      })
    }
  }

  // 3) Stone Lantern Shrines (from gf_0046 & gf_0092)
  for (const shrine of world.shrines) {
    const ringCount = 10
    for (let i = 0; i < ringCount; i += 1) {
      const a = (i / ringCount) * Math.PI * 2
      const pt = project(shrine.x + Math.cos(a) * 0.85, 0.04, shrine.z + Math.sin(a) * 0.85)
      drawList.push({
        depth: shrine.z + Math.sin(a) * 0.85,
        sx: pt.sx,
        sy: pt.sy,
        char: '#',
        color: shrine.lit ? '#7e909e' : '#3d4852',
        size: Math.round(scale * 0.23),
      })
    }
    // Tall stone post
    for (let y = 0.2; y <= 1.65; y += 0.24) {
      const pt = project(shrine.x, y, shrine.z)
      drawList.push({
        depth: shrine.z,
        sx: pt.sx,
        sy: pt.sy,
        char: y > 1.35 ? '###' : '||',
        color: shrine.lit ? '#b9c8d4' : '#586672',
        size: Math.round(scale * 0.26),
      })
    }
    // Lantern core flame
    if (shrine.lit) {
      const pFlame = project(shrine.x, 1.85, shrine.z)
      const pulse = 0.85 + Math.sin(world.time * 4 + shrine.pulse) * 0.15
      drawList.push({
        depth: shrine.z + 0.05,
        sx: pFlame.sx,
        sy: pFlame.sy,
        char: '@',
        color: '#ffe6a3',
        size: Math.round(scale * 0.36 * pulse),
        glow: 'rgba(255, 210, 120, 0.85)',
      })
    }
  }

  // 4) Mothlight Wisps
  for (const w of world.wisps) {
    if (w.collected) continue
    const pt = project(w.x, w.y, w.z)
    drawList.push({
      depth: w.z,
      sx: pt.sx,
      sy: pt.sy,
      char: '@',
      color: '#dff7ff',
      size: Math.round(scale * 0.36),
      glow: 'rgba(110, 220, 255, 0.95)',
    })
    drawList.push({
      depth: w.z - 0.01,
      sx: pt.sx + Math.sin(world.time * 5 + w.phase) * 7,
      sy: pt.sy + Math.cos(world.time * 4 + w.phase) * 5,
      char: '*',
      color: '#88ddff',
      size: Math.round(scale * 0.26),
    })
  }

  // 5) Crimson Blight Trees / Clusters (matching gf_0370 - gf_0462!)
  for (const b of world.blights) {
    const rand = seededRand(b.seed)
    const canopyGlyphs = b.purified ? ['*', '+', '.', ':'] : ['%', '*', '#', '@', 'o', '&']
    const count = b.purified ? 20 : 46
    for (let i = 0; i < count; i += 1) {
      const a = rand() * Math.PI * 2
      const rad = (0.2 + rand() * 1.15) * (b.purified ? 0.7 : 1.0)
      const hy = 0.65 + rand() * 1.85
      const wobble = Math.sin(world.time * 2.1 + i) * 0.08
      const px = b.x + Math.cos(a + wobble) * rad
      const pz = b.z + Math.sin(a + wobble) * rad
      const pt = project(px, hy, pz)

      let color = '#ff3828'
      if (b.hitFlash > 0) color = '#ffffff'
      else if (b.purified) color = '#94e6ff'
      else if (i % 3 === 0) color = '#ff7256'
      else if (i % 3 === 1) color = '#d62218'

      drawList.push({
        depth: pz,
        sx: pt.sx,
        sy: pt.sy,
        char: canopyGlyphs[i % canopyGlyphs.length],
        color,
        size: Math.round(scale * (i % 4 === 0 ? 0.34 : 0.26)),
        glow: b.purified ? 'rgba(130, 230, 255, 0.5)' : 'rgba(255, 50, 35, 0.6)',
      })
    }
    // Hanging tendrils / roots under the blight cluster
    if (!b.purified) {
      for (let t = 0; t < 4; t += 1) {
        const rx = b.x + (t - 1.5) * 0.42
        for (let y = 0.15; y < 0.9; y += 0.22) {
          const pt = project(rx, y, b.z)
          drawList.push({
            depth: b.z - 0.1,
            sx: pt.sx,
            sy: pt.sy,
            char: '|',
            color: '#9c221a',
            size: Math.round(scale * 0.22),
          })
        }
      }
    }
  }

  // 6) Shadow Moths
  for (const m of world.moths) {
    const hoverY = 0.72 + Math.sin(m.phase) * 0.16
    const pt = project(m.x, hoverY, m.z)
    const wing = Math.sin(m.phase * 2) > 0 ? '><' : '}*{'
    drawList.push({
      depth: m.z,
      sx: pt.sx,
      sy: pt.sy,
      char: wing,
      color: m.hitFlash > 0 ? '#ffffff' : m.windup > 0 ? '#ffd060' : '#ff4d2e',
      size: Math.round(scale * 0.33),
      glow: m.windup > 0 ? 'rgba(255, 200, 80, 0.95)' : 'rgba(255, 65, 35, 0.8)',
    })
  }

  // 7) Particles
  for (const pt of world.particles) {
    const pr = project(pt.x, pt.y, pt.z)
    const alpha = Math.max(0, 1 - pt.life / pt.maxLife)
    drawList.push({
      depth: pt.z,
      sx: pr.sx,
      sy: pr.sy,
      char: pt.char,
      color: pt.color,
      size: Math.round(scale * 0.26),
      alpha,
      glow: pt.glow ? pt.color : undefined,
    })
  }

  // 8) Articulated 2.5D ASCII Ronin Player Rig
  emitPlayerRigGlyphs(world, project, scale, drawList)

  // Sort painter's algorithm back-to-front by world Z depth
  drawList.sort((a, b) => a.depth - b.depth)

  for (const item of drawList) {
    ctx.font = `700 ${item.size}px ui-monospace, "SF Mono", Consolas, monospace`
    ctx.globalAlpha = item.alpha ?? 1
    if (item.glow) {
      ctx.shadowColor = item.glow
      ctx.shadowBlur = 10
    } else {
      ctx.shadowBlur = 0
    }
    ctx.fillStyle = item.color
    ctx.fillText(item.char, item.sx, item.sy)
  }

  ctx.shadowBlur = 0
  ctx.globalAlpha = 1

  // 9) Glowing Katana Slash Trail Ribbon (drawn cleanly over rig/grass)
  const trail = world.player.slashTrail
  if (trail.length > 0) {
    for (let i = 0; i < trail.length; i += 1) {
      const tr = trail[i]
      const pt = project(tr.x, tr.y, tr.z)
      const alpha = Math.max(0, 1 - tr.age / 0.2)
      ctx.globalAlpha = alpha
      ctx.shadowColor = 'rgba(185, 240, 255, 0.95)'
      ctx.shadowBlur = 16
      ctx.fillStyle = '#f2fbff'
      ctx.font = `700 ${Math.round(scale * 0.42)}px ui-monospace, "SF Mono", Consolas, monospace`
      ctx.fillText(i % 2 === 0 ? '///*' : '===#', pt.sx, pt.sy)
    }
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }
}

function emitPlayerRigGlyphs(
  world: MothlightWorld,
  project: (wx: number, wy: number, wz: number) => { sx: number; sy: number; depth: number },
  scale: number,
  drawList: DrawGlyphItem[],
) {
  const P = world.player
  const fwdX = Math.sin(P.yaw)
  const fwdZ = Math.cos(P.yaw)
  const rightX = Math.cos(P.yaw)
  const rightZ = -Math.sin(P.yaw)

  const stride = Math.sin(P.stridePhase) * 0.24 * Math.min(1, P.speedNorm)
  const hop = P.attack && SWINGS[P.attack.comboIndex].overhead
    ? Math.sin(clamp(P.attack.t / (P.attack.windup + P.attack.strike), 0, 1) * Math.PI) * 0.36
    : 0
  const bob = Math.abs(Math.cos(P.stridePhase)) * 0.05 * Math.min(1, P.speedNorm) + hop
  const hurtBlink = P.invulnTimer > 0 && Math.floor(world.time * 18) % 2 === 0 && P.dashTimer <= 0

  const bodyTint = hurtBlink ? '#ff8a70' : '#b8c8dc'
  const darkTint = hurtBlink ? '#ff5533' : '#7a8ca4'

  // Pleated hakama trouser legs
  for (const side of [-1, 1] as const) {
    const legStride = stride * side
    for (let seg = 0; seg < 4; seg += 1) {
      const t = seg / 3
      const lx = P.x + rightX * (side * 0.14) + fwdX * legStride * (1 - t * 0.5)
      const lz = P.z + rightZ * (side * 0.14) + fwdZ * legStride * (1 - t * 0.5)
      const ly = 0.08 + t * 0.45 + bob
      const pt = project(lx, ly, lz)
      drawList.push({
        depth: lz,
        sx: pt.sx,
        sy: pt.sy,
        char: seg === 0 ? '##' : ':%:',
        color: seg === 0 ? '#5b6a7d' : bodyTint,
        size: Math.round(scale * 0.28),
      })
    }
  }

  // Kimono torso & crossed collar + crimson obi sash
  for (let row = 0; row < 4; row += 1) {
    const ty = 0.58 + row * 0.15 + bob
    const swayX = P.x + fwdX * 0.02
    const swayZ = P.z + fwdZ * 0.02
    const pt = project(swayX, ty, swayZ)
    const isObi = row === 0
    drawList.push({
      depth: swayZ + 0.02,
      sx: pt.sx,
      sy: pt.sy,
      char: isObi ? '=*=*' : row === 3 ? '#::#' : '%##%',
      color: isObi ? '#e24c32' : row === 3 ? '#e4eef8' : bodyTint,
      size: Math.round(scale * 0.31),
    })
  }

  // Flowing crimson hat & obi cloth tails
  for (let i = 1; i < P.hatTail.length; i += 1) {
    const n = P.hatTail[i]
    const pt = project(n.x, n.y + bob, n.z)
    drawList.push({
      depth: n.z,
      sx: pt.sx,
      sy: pt.sy,
      char: i % 2 === 0 ? '*' : ':',
      color: '#e64d32',
      size: Math.round(scale * 0.26),
    })
  }
  for (let i = 1; i < P.obiTail.length; i += 1) {
    const n = P.obiTail[i]
    const pt = project(n.x, n.y + bob, n.z)
    drawList.push({
      depth: n.z,
      sx: pt.sx,
      sy: pt.sy,
      char: ':',
      color: '#c93c26',
      size: Math.round(scale * 0.23),
    })
  }

  // Conical woven straw kasa hat (layered concentric ASCII dome!)
  const hatBaseY = 1.24 + bob
  const rings = [
    { r: 0.44, y: 0.0, glyphs: ['.', ':', '-', '=', ':', '.'], count: 14, color: '#bfa97e' },
    { r: 0.28, y: 0.11, glyphs: ['*', '+', ':', '='], count: 10, color: '#d7c39a' },
    { r: 0.12, y: 0.21, glyphs: ['#', '*'], count: 5, color: '#eadab4' },
  ]
  for (const ring of rings) {
    for (let k = 0; k < ring.count; k += 1) {
      const a = (k / ring.count) * Math.PI * 2
      const hx = P.x + Math.cos(a) * ring.r
      const hz = P.z + Math.sin(a) * ring.r
      const pt = project(hx, hatBaseY + ring.y, hz)
      drawList.push({
        depth: hz + 0.08,
        sx: pt.sx,
        sy: pt.sy,
        char: ring.glyphs[k % ring.glyphs.length],
        color: ring.color,
        size: Math.round(scale * 0.28),
      })
    }
  }
  // Hat apex cap
  const apex = project(P.x, hatBaseY + 0.27, P.z)
  drawList.push({
    depth: P.z + 0.1,
    sx: apex.sx,
    sy: apex.sy,
    char: '@',
    color: '#f2e5c6',
    size: Math.round(scale * 0.26),
  })

  // Glowing Katana (over right shoulder at rest, or sweeping through slash angle)
  let bladeAngle = P.yaw + 0.45
  let bladeLift = 1.22 + bob
  if (P.attack) {
    const A = P.attack
    const swing = SWINGS[A.comboIndex]
    const frac = clamp((A.t - A.windup) / A.strike, -0.35, 1.1)
    bladeAngle = A.aimAngle + (frac - 0.5) * swing.arc
    bladeLift = swing.overhead ? 1.5 - clamp(frac, 0, 1) * 0.9 : 0.92 + bob
  }

  const gripX = P.x + rightX * 0.24
  const gripZ = P.z + rightZ * 0.24
  for (let s = 1; s <= 5; s += 1) {
    const t = s / 5
    const bx = gripX + Math.sin(bladeAngle) * t * 0.95
    const bz = gripZ + Math.cos(bladeAngle) * t * 0.95
    const by = P.attack ? bladeLift : 1.05 + t * 0.48 + bob
    const pt = project(bx, by, bz)
    drawList.push({
      depth: bz + 0.12,
      sx: pt.sx,
      sy: pt.sy,
      char: s === 5 ? '*' : '/',
      color: '#e8faff',
      size: Math.round(scale * 0.29),
      glow: 'rgba(170, 235, 255, 0.95)',
    })
  }

  // Subtle dark shadow under character
  const shadowPt = project(P.x, 0.01, P.z)
  drawList.push({
    depth: P.z - 0.2,
    sx: shadowPt.sx,
    sy: shadowPt.sy,
    char: ':::',
    color: darkTint,
    size: Math.round(scale * 0.24),
    alpha: 0.35,
  })
}
