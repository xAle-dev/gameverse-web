'use client';
import { useEffect, useRef } from 'react';

// Fancy layered snowfall + a slow drifting background glow (aurora).
// No libraries. Mobile-capped, rAF, pauses when hidden, respects reduced-motion.
export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, dpr = 1, rafId = 0, wind = 0, t = 0;
    type Flake = { x: number; y: number; r: number; depth: number; vy: number; sway: number; swaySpd: number; alpha: number };
    let flakes: Flake[] = [];

    // denser than before; scales with width, capped for mobile
    const count = () => Math.min(120, Math.max(60, Math.round(window.innerWidth / 6)));

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas!.clientWidth; h = canvas!.clientHeight;
      canvas!.width = w * dpr; canvas!.height = h * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const makeFlake = (): Flake => {
      const r = Math.random() * 2.8 + 0.7;          // size 0.7–3.5
      const depth = (r - 0.7) / 2.8;                // 0 = far, 1 = near
      return {
        x: Math.random() * w, y: Math.random() * h, r, depth,
        vy: 0.25 + depth * 1.0,                      // nearer flakes fall faster (parallax)
        sway: Math.random() * Math.PI * 2, swaySpd: 0.006 + Math.random() * 0.01,
        alpha: 0.22 + depth * 0.6,
      };
    };
    function init() { resize(); flakes = Array.from({ length: count() }, makeFlake); }
    function tick() {
      t += 0.005;
      wind = Math.sin(t) * 0.5;                      // gentle shifting wind
      ctx!.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.sway += f.swaySpd;
        f.y += f.vy;
        f.x += wind * f.depth + Math.sin(f.sway) * (0.2 + f.depth * 0.5);
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        if (f.x > w + 6) f.x = -6; if (f.x < -6) f.x = w + 6;
        ctx!.beginPath();
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(247, 248, 252, ${f.alpha})`;
        ctx!.fill();
      }
      rafId = requestAnimationFrame(tick);
    }

    init(); tick();
    let rt: ReturnType<typeof setTimeout>;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(init, 150); };
    window.addEventListener('resize', onResize);
    const onVis = () => { cancelAnimationFrame(rafId); if (!document.hidden) rafId = requestAnimationFrame(tick); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <>
      <div className="gv-aurora" aria-hidden="true" />
      <canvas ref={canvasRef} className="gv-snow-canvas" aria-hidden="true" />
    </>
  );
}
