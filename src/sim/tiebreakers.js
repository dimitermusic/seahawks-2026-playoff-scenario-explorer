const pct = (wins, games) => (games > 0 ? wins / games : 0);

export function filterBest(cands, scoreFn) {
  let best = -1e9;
  const out = [];
  for (let i = 0; i < cands.length; i++) {
    const s = scoreFn(cands[i]);
    if (s > best + 1e-9) {
      best = s;
      out.length = 0;
      out.push(cands[i]);
    } else if (Math.abs(s - best) <= 1e-9) {
      out.push(cands[i]);
    }
  }
  return out;
}

export function createTiebreakers({ divOf, h2hW, h2hG, divW, divG, c, wpct, gamesMeta }) {
  const gLen = gamesMeta.length;

  function commonWinPct(cands, minGames) {
    const oppSets = cands.map(() => new Set());
    for (let i = 0; i < gLen; i++) {
      const g = gamesMeta[i];
      for (let k = 0; k < cands.length; k++) {
        if (g.aIdx === cands[k]) oppSets[k].add(g.hIdx);
        else if (g.hIdx === cands[k]) oppSets[k].add(g.aIdx);
      }
    }
    const common = new Set();
    for (const o of oppSets[0]) {
      let ok = true;
      for (let k = 1; k < cands.length; k++) {
        if (!oppSets[k].has(o)) {
          ok = false;
          break;
        }
      }
      if (ok) common.add(o);
    }
    if (common.size < minGames) return null;

    const scores = new Map();
    for (const t of cands) {
      let cw = 0;
      let cg = 0;
      for (const o of common) {
        cw += h2hW[t * 16 + o];
        cg += h2hG[t * 16 + o];
      }
      scores.set(t, pct(cw, cg));
    }
    return scores;
  }

  function sovScore(t) {
    let tot = 0;
    let cnt = 0;
    for (let o = 0; o < 16; o++) {
      const winsVs = h2hW[t * 16 + o];
      if (winsVs > 0) {
        tot += winsVs * wpct[o];
        cnt += winsVs;
      }
    }
    return cnt > 0 ? tot / cnt : 0;
  }

  function breakDivTie(tied) {
    const cands = tied.slice();

    if (cands.length === 2) {
      const [a, b] = cands;
      if (h2hG[a * 16 + b] > 0) {
        const wa = h2hW[a * 16 + b];
        const wb = h2hW[b * 16 + a];
        if (wa !== wb) return wa > wb ? a : b;
      }
    } else {
      let allPlayed = true;
      for (let i = 0; i < cands.length; i++) {
        for (let j = i + 1; j < cands.length; j++) {
          if (h2hG[cands[i] * 16 + cands[j]] === 0) allPlayed = false;
        }
      }
      if (allPlayed) {
        const next = filterBest(cands, (t) => {
          let hw = 0;
          let hg = 0;
          for (const o of cands) {
            if (o !== t) {
              hw += h2hW[t * 16 + o];
              hg += h2hG[t * 16 + o];
            }
          }
          return pct(hw, hg);
        });
        if (next.length === 1) return next[0];
        if (next.length < cands.length) return breakDivTie(next);
      }
    }

    let next = filterBest(cands, (t) => pct(divW[t], divG[t]));
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakDivTie(next);

    const comm = commonWinPct(cands, 4);
    if (comm) {
      next = filterBest(cands, (t) => comm.get(t));
      if (next.length === 1) return next[0];
      if (next.length < cands.length) return breakDivTie(next);
    }

    next = filterBest(cands, (t) => c[t]);
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakDivTie(next);

    return filterBest(cands, sovScore)[0];
  }

  function breakConfTie(tied, isWildCard) {
    let cands = tied.slice();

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

    if (cands.length === 2) {
      const [a, b] = cands;
      if (h2hG[a * 16 + b] > 0) {
        const wa = h2hW[a * 16 + b];
        const wb = h2hW[b * 16 + a];
        if (wa !== wb) return wa > wb ? a : b;
      }
    } else {
      for (const t of cands) {
        let beatAll = true;
        let lostAll = true;
        for (const o of cands) {
          if (o === t) continue;
          const g = h2hG[t * 16 + o];
          if (g === 0) {
            beatAll = false;
            lostAll = false;
            break;
          }
          if (h2hW[t * 16 + o] !== g) beatAll = false;
          if (h2hW[t * 16 + o] !== 0) lostAll = false;
        }
        if (beatAll) return t;
        if (lostAll) return breakConfTie(cands.filter((x) => x !== t), isWildCard);
      }
    }

    let next = filterBest(cands, (t) => c[t]);
    if (next.length === 1) return next[0];
    if (next.length < cands.length) return breakConfTie(next, isWildCard);

    const comm = commonWinPct(cands, 4);
    if (comm) {
      next = filterBest(cands, (t) => comm.get(t));
      if (next.length === 1) return next[0];
      if (next.length < cands.length) return breakConfTie(next, isWildCard);
    }

    return filterBest(cands, sovScore)[0];
  }

  return { breakDivTie, breakConfTie };
}
