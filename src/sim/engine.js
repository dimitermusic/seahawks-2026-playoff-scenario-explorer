import { createTiebreakers, filterBest } from "./tiebreakers.js";

function evalSeed({ base, gamesMeta, mask, divList, divOf, seaIdx }) {
  const w = Int16Array.from(base.w), l = Int16Array.from(base.l), c = Int16Array.from(base.c);
  const ct = Int16Array.from(base.ct || new Int16Array(16)), cg = Int16Array.from(base.cg || new Int16Array(16));
  const divW = Int16Array.from(base.divW), divT = Int16Array.from(base.divT || new Int16Array(16)), divG = Int16Array.from(base.divG);
  const h2hW = Int16Array.from(base.h2hW), h2hT = Int16Array.from(base.h2hT || new Int16Array(256)), h2hG = Int16Array.from(base.h2hG);

  for (let i = 0; i < gamesMeta.length; i++) {
    const g = gamesMeta[i];
    const hw = ((mask >>> i) & 1) === 1;
    const win = hw ? g.hIdx : g.aIdx, lose = hw ? g.aIdx : g.hIdx;
    if (w[win] + l[win] + base.t[win] < 17) w[win]++;
    if (w[lose] + l[lose] + base.t[lose] < 17) l[lose]++;
    if (g.conf) { c[win]++; cg[win]++; cg[lose]++; }
    h2hW[win * 16 + lose]++; h2hG[win * 16 + lose]++; h2hG[lose * 16 + win]++;
    if (g.isDiv) { divW[win]++; divG[win]++; divG[lose]++; }
  }

  const wpct = new Float32Array(16);
  for (let t = 0; t < 16; t++) {
    const gp = w[t] + l[t] + base.t[t];
    wpct[t] = gp > 0 ? (w[t] + 0.5 * base.t[t]) / gp : 0;
  }

  const { breakDivTie, breakConfTie } = createTiebreakers({
    divOf, h2hW, h2hT, h2hG, divW, divT, divG, c, ct, cg, wpct, oppMask: base.oppMask,
  });

  const champs = [];
  for (let d = 0; d < 4; d++) {
    const best = filterBest(divList[d], (t) => wpct[t]);
    champs.push(best.length === 1 ? best[0] : breakDivTie(best));
  }

  const champPool = champs.slice();
  for (let seedNum = 1; seedNum <= 4; seedNum++) {
    const top = filterBest(champPool, (t) => wpct[t]);
    const winner = top.length === 1 ? top[0] : breakConfTie(top, false);
    if (winner === seaIdx) return seedNum;
    champPool.splice(champPool.indexOf(winner), 1);
  }

  const champSet = new Set(champs);
  const wcPool = [];
  for (let t = 0; t < 16; t++) if (!champSet.has(t)) wcPool.push(t);
  for (let seedNum = 5; seedNum <= 7; seedNum++) {
    const top = filterBest(wcPool, (t) => wpct[t]);
    const winner = top.length === 1 ? top[0] : breakConfTie(top, true);
    if (winner === seaIdx) return seedNum;
    wcPool.splice(wcPool.indexOf(winner), 1);
  }
  return 0;
}

// Exact enumeration over remaining open games (falls back to high-sample MC only if >15 open games)
export function runExactOrSim({ base, locks, probs, divList, divOf, seaIdx, gamesMeta }, onProgress = null) {
  const openPos = [];
  let baseMask = 0;
  for (let i = 0; i < gamesMeta.length; i++) {
    if (locks[i] === 1) baseMask |= 1 << i;
    else if (locks[i] === -1) openPos.push(i);
  }

  const k = openPos.length;
  const total = 1 << k;
  const seedCounts = new Float64Array(8);
  const homeP = new Float64Array(gamesMeta.length), homeIn = new Float64Array(gamesMeta.length);
  const awayP = new Float64Array(gamesMeta.length), awayIn = new Float64Array(gamesMeta.length);
  const flipped = new Uint8Array(gamesMeta.length);

  const scenarios = [];
  let pInTotal = 0;

  const chunk = 65536;
  for (let idx = 0; idx < total; idx++) {
    if (onProgress && idx > 0 && (idx % chunk) === 0) {
      onProgress({ done: idx, total });
    }
    let mask = baseMask, prob = 1;
    for (let j = 0; j < k; j++) {
      const pos = openPos[j];
      const hw = ((idx >>> j) & 1) === 1;
      if (hw) { mask |= 1 << pos; prob *= probs[pos]; }
      else { prob *= 1 - probs[pos]; }
    }
    const seed = evalSeed({ base, gamesMeta, mask, divList, divOf, seaIdx });
    const isIn = seed > 0 ? 1 : 0;
    pInTotal += isIn * prob;
    seedCounts[seed] += prob;

    for (let j = 0; j < k; j++) {
      const pos = openPos[j];
      if ((idx >>> j) & 1) { homeP[pos] += prob; homeIn[pos] += isIn * prob; }
      else { awayP[pos] += prob; awayIn[pos] += isIn * prob; }
    }
    scenarios.push({ mask, prob, seed, isIn });
  }

  // Exact IN-vs-OUT mathematical relevance: does flipping this game change isIn in ANY scenario?
  const inByMask = new Map();
  scenarios.forEach((sc, idx) => inByMask.set(idx, sc.isIn));
  for (let j = 0; j < k; j++) {
    const bit = 1 << j, pos = openPos[j];
    for (let idx = 0; idx < total; idx++) {
      if ((idx & bit) === 0 && inByMask.get(idx) !== inByMask.get(idx | bit)) {
        flipped[pos] = 1;
        break;
      }
    }
  }

  const impacts = new Float32Array(gamesMeta.length);
  const relevantMask = new Uint8Array(gamesMeta.length);
  for (let i = 0; i < gamesMeta.length; i++) {
    if (locks[i] !== -1) { relevantMask[i] = 1; impacts[i] = 0; continue; }
    relevantMask[i] = flipped[i];
    if (homeP[i] > 0 && awayP[i] > 0) {
      impacts[i] = Math.abs(homeIn[i] / homeP[i] - awayIn[i] / awayP[i]) * 100;
    }
  }

  // Sort scenarios by collective likelihood descending
  scenarios.sort((a, b) => b.prob - a.prob);

  return { pIn: pInTotal, pOut: 1 - pInTotal, seedCounts, impacts, relevantMask, scenarios };
}
