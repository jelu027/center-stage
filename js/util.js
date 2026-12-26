// Small helpers used across the project.

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Frame-rate independent easing of `a` toward `b`; higher `k` is faster.
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const rand = (lo, hi) => lo + Math.random() * (hi - lo);
