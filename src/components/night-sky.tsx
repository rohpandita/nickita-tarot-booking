/** Decorative background: soft glowing gradients and a scattering of stars. Pure CSS, no JS. */
// Deterministic pseudo-random numbers so server and browser render identical stars.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261209);
const STARS = Array.from({ length: 70 }, () => ({
  top: rand() * 75,
  left: rand() * 100,
  size: rand() > 0.85 ? 2 : 1,
  delay: rand() * 4,
}));

export function NightSky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="animate-float-slow absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-br from-fuchsia-600/25 via-rose-500/15 to-transparent blur-3xl" />
      <div className="animate-float-slow absolute top-1/3 -right-40 h-[420px] w-[420px] rounded-full bg-indigo-600/20 blur-3xl [animation-delay:-6s]" />
      <div className="animate-float-slow absolute bottom-0 -left-32 h-[380px] w-[380px] rounded-full bg-rose-400/10 blur-3xl [animation-delay:-12s]" />
      {STARS.map((s, i) => (
        <span
          key={i}
          className="animate-twinkle absolute rounded-full bg-white"
          style={{ top: `${s.top}%`, left: `${s.left}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        />
      ))}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,#0b0a14_100%)]" />
    </div>
  );
}
