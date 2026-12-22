// Game Verse unlock-code generator.
// MUST stay byte-for-byte identical to gvMakeCode() in the Flux client,
// or the codes won't match in-game. (FLUX.lua -> FluxGV / gvMakeCode)

const GV_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gvHash(s: string, mul: number, mod: number): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) {
    h = (h * mul + s.charCodeAt(i)) % mod;
  }
  return h;
}

// Deterministic 8-char code from (uid, nonce). Same as Flux.
// GV_SECRET comes from the server env (set it in Vercel) and MUST equal the
// secret in the Flux client, or the codes won't match in-game.
export function gvMakeCode(uid: string, nonce: string): string {
  const GV_SECRET = process.env.GV_SECRET || 'fzs7KGwPyDJ0XzXdPdeO48x4NYIp';
  const s = GV_SECRET + '|P|' + uid + '|' + nonce + '|' + GV_SECRET;
  let h1 = gvHash(s, 131, 2147483647);
  let h2 = gvHash(s, 137, 2147483629);
  const out: string[] = [];
  for (let i = 0; i < 4; i++) { out.push(GV_ALPHABET[h1 % 32]); h1 = Math.floor(h1 / 32); }
  for (let i = 0; i < 4; i++) { out.push(GV_ALPHABET[h2 % 32]); h2 = Math.floor(h2 / 32); }
  return out.join('');
}

// Parse a Flux challenge "GV-<uid>-<t>-<r>" into { uid, nonce: "<t>-<r>" }.
// Lenient about surrounding whitespace / clipboard noise and case.
export function parseChallenge(text: string): { uid: string; nonce: string } | null {
  const m = String(text || '').trim().match(/GV-(.+)-(\d+)-(\d+)\b/i);
  if (!m) return null;
  return { uid: m[1], nonce: m[2] + '-' + m[3] };
}
