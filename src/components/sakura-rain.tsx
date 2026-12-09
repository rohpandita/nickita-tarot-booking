"use client";

import { useEffect, useRef } from "react";

type Petal = {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  rotation: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  color: string;
};

const COLORS = ["#ffd1dc", "#ffb7c5", "#ffc0cb", "#f9a8d4", "#fbcfe8", "#ffe4ec"];

/**
 * Cherry-blossom petals drifting down the screen. Plays once (about 8 s of
 * falling petals) when mounted. Pure canvas, no libraries. Respects
 * "reduce motion" accessibility settings.
 */
export function SakuraRain({ petals = 150, durationMs = 8000 }: { petals?: number; durationMs?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const makePetal = (initial: boolean): Petal => ({
      x: rand(-0.1, 1.1) * width,
      y: initial ? rand(-height * 0.7, -10) : -20,
      size: rand(7, 15),
      vy: rand(0.9, 2.2),
      vx: rand(0.2, 0.9), // gentle breeze to the right
      swayAmp: rand(0.4, 1.4),
      swaySpeed: rand(0.01, 0.03),
      phase: rand(0, Math.PI * 2),
      rotation: rand(0, Math.PI * 2),
      spin: rand(-0.03, 0.03),
      flip: rand(0, Math.PI * 2),
      flipSpeed: rand(0.02, 0.06),
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });

    const list: Petal[] = Array.from({ length: petals }, () => makePetal(true));
    const start = performance.now();
    let frame = 0;

    const drawPetal = (p: Petal) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(p.flip)), 1); // tumbling in 3D
      const s = p.size;
      const g = ctx.createLinearGradient(0, -s, 0, s);
      g.addColorStop(0, p.color);
      g.addColorStop(1, "#ff8fab");
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      // petal with a small notch at the tip
      ctx.moveTo(0, s);
      ctx.bezierCurveTo(s * 0.9, s * 0.4, s * 0.7, -s * 0.8, s * 0.15, -s);
      ctx.lineTo(0, -s * 0.75);
      ctx.lineTo(-s * 0.15, -s);
      ctx.bezierCurveTo(-s * 0.7, -s * 0.8, -s * 0.9, s * 0.4, 0, s);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const elapsed = now - start;
      const spawning = elapsed < durationMs;
      ctx.clearRect(0, 0, width, height);

      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.phase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.phase) * p.swayAmp;
        p.y += p.vy;
        p.rotation += p.spin;
        p.flip += p.flipSpeed;
        if (p.y > height + 30 || p.x > width + 40) {
          if (spawning) list[i] = makePetal(false);
          else list.splice(i, 1);
          continue;
        }
        drawPetal(p);
      }

      if (list.length > 0) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [petals, durationMs]);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-50" />;
}
