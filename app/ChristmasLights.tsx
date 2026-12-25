'use client';
import { isSaleActive } from '@/lib/plans';

// A string of twinkling fairy lights strung across the top of the page.
// Pure CSS animation (see globals.css .gv-lights). Hidden after the sale.
const COLORS = ['r', 'g', 'b', 'y', 'r', 'g', 'b', 'y', 'r', 'g', 'b', 'y', 'r', 'g', 'b', 'y'];

export default function ChristmasLights() {
  if (!isSaleActive()) return null;
  return (
    <div className="gv-lights" aria-hidden="true">
      {COLORS.map((c, i) => (
        <span key={i} className={`gv-bulb gv-bulb--${c}`} style={{ animationDelay: `${(i % 4) * 0.35}s` }} />
      ))}
    </div>
  );
}
