'use client';
import { useEffect, useState } from 'react';
import { SALE_END_MS } from '@/lib/plans';

function remaining() { return SALE_END_MS - Date.now(); }

// Festive banner + live countdown to the end of the Christmas sale.
// Self-hides once the deadline passes.
export default function ChristmasBanner() {
  const [ms, setMs] = useState<number>(remaining());
  useEffect(() => {
    const id = setInterval(() => setMs(remaining()), 1000);
    return () => clearInterval(id);
  }, []);
  if (ms <= 0) return null;

  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / (60 * 24));
  const hrs = Math.floor((totalMin % (60 * 24)) / 60);
  const min = totalMin % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="gv-xmas-banner" role="status" aria-live="polite">
      <span className="gv-xmas-banner__label">
        🎄 Limited-Time <span className="gv-xmas-accent">Christmas Event</span> — ends Dec 27 ·
      </span>
      <span className="gv-xmas-countdown">
        {d}<span className="gv-unit">d</span>
        <span className="gv-sep">·</span>
        {pad(hrs)}<span className="gv-unit">h</span>
        <span className="gv-sep">·</span>
        {pad(min)}<span className="gv-unit">m</span>
      </span>
    </div>
  );
}
