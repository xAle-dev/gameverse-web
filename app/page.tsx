'use client';
import { useEffect, useState, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabaseBrowser } from '@/lib/supabaseClient';
import { PLANS, PlanId, isSaleActive } from '@/lib/plans';
import Snowfall from './Snowfall';
import ChristmasBanner from './ChristmasBanner';
import ChristmasLights from './ChristmasLights';

export default function Page() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  // auth
  const [authErr, setAuthErr] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // access status
  const [access, setAccess] = useState<'checking' | 'active' | 'none'>('checking');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);

  // redeem (unlock code)
  const [challenge, setChallenge] = useState('');
  const [unlockCode, setUnlockCode] = useState('');
  const [redeemErr, setRedeemErr] = useState('');
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // buy
  const [selected, setSelected] = useState<PlanId>('monthly');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabaseBrowser.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('plan');
    if (p && PLANS.some((x) => x.id === p)) setSelected(p as PlanId);
  }, []);

  const token = session?.access_token;

  const checkStatus = useCallback(async () => {
    if (!token) return;
    setAccess('checking');
    try {
      const res = await fetch('/api/status', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      setAccess(d.active ? 'active' : 'none');
      setExpiresAt(d.expiresAt ?? null);
    } catch { setAccess('none'); }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    checkStatus();
    // Re-check when the user comes back to the tab (e.g. after paying or
    // being granted a sub elsewhere) so they don't have to re-sign-in.
    const recheck = () => { if (document.visibilityState === 'visible') checkStatus(); };
    window.addEventListener('focus', checkStatus);
    document.addEventListener('visibilitychange', recheck);
    return () => {
      window.removeEventListener('focus', checkStatus);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [token, checkStatus]);

  async function signInWithGoogle() {
    setAuthErr(''); setAuthLoading(true);
    const { error } = await supabaseBrowser.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) { setAuthErr(error.message); setAuthLoading(false); }
  }

  async function redeem() {
    const c = challenge.trim();
    if (!c) { setRedeemErr('Paste your GV-… code from the game first.'); return; }
    setRedeemErr(''); setUnlockCode(''); setRedeemLoading(true);
    try {
      const res = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ challenge: c }),
      });
      const d = await res.json();
      if (d.code) setUnlockCode(d.code);
      else if (d.error === 'no_sub') { setRedeemErr('No active subscription on this account.'); setAccess('none'); }
      else if (d.error === 'locked') { setRedeemErr('This subscription is already locked to another device. Use the device you first unlocked on, or contact support to reset it.'); }
      else setRedeemErr(d.error || 'Could not generate a code.');
    } catch { setRedeemErr('Network error. Try again.'); }
    setRedeemLoading(false);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(unlockCode);
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  async function subscribe() {
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selected, email: session?.user?.email, userId: session?.user?.id }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else { setError(data.error || 'Could not start checkout.'); setLoading(false); }
    } catch { setError('Network error. Please try again.'); setLoading(false); }
  }

  const plan = PLANS.find((p) => p.id === selected)!;
  const saleOn = isSaleActive();
  if (!ready) return <div className="wrap" />;

  // ---------- SIGN IN ----------
  if (!session) {
    return (
      <div className="wrap">
        <Snowfall />
        <ChristmasLights />
        {saleOn && <ChristmasBanner />}
        <div className="mark gv-mark-glow"><span>GV</span></div>
        <h1 className="serif gv-title-fx gv-rise">Game Verse</h1>
        {saleOn && <div className="gv-merry gv-rise">Merry Christmas 🎄</div>}
        <div className="rule" />
        <p className="tag">Sign in to manage your premium access.</p>
        <button className="cta" onClick={signInWithGoogle} disabled={authLoading}>
          {authLoading ? 'Redirecting…' : 'Continue with Google'}
        </button>
        {authErr ? <p className="fine" style={{ color: '#ff8097' }}>{authErr}</p> : null}
        <p className="fine">One tap — no password, no email codes.</p>
      </div>
    );
  }

  const prettyExp = expiresAt
    ? new Date(expiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  // ---------- SIGNED IN ----------
  return (
    <div className="wrap">
      <Snowfall />
      <ChristmasLights />
      <div className="mark gv-mark-glow"><span>GV</span></div>
      <h1 className="serif gv-title-fx gv-rise">Game Verse</h1>
      {saleOn && <div className="gv-merry gv-rise">Merry Christmas 🎄</div>}
      <div className="rule" />

      <div className="uid">
        <span className="live" /> {session.user.email}
        <span style={{ color: 'var(--faint)', marginLeft: 10, cursor: 'pointer' }} onClick={() => supabaseBrowser.auth.signOut()}>sign out</span>
      </div>

      {access === 'checking' && <p className="tag">Checking your access…</p>}

      {/* ----- ACTIVE: unlock-code tool ----- */}
      {access === 'active' && (
        <>
          <p className="tag">You’re premium{prettyExp ? ` until ${prettyExp}` : ''}. Unlock Flux in-game below.</p>
          <div className="card">
            <p className="pname" style={{ marginBottom: 8 }}>Unlock Flux</p>
            <p className="psub" style={{ marginBottom: 14 }}>
              In the game, open Flux → <b style={{ color: 'var(--white)' }}>Unlock</b>. It copies a
              {' '}<b style={{ color: 'var(--white)' }}>GV-…</b> code. Paste it here:
            </p>
            <input
              className="input" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              placeholder="GV-123456-…" value={challenge}
              onChange={(e) => setChallenge(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') redeem(); }}
              style={{ marginBottom: 12 }}
            />
            <button className="cta" onClick={redeem} disabled={redeemLoading} style={{ margin: 0 }}>
              {redeemLoading ? 'Generating…' : 'Get my unlock code'}
            </button>
            {redeemErr ? <p className="fine" style={{ color: '#ff8097' }}>{redeemErr}</p> : null}
            {unlockCode ? (
              <div style={{ marginTop: 18, textAlign: 'center' }}>
                <p className="fine" style={{ marginBottom: 6 }}>Your unlock code</p>
                <div className="price serif" style={{ letterSpacing: 6, fontSize: 36 }}>{unlockCode}</div>
                <button className="cta" onClick={copyCode} style={{ marginTop: 10 }}>{copied ? 'Copied ✓' : 'Copy code'}</button>
                <p className="fine">Paste it back into Flux within 15 minutes. Unlock lasts 12 hours.</p>
              </div>
            ) : null}
          </div>
        </>
      )}

      {/* ----- NONE: buy ----- */}
      {access === 'none' && (
        <>
          {saleOn && <ChristmasBanner />}
          <p className="tag">Premium access for Blockman&nbsp;GO — every panel, always updated.</p>
          <button className="cta" onClick={checkStatus} style={{ opacity: 0.85 }}>
            Already paid? Refresh access
          </button>
          <div className="perks">
            {['All panels unlocked', 'Priority updates', 'No ads, ever', 'Cancel anytime'].map((t) => (
              <div className="perk" key={t}><i>✦</i> {t}</div>
            ))}
          </div>
          {PLANS.map((p) => (
            <button key={p.id} className={`plan${p.id === selected ? ' sel' : ''}`} onClick={() => setSelected(p.id)} type="button">
              {p.ribbon ? <div className={`ribbon${p.alt ? ' alt' : ''}`}>{p.ribbon}</div> : null}
              <div className="pl">
                <div className="radio"><b /></div>
                <div><div className="pname">{p.name}</div><div className="psub">{p.sub}</div></div>
              </div>
              <div className="pr">
                <div className="price serif">
                  {saleOn && p.salePrice ? (
                    <span className="gv-price-sale">
                      <span className="gv-price-old">{p.price}</span>
                      <span className="gv-price-new">{p.salePrice}</span>
                    </span>
                  ) : p.price}
                </div>
                <div className="per">{p.per}</div>
              </div>
            </button>
          ))}
          <button className="cta gv-cta-festive" onClick={subscribe} disabled={loading}>
            {loading ? 'Starting checkout…' : `Subscribe — ${saleOn && plan.salePrice ? plan.salePrice : plan.price}${plan.per}`}
          </button>
          {error ? <p className="fine" style={{ color: '#ff8097' }}>{error}</p> : null}
          <p className="fine">Auto-renews {plan.per.replace('/', 'every ')}. Cancel anytime from your account.</p>
          <div className="trust">
            <span>Secured by Stripe</span><span className="dotsep">·</span>
            <span>Cancel anytime</span><span className="dotsep">·</span><span>Instant unlock</span>
          </div>
        </>
      )}

      <p className="legal">By subscribing you agree to the <a href="/terms">Terms</a> &amp; <a href="/privacy">Privacy Policy</a>. Your subscription auto-renews until cancelled.</p>
    </div>
  );
}
