const pct = (w, t, g) => (g > 0 ? (w + 0.5 * t) / g : 0);

export function filterBest(cands, scoreFn) {
  let best = -1e9;
  const out = [];
  for (let i = 0; i < cands.length; i++) {
    const s = scoreFn(cands[i]);
    if (s > best + 1e-9) { best = s; out.length = 0; out.push(cands[i]); }
    else if (Math.abs(s - best) <= 1e-9) out.push(cands[i]);
  }
  return out;
}

// Official NFL tiebreaking rules (Division & Wild Card)
export function createTiebreakers({ divOf, h2hW, h2hT, h2hG, divW, divT, divG, c, ct, cg, wpct, oppMask }) {
  function commonWinPct(cands, minGames) {
    let mask = 0xffff;
    for (let k = 0; k < cands.length; k++) mask &= oppMask[cands[k]];
    let count = 0;
    for (let o = 0; o < 16; o++) if (mask & (1 << o)) count++;
    if (count < minGames) return null;
    const scores = new Map();
    for (const t of cands) {
      let cw = 0, cti = 0, cgSum = 0;
      for (let o = 0; o < 16; o++) {
        if (mask & (1 << o)) {
          cw += h2hW[t * 16 + o];
          cti += h2hT[t * 16 + o];
          cgSum += h2hG[t * 16 + o];
        }
      }
      if (cgSum < minGames) return null;
      scores.set(t, pct(cw, cti, cgSum));
    }
    return scores;
  }

  function sovScore(t) {
    let tot = 0, cnt = 0;
    for (let o = 0; o < 16; o++) {
      const w = h2hW[t * 16 + o];
      if (w > 0) { tot += w * wpct[o]; cnt += w; }
    }
    return cnt > 0 ? tot / cnt : 0;
  }

  function sosScore(t) {
    let tot = 0, cnt = 0;
    for (let o = 0; o < 16; o++) {
      const g = h2hG[t * 16 + o];
      if (g > 0) { tot += g * wpct[o]; cnt += g; }
    }
    return cnt > 0 ? tot / cnt : 0;
  }

  // Division tiebreaker (2 clubs or 3+ clubs)
  function breakDivTie(tied) {
    const cands = tied.slice();
    // 1. Head-to-head
    if (cands.length === 2) {
      const [a, b] = cands;
      if (h2hG[a * 16 + b] > 0) {
        const pa = pct(h2hW[a * 16 + b], h2hT[a * 16 + b], h2hG[a * 16 + b]);
        const pb = pct(h2hW[b * 16 + a], h2hT[b * 16 + a], h2hG[b * 16 + a]);
        if (Math.abs(pa - pb) > 1e-9) return pa > pb ? a : b;
      }
    } else {
      const next = filterBest(cands, (t) => {
        let hw = 0, ht = 0, hg = 0;
        for (const o of cands) if (o !== t) { hw += h2hW[t * 16 + o]; ht += h2hT[t * 16 + o]; hg += h2hG[t * 16 + o]; }
        return pct(hw, ht, hg);
      });
      if (next.length === 1) return next[0];
      if (next.length < cands.length) return breakDivTie(next);
    }
    // 2. Division record
    let next = filterBest(cands, (t) => pct(divW[t], divT[t], divG[t]));
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakDivTie(next);
    // 3. Common games (no 4-game minimum for division ties)
    const comm = commonWinPct(cands, 1);
    if (comm) {
      next = filterBest(cands, (t) => comm.get(t));
      if (next.length === 1) return next[0];
      if (next.length < cands.length) return breakDivTie(next);
    }
    // 4. Conference record
    next = filterBest(cands, (t) => pct(c[t], ct[t], cg[t]));
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakDivTie(next);
    // 5. Strength of victory
    next = filterBest(cands, sovScore);
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakDivTie(next);
    // 6. Strength of schedule
    return filterBest(cands, sosScore)[0];
  }

  // Wild Card / Conference tiebreaker
  function breakConfTie(tied, isWildCard) {
    let cands = tied.slice();
    // 0. If Wild Card tie, reduce each division to 1 club first
    if (isWildCard) {
      const byDiv = new Map();
      for (const t of cands) {
        const d = divOf[t];
        if (!byDiv.has(d)) byDiv.set(d, []);
        byDiv.get(d).push(t);
      }
      if (byDiv.size < cands.length) {
        cands = Array.from(byDiv.values(), (g) => (g.length === 1 ? g[0] : breakDivTie(g)));
        if (cands.length === 1) return cands[0];
      }
    }
    // 1. Head-to-head (2 clubs) or sweep (3+ clubs)
    if (cands.length === 2) {
      const [a, b] = cands;
      if (h2hG[a * 16 + b] > 0) {
        const pa = pct(h2hW[a * 16 + b], h2hT[a * 16 + b], h2hG[a * 16 + b]);
        const pb = pct(h2hW[b * 16 + a], h2hT[b * 16 + a], h2hG[b * 16 + a]);
        if (Math.abs(pa - pb) > 1e-9) return pa > pb ? a : b;
      }
    } else {
      for (const t of cands) {
        let beatAll = true, lostAll = true;
        for (const o of cands) {
          if (o === t) continue;
          const g = h2hG[t * 16 + o];
          if (g === 0) { beatAll = false; lostAll = false; break; }
          if (h2hW[t * 16 + o] !== g) beatAll = false;
          if (h2hW[t * 16 + o] !== 0 || h2hT[t * 16 + o] !== 0) lostAll = false;
        }
        if (beatAll) return t;
        if (lostAll) return breakConfTie(cands.filter((x) => x !== t), isWildCard);
      }
    }
    // 2. Conference record
    let next = filterBest(cands, (t) => pct(c[t], ct[t], cg[t]));
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakConfTie(next, isWildCard);
    // 3. Common games (minimum 4)
    const comm = commonWinPct(cands, 4);
    if (comm) {
      next = filterBest(cands, (t) => comm.get(t));
      if (next.length === 1) return next[0];
      if (next.length < cands.length) return breakConfTie(next, isWildCard);
    }
    // 4. Strength of victory
    next = filterBest(cands, sovScore);
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakConfTie(next, isWildCard);
    // 5. Strength of schedule
    return filterBest(cands, sosScore)[0];
  }

  return { breakDivTie, breakConfTie };
}
