// Easing curves and a few small motion helpers used by the word effects.

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeOutExpo(t) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

// Overshoots the target by `overshoot` before settling.
export function easeOutBack(t, overshoot) {
  const x = t - 1;
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x;
}

export function easeOutBounce(t) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) {
    t -= 1.5 / d;
    return n * t * t + 0.75;
  }
  if (t < 2.5 / d) {
    t -= 2.25 / d;
    return n * t * t + 0.9375;
  }
  t -= 2.625 / d;
  return n * t * t + 0.984375;
}

// Step response of a damped spring, from 0 up to 1. It can overshoot,
// which is what gives "rise" its soft landing.
export function spring(t, omega, damping) {
  if (t <= 0) return 0;
  if (damping >= 1) return 1 - (1 + omega * t) * Math.exp(-omega * t);
  const damped = omega * Math.sqrt(1 - damping * damping);
  const decay = Math.exp(-damping * omega * t);
  return 1 - decay * (Math.cos(damped * t) + ((damping * omega) / damped) * Math.sin(damped * t));
}

// Deterministic pseudo-random value in [-1, 1]. Used for shakes so a given
// frame always looks the same, which keeps scrubbing and export consistent.
export function noise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}
