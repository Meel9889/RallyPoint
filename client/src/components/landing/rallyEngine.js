// Paddle + pickleballs for the landing hero. Plain canvas, no libraries.
// startRally(canvas) runs everything and returns a cleanup function.

// ---------------------------------------------------------------------------
// Tunables
// ---------------------------------------------------------------------------
export const CONFIG = {
  ballCount: { mobile: 4, tablet: 5, desktop: 6 },
  ballRadius: { min: 12, max: 20, mobileMax: 16 }, // px (24–40px balls)
  driftSpeed: 48, // px/s, the gentle resting speed balls ease back to
  driftVariance: 0.25, // ± fraction of driftSpeed per ball
  wander: 0.5, // rad/s of slow heading change while drifting
  friction: 1.5, // 1/s, how fast speed above drift decays
  recover: 0.9, // 1/s, how fast a slowed ball regains drift speed
  maxSpeed: 1500, // px/s cap for any ball
  wallBounce: 0.9, // restitution off hero edges and the resting paddle
  ballBounce: 0.95, // restitution ball-to-ball
  spin: 0.28, // visual spin per unit of rolling speed

  paddle: {
    height: 104, // px, desktop
    mobileHeight: 80,
    ease: 11, // 1/s follow speed (lower = floatier)
    restEase: 3.2, // 1/s drift speed back to the resting spot
    tiltPerSpeed: 0.0004, // rad per px/s of horizontal speed
    maxTilt: 0.42, // rad
    tiltEase: 9,
    restBob: 6, // px bob amplitude while resting
    restBobSpeed: 1.7, // rad/s
    restSway: 0.06, // rad of gentle rocking while resting
    touchRelease: 0.9, // s the paddle lingers after a finger lifts
  },

  hit: {
    base: 360, // px/s minimum outgoing speed on a swing
    strength: 0.85, // extra outgoing speed per px/s of paddle speed
    aim: 0.75, // 0 = bounce off the face normal, 1 = go where the paddle swings
    minPaddleSpeed: 140, // px/s needed to count as a swing (vs. a resting bump)
    maxPaddleSpeed: 2600, // px/s cap used for hit maths
    cooldown: 0.14, // s before the same ball can be swung at again
  },

  squash: { amount: 0.26, decay: 10 },
  trail: { minSpeed: 240, duration: 0.14, opacity: 0.38 },

  breakpoints: { mobile: 640, desktop: 960 },
  maxDt: 1 / 30, // s, clamp for long frames
  maxSubsteps: 8,
  maxDpr: 2,
};

const COLORS = {
  forest: '#0F3D2E',
  court: '#2E7D4F',
  lime: '#C6FF3D',
  offwhite: '#F7F6F0',
};

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------
export function startRally(canvas, { onFirstHit } = {}) {
  const host = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  let reduced = reduceMq.matches;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let time = 0;
  let onScreen = true;
  let hasHit = false;

  const pointer = { x: 0, y: 0, active: false, release: 0 };
  const paddle = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, H: CONFIG.paddle.height, shape: null };
  let balls = [];
  const sprites = new Map();

  // ---- layout -------------------------------------------------------------

  const isMobile = () => w < CONFIG.breakpoints.mobile;

  function restPoint() {
    if (isMobile()) return { x: w * 0.74, y: h * 0.78 };
    if (w < CONFIG.breakpoints.desktop) return { x: w * 0.78, y: h * 0.68 };
    return { x: w * 0.75, y: h * 0.55 };
  }

  function wantedBallCount() {
    if (isMobile()) return CONFIG.ballCount.mobile;
    if (w < CONFIG.breakpoints.desktop) return CONFIG.ballCount.tablet;
    return CONFIG.ballCount.desktop;
  }

  // Paddle geometry in its local frame, origin at the face centre.
  function paddleShape(H) {
    const faceW = H * 0.54;
    const faceH = H * 0.64;
    const handleW = H * 0.14;
    const handleH = H * 0.36;
    const handleTop = faceH / 2 - H * 0.04;
    return {
      faceW,
      faceH,
      handleW,
      handleH,
      handleTop,
      // Collision shapes: rounded rectangles (centre, half extents, corner radius).
      hulls: [
        { cx: 0, cy: 0, hw: faceW / 2, hh: faceH / 2, r: faceW * 0.3 },
        {
          cx: 0,
          cy: handleTop + handleH / 2,
          hw: handleW / 2,
          hh: handleH / 2,
          r: handleW / 2,
        },
      ],
    };
  }

  function makeBall(index, count) {
    const { min } = CONFIG.ballRadius;
    const max = isMobile() ? CONFIG.ballRadius.mobileMax : CONFIG.ballRadius.max;
    const r = min + (max - min) * (count > 1 ? index / (count - 1) : 0.5);

    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries++) {
      x = r + Math.random() * Math.max(1, w - 2 * r);
      y = r + Math.random() * Math.max(1, h - 2 * r);
      const clearOfBalls = balls.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 12);
      const clearOfPaddle = Math.hypot(paddle.x - x, paddle.y - y) > paddle.H * 0.7 + r;
      if (clearOfBalls && clearOfPaddle) break;
    }

    const drift = CONFIG.driftSpeed * (1 + (Math.random() * 2 - 1) * CONFIG.driftVariance);
    const a = Math.random() * TAU;
    return {
      x,
      y,
      r,
      vx: Math.cos(a) * drift,
      vy: Math.sin(a) * drift,
      drift,
      rot: Math.random() * TAU,
      phase: Math.random() * 100,
      squash: 0,
      squashAngle: 0,
      cooldown: 0,
      trail: [],
    };
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    const firstLayout = w === 0;
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);

    const nextDpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    if (nextDpr !== dpr) sprites.clear();
    dpr = nextDpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    paddle.H = isMobile() ? CONFIG.paddle.mobileHeight : CONFIG.paddle.height;
    paddle.shape = paddleShape(paddle.H);

    if (firstLayout) {
      const rest = restPoint();
      paddle.x = rest.x;
      paddle.y = rest.y;
      paddle.angle = -0.12;
    }

    const count = wantedBallCount();
    while (balls.length > count) balls.pop();
    while (balls.length < count) balls.push(makeBall(balls.length, count));
    for (const b of balls) {
      b.x = clamp(b.x, b.r, w - b.r);
      b.y = clamp(b.y, b.r, h - b.r);
    }

    if (reduced) drawStatic();
  }

  // ---- simulation ---------------------------------------------------------

  function step(dt) {
    time += dt;

    if (pointer.release > 0) {
      pointer.release -= dt;
      if (pointer.release <= 0) pointer.active = false;
    }

    let tx;
    let ty;
    if (pointer.active) {
      tx = clamp(pointer.x, 0, w);
      ty = clamp(pointer.y, 0, h);
    } else {
      const rest = restPoint();
      tx = rest.x;
      ty = rest.y + Math.sin(time * CONFIG.paddle.restBobSpeed) * CONFIG.paddle.restBob;
    }

    // Substep so a fast swing or a fast ball can't tunnel through anything.
    const ease = pointer.active ? CONFIG.paddle.ease : CONFIG.paddle.restEase;
    const paddleTravel = Math.hypot(tx - paddle.x, ty - paddle.y) * (1 - Math.exp(-ease * dt));
    let fastest = 0;
    for (const b of balls) fastest = Math.max(fastest, Math.hypot(b.vx, b.vy));
    const travel = Math.max(paddleTravel, fastest * dt);
    const n = clamp(Math.ceil(travel / 8), 1, CONFIG.maxSubsteps);
    const sdt = dt / n;
    for (let i = 0; i < n; i++) substep(sdt, tx, ty, ease);

    // Per-frame visuals.
    const sq = Math.exp(-CONFIG.squash.decay * dt);
    for (const b of balls) {
      b.squash *= sq;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > CONFIG.trail.minSpeed) {
        b.trail.push({ x: b.x, y: b.y, t: time, k: clamp((speed - CONFIG.trail.minSpeed) / 500, 0, 1) });
      }
      while (b.trail.length && time - b.trail[0].t > CONFIG.trail.duration) b.trail.shift();
    }
  }

  function substep(dt, tx, ty, ease) {
    // Paddle: exponential easing toward the target (frame-rate independent).
    const k = 1 - Math.exp(-ease * dt);
    const nx = paddle.x + (tx - paddle.x) * k;
    const ny = paddle.y + (ty - paddle.y) * k;
    paddle.vx = (nx - paddle.x) / dt;
    paddle.vy = (ny - paddle.y) / dt;
    paddle.x = nx;
    paddle.y = ny;

    const P = CONFIG.paddle;
    let tilt = clamp(paddle.vx * P.tiltPerSpeed, -P.maxTilt, P.maxTilt);
    if (!pointer.active) tilt += Math.sin(time * P.restBobSpeed * 0.8) * P.restSway - 0.1;
    paddle.angle += (tilt - paddle.angle) * (1 - Math.exp(-P.tiltEase * dt));

    // Balls: speed regulation, wander, movement, spin.
    for (const b of balls) {
      b.cooldown = Math.max(0, b.cooldown - dt);

      let speed = Math.hypot(b.vx, b.vy);
      let next;
      if (speed > b.drift) next = b.drift + (speed - b.drift) * Math.exp(-CONFIG.friction * dt);
      else next = speed + (b.drift - speed) * (1 - Math.exp(-CONFIG.recover * dt));
      next = Math.min(next, CONFIG.maxSpeed);

      if (speed < 1e-3) {
        const a = Math.random() * TAU;
        b.vx = Math.cos(a);
        b.vy = Math.sin(a);
        speed = 1;
      }
      // Wander only matters near drift speed; it fades out for fast balls.
      const turn =
        Math.sin(time * 0.7 + b.phase) * CONFIG.wander * dt * Math.min(1, (b.drift * 1.5) / Math.max(speed, 1));
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const dirX = (b.vx * c - b.vy * s) / speed;
      const dirY = (b.vx * s + b.vy * c) / speed;
      b.vx = dirX * next;
      b.vy = dirY * next;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += (b.vx >= 0 ? 1 : -1) * (next / b.r) * CONFIG.spin * dt;
    }

    collideBalls();
    for (const b of balls) collidePaddle(b);
    for (const b of balls) collideWalls(b);
  }

  function collideBalls() {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;

        const d = Math.sqrt(d2) || 0.001;
        const nx = d2 ? dx / d : 1;
        const ny = d2 ? dy / d : 0;
        const ma = a.r * a.r;
        const mb = b.r * b.r;

        // Push apart first, weighted by mass, so they never stay overlapped.
        const overlap = minD - d;
        a.x -= nx * overlap * (mb / (ma + mb));
        a.y -= ny * overlap * (mb / (ma + mb));
        b.x += nx * overlap * (ma / (ma + mb));
        b.y += ny * overlap * (ma / (ma + mb));

        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel >= 0) continue; // already separating
        const impulse = (-(1 + CONFIG.ballBounce) * rel) / (1 / ma + 1 / mb);
        a.vx -= (impulse / ma) * nx;
        a.vy -= (impulse / ma) * ny;
        b.vx += (impulse / mb) * nx;
        b.vy += (impulse / mb) * ny;
      }
    }
  }

  function collidePaddle(b) {
    const c = Math.cos(paddle.angle);
    const s = Math.sin(paddle.angle);
    const dx = b.x - paddle.x;
    const dy = b.y - paddle.y;
    // World -> paddle-local (rotate by -angle).
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;

    for (const hull of paddle.shape.hulls) {
      const qx = lx - hull.cx;
      const qy = ly - hull.cy;
      const ix = hull.hw - hull.r;
      const iy = hull.hh - hull.r;
      const px = clamp(qx, -ix, ix);
      const py = clamp(qy, -iy, iy);
      let nx = qx - px;
      let ny = qy - py;
      const d = Math.hypot(nx, ny);
      const reach = hull.r + b.r;
      if (d >= reach) continue;

      // Push the ball out to the surface *before* changing its velocity.
      let ox;
      let oy;
      if (d > 1e-6) {
        nx /= d;
        ny /= d;
        ox = px + nx * reach;
        oy = py + ny * reach;
      } else if (ix - Math.abs(qx) < iy - Math.abs(qy)) {
        // Centre is inside the core: leave through the nearest side.
        nx = Math.sign(qx) || 1;
        ny = 0;
        ox = nx * (hull.hw + b.r);
        oy = qy;
      } else {
        nx = 0;
        ny = Math.sign(qy) || -1;
        ox = qx;
        oy = ny * (hull.hh + b.r);
      }

      const wx = ox + hull.cx;
      const wy = oy + hull.cy;
      b.x = paddle.x + wx * c - wy * s;
      b.y = paddle.y + wx * s + wy * c;
      respondToPaddle(b, nx * c - ny * s, nx * s + ny * c);
      return;
    }
  }

  function respondToPaddle(b, nx, ny) {
    const H = CONFIG.hit;
    let pvx = paddle.vx;
    let pvy = paddle.vy;
    let ps = Math.hypot(pvx, pvy);
    if (ps > H.maxPaddleSpeed) {
      pvx *= H.maxPaddleSpeed / ps;
      pvy *= H.maxPaddleSpeed / ps;
      ps = H.maxPaddleSpeed;
    }
    const pushing = pvx * nx + pvy * ny > 0; // paddle moving into the ball

    if (pushing && ps > H.minPaddleSpeed && b.cooldown <= 0) {
      // A swing: leave along the face normal, steered toward the swing.
      const aim = H.aim * Math.min(1, ps / 600);
      let dirX = nx * (1 - aim) + (pvx / ps) * aim;
      let dirY = ny * (1 - aim) + (pvy / ps) * aim;
      const len = Math.hypot(dirX, dirY) || 1;
      dirX /= len;
      dirY /= len;

      const speed = Math.min(CONFIG.maxSpeed, Math.max(H.base + ps * H.strength, Math.hypot(b.vx, b.vy)));
      b.vx = dirX * speed;
      b.vy = dirY * speed;
      b.cooldown = H.cooldown;
      b.squash = 1;
      b.squashAngle = Math.atan2(ny, nx);

      if (!hasHit) {
        hasHit = true;
        onFirstHit?.();
      }
      return;
    }

    // Resting bump: reflect the part of the velocity heading into the paddle.
    const rvx = b.vx - pvx;
    const rvy = b.vy - pvy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx -= (1 + CONFIG.wallBounce) * vn * nx;
      b.vy -= (1 + CONFIG.wallBounce) * vn * ny;
      b.squash = Math.max(b.squash, 0.35);
      b.squashAngle = Math.atan2(ny, nx);
    }
  }

  function collideWalls(b) {
    const e = CONFIG.wallBounce;
    if (b.x < b.r) {
      b.x = b.r;
      if (b.vx < 0) bounce(b, 'x', 0);
    } else if (b.x > w - b.r) {
      b.x = w - b.r;
      if (b.vx > 0) bounce(b, 'x', Math.PI);
    }
    if (b.y < b.r) {
      b.y = b.r;
      if (b.vy < 0) bounce(b, 'y', Math.PI / 2);
    } else if (b.y > h - b.r) {
      b.y = h - b.r;
      if (b.vy > 0) bounce(b, 'y', -Math.PI / 2);
    }

    function bounce(ball, axis, normalAngle) {
      const impact = Math.abs(axis === 'x' ? ball.vx : ball.vy);
      if (axis === 'x') ball.vx = -ball.vx * e;
      else ball.vy = -ball.vy * e;
      ball.squash = Math.max(ball.squash, Math.min(1, impact / 900) * 0.8);
      ball.squashAngle = normalAngle;
    }
  }

  // ---- drawing ------------------------------------------------------------

  function getSprites(r) {
    const key = `${r.toFixed(2)}@${dpr}`;
    let set = sprites.get(key);
    if (set) return set;

    const make = (size, paint) => {
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(size * dpr);
      cv.height = Math.ceil(size * dpr);
      const g = cv.getContext('2d');
      g.scale(dpr, dpr);
      g.translate(size / 2, size / 2);
      paint(g);
      return { cv, size };
    };
    const size = Math.ceil(r * 2 + 2);

    // Ball body with perforation holes (rotates with the ball).
    const body = make(size, (g) => {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fillStyle = COLORS.lime;
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = 'rgba(15, 61, 46, 0.3)';
      const hr = r * 0.09;
      const holes = [[0, 0]];
      for (let i = 0; i < 6; i++) holes.push([r * 0.42, (i / 6) * TAU]);
      for (let i = 0; i < 12; i++) holes.push([r * 0.8, ((i + 0.5) / 12) * TAU]);
      for (const [d, a] of holes) {
        // Foreshorten holes toward the rim so the ball reads as a sphere.
        const squeeze = Math.sqrt(Math.max(0.08, 1 - (d / r) ** 2));
        g.save();
        g.rotate(a);
        g.translate(d, 0);
        g.scale(squeeze, 1);
        g.beginPath();
        g.arc(0, 0, hr, 0, TAU);
        g.restore();
        g.fill();
      }
      g.restore();
    });

    // Fixed lighting on top (does not rotate).
    const shade = make(size, (g) => {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.clip();
      const hi = g.createRadialGradient(-r * 0.4, -r * 0.45, 0, -r * 0.4, -r * 0.45, r * 0.9);
      hi.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      hi.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = hi;
      g.fillRect(-r, -r, r * 2, r * 2);
      const lo = g.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.5, 0, 0, r * 1.05);
      lo.addColorStop(0, 'rgba(10, 45, 25, 0)');
      lo.addColorStop(1, 'rgba(10, 45, 25, 0.3)');
      g.fillStyle = lo;
      g.fillRect(-r, -r, r * 2, r * 2);
    });

    // Soft ground shadow.
    const shadowSize = Math.ceil(r * 3);
    const shadow = make(shadowSize, (g) => {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.2);
      grad.addColorStop(0, 'rgba(0, 12, 6, 0.38)');
      grad.addColorStop(1, 'rgba(0, 12, 6, 0)');
      g.fillStyle = grad;
      g.fillRect(-shadowSize / 2, -shadowSize / 2, shadowSize, shadowSize);
    });

    set = { body, shade, shadow };
    sprites.set(key, set);
    return set;
  }

  function blit(sprite, x, y) {
    ctx.drawImage(sprite.cv, x - sprite.size / 2, y - sprite.size / 2, sprite.size, sprite.size);
  }

  function drawTrail(b) {
    if (b.trail.length < 2) return;
    ctx.lineCap = 'round';
    const pts = [...b.trail, { x: b.x, y: b.y, t: time, k: b.trail[b.trail.length - 1].k }];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const fresh = 1 - clamp((time - p.t) / CONFIG.trail.duration, 0, 1);
      ctx.strokeStyle = `rgba(198, 255, 61, ${CONFIG.trail.opacity * fresh * p.k})`;
      ctx.lineWidth = b.r * 1.5 * fresh;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
  }

  function drawBall(b) {
    const { body, shade } = getSprites(b.r);
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.squash > 0.01) {
      const s = b.squash * CONFIG.squash.amount;
      ctx.rotate(b.squashAngle);
      ctx.scale(1 - s, 1 + s * 0.5);
      ctx.rotate(-b.squashAngle);
    }
    ctx.save();
    ctx.rotate(b.rot);
    blit(body, 0, 0);
    ctx.restore();
    blit(shade, 0, 0);
    ctx.restore();
  }

  function roundedRect(x, y, rw, rh, rTop, rBottom) {
    ctx.beginPath();
    ctx.moveTo(x + rTop, y);
    ctx.lineTo(x + rw - rTop, y);
    ctx.arcTo(x + rw, y, x + rw, y + rTop, rTop);
    ctx.lineTo(x + rw, y + rh - rBottom);
    ctx.arcTo(x + rw, y + rh, x + rw - rBottom, y + rh, rBottom);
    ctx.lineTo(x + rBottom, y + rh);
    ctx.arcTo(x, y + rh, x, y + rh - rBottom, rBottom);
    ctx.lineTo(x, y + rTop);
    ctx.arcTo(x, y, x + rTop, y, rTop);
    ctx.closePath();
  }

  function drawPaddle() {
    const { faceW, faceH, handleW, handleH, handleTop } = paddle.shape;
    const H = paddle.H;

    ctx.save();
    ctx.translate(paddle.x, paddle.y);
    ctx.rotate(paddle.angle);

    // Shadow offsets are in device pixels and ignore rotation: a fixed light.
    ctx.shadowColor = 'rgba(0, 14, 8, 0.4)';
    ctx.shadowBlur = 22 * dpr;
    ctx.shadowOffsetX = 6 * dpr;
    ctx.shadowOffsetY = 14 * dpr;

    // Handle (forest green), drawn first so the face overlaps its top.
    roundedRect(-handleW / 2, handleTop, handleW, handleH, handleW * 0.3, handleW * 0.45);
    ctx.fillStyle = COLORS.forest;
    ctx.fill();

    // Face (off-white) with a court-green edge guard.
    roundedRect(-faceW / 2, -faceH / 2, faceW, faceH, faceW * 0.38, faceW * 0.2);
    const grad = ctx.createLinearGradient(-faceW / 2, -faceH / 2, faceW / 2, faceH / 2);
    grad.addColorStop(0, '#FCFBF7');
    grad.addColorStop(1, '#E9E7DC');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = Math.max(2, H * 0.035);
    ctx.strokeStyle = COLORS.court;
    ctx.stroke();

    // Inner line, inset from the edge.
    const inset = H * 0.06;
    roundedRect(
      -faceW / 2 + inset,
      -faceH / 2 + inset,
      faceW - inset * 2,
      faceH - inset * 2,
      faceW * 0.3,
      faceW * 0.12
    );
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(46, 125, 79, 0.28)';
    ctx.stroke();

    // Throat where the handle meets the face.
    ctx.beginPath();
    ctx.moveTo(-handleW * 0.95, faceH / 2);
    ctx.lineTo(-handleW * 0.45, faceH / 2 - H * 0.1);
    ctx.lineTo(handleW * 0.45, faceH / 2 - H * 0.1);
    ctx.lineTo(handleW * 0.95, faceH / 2);
    ctx.closePath();
    ctx.fillStyle = COLORS.court;
    ctx.fill();

    // Handle outline so it reads on the dark hero, plus the lime grip band.
    roundedRect(-handleW / 2, faceH / 2, handleW, handleTop + handleH - faceH / 2, 0, handleW * 0.45);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLORS.court;
    ctx.stroke();
    roundedRect(-handleW / 2 - 0.5, handleTop + handleH * 0.56, handleW + 1, H * 0.06, 1.5, 1.5);
    ctx.fillStyle = COLORS.lime;
    ctx.fill();

    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const b of balls) blit(getSprites(b.r).shadow, b.x + b.r * 0.25, b.y + b.r * 0.55);
    if (!reduced) for (const b of balls) drawTrail(b);
    for (const b of balls) drawBall(b);
    drawPaddle();
  }

  function drawStatic() {
    const rest = restPoint();
    paddle.x = rest.x;
    paddle.y = rest.y;
    paddle.angle = -0.12;
    for (const b of balls) {
      b.squash = 0;
      b.trail.length = 0;
    }
    draw();
  }

  // ---- loop & lifecycle ---------------------------------------------------

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(CONFIG.maxDt, (now - last) / 1000) : 1 / 60;
    last = now;
    step(dt);
    draw();
  }

  function sync() {
    const shouldRun = !reduced && onScreen && !document.hidden && w > 0;
    if (shouldRun && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (reduced && w > 0) drawStatic();
  }

  // ---- input --------------------------------------------------------------

  function setPointer(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = clientX - rect.left;
    pointer.y = clientY - rect.top;
    pointer.active = true;
    pointer.release = 0;
  }

  // Mouse/pen via pointer events. Touch uses passive touch events instead, so
  // the paddle follows the finger without ever blocking page scroll.
  const onPointerMove = (e) => {
    if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY);
  };
  const onPointerLeave = (e) => {
    if (e.pointerType !== 'touch') pointer.active = false;
  };
  const onTouch = (e) => {
    const t = e.touches[0];
    if (t) setPointer(t.clientX, t.clientY);
  };
  const onTouchEnd = (e) => {
    if (e.touches.length === 0) pointer.release = CONFIG.paddle.touchRelease;
  };
  const onReduceChange = (e) => {
    reduced = e.matches;
    sync();
  };

  host.addEventListener('pointermove', onPointerMove);
  host.addEventListener('pointerleave', onPointerLeave);
  host.addEventListener('touchstart', onTouch, { passive: true });
  host.addEventListener('touchmove', onTouch, { passive: true });
  host.addEventListener('touchend', onTouchEnd, { passive: true });
  host.addEventListener('touchcancel', onTouchEnd, { passive: true });
  document.addEventListener('visibilitychange', sync);
  reduceMq.addEventListener('change', onReduceChange);

  const resizeObserver = new ResizeObserver(() => {
    resize();
    sync();
  });
  resizeObserver.observe(host);

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  });
  intersectionObserver.observe(host);

  return () => {
    cancelAnimationFrame(raf);
    raf = 0;
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    host.removeEventListener('pointermove', onPointerMove);
    host.removeEventListener('pointerleave', onPointerLeave);
    host.removeEventListener('touchstart', onTouch);
    host.removeEventListener('touchmove', onTouch);
    host.removeEventListener('touchend', onTouchEnd);
    host.removeEventListener('touchcancel', onTouchEnd);
    document.removeEventListener('visibilitychange', sync);
    reduceMq.removeEventListener('change', onReduceChange);
  };
}
