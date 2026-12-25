import { createTiebreakers, filterBest } from "./tiebreakers.js";

function createRng(seed) {
  let x = seed >>> 0;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17; x >>>= 0;
    x ^= x << 5; x >>>= 0;
    return (x >>> 0) / 4294967296;
  };
}

export function runSimulation({ samples, base, locks, probs, divList, divOf, seaIdx, gamesMeta, seed = 20261220 }) {
  const gLen = gamesMeta.length;
  const rand = createRng(seed);
  const seaMeta = [];
  for (let i = 0; i < gLen; i++) {
    if (gamesMeta[i].hIdx === seaIdx) seaMeta.push({ pos: i, winVal: 1 });
    else if (gamesMeta[i].aIdx === seaIdx) seaMeta.push({ pos: i, winVal: 0 });
  }

  const w = new Int16Array(16), l = new Int16Array(16), c = new Int16Array(16);
  const divW = new Int16Array(16), divG = new Int16Array(16);
  const wpct = new Float32Array(16);
  const h2hW = new Int16Array(256), h2hG = new Int16Array(256);

  const winnersAll = new Uint8Array(samples * gLen);
  const wAll = new Int16Array(samples * 16), lAll = new Int16Array(samples * 16);
  const clinchedArr = new Uint8Array(samples), seaSeedArr = new Uint8Array(samples), seaSlateArr = new Uint8Array(samples);
  const seedCounts = new Int32Array(8);
  const homeIn = new Int32Array(gLen), homeN = new Int32Array(gLen);
  const awayIn = new Int32Array(gLen), awayN = new Int32Array(gLen);
  let inCnt = 0;

  const { breakDivTie, breakConfTie } = createTiebreakers({
    divOf, h2hW, h2hG, divW, divG, c, wpct, oppMask: base.oppMask,
  });

  for (let s = 0; s < samples; s++) {
    w.set(base.w); l.set(base.l); c.set(base.c);
    divW.set(base.divW); divG.set(base.divG);
    h2hW.set(base.h2hW); h2hG.set(base.h2hG);

    const wOff = s * gLen, tOff = s * 16;
    for (let i = 0; i < gLen; i++) {
      const g = gamesMeta[i];
      const hw = locks[i] !== -1 ? locks[i] === 1 : rand() < probs[i];
      winnersAll[wOff + i] = hw ? 1 : 0;
      const win = hw ? g.hIdx : g.aIdx, lose = hw ? g.aIdx : g.hIdx;
      if (w[win] + l[win] + base.t[win] < 17) w[win]++;
      if (w[lose] + l[lose] + base.t[lose] < 17) l[lose]++;
      if (g.conf) c[win]++;
      h2hW[win * 16 + lose]++; h2hG[win * 16 + lose]++; h2hG[lose * 16 + win]++;
      if (g.isDiv) { divW[win]++; divG[win]++; divG[lose]++; }
    }

    for (let t = 0; t < 16; t++) {
      const gp = w[t] + l[t] + base.t[t];
      wpct[t] = gp > 0 ? (w[t] + 0.5 * base.t[t]) / gp : 0;
    }
    wAll.set(w, tOff); lAll.set(l, tOff);

    const champs = [];
    for (let d = 0; d < 4; d++) {
      const best = filterBest(divList[d], (t) => wpct[t]);
      champs.push(best.length === 1 ? best[0] : breakDivTie(best));
    }

    const champPool = champs.slice();
    let seaSeed = 0;
    for (let seedNum = 1; seedNum <= 4; seedNum++) {
      const top = filterBest(champPool, (t) => wpct[t]);
      const winner = top.length === 1 ? top[0] : breakConfTie(top, false);
      if (winner === seaIdx) seaSeed = seedNum;
      champPool.splice(champPool.indexOf(winner), 1);
    }

    if (seaSeed === 0) {
      const champSet = new Set(champs);
      const wcPool = [];
      for (let t = 0; t < 16; t++) if (!champSet.has(t)) wcPool.push(t);
      for (let seedNum = 5; seedNum <= 7; seedNum++) {
        const top = filterBest(wcPool, (t) => wpct[t]);
        const winner = top.length === 1 ? top[0] : breakConfTie(top, true);
        if (winner === seaIdx) { seaSeed = seedNum; break; }
        wcPool.splice(wcPool.indexOf(winner), 1);
      }
    }

    const clinched = seaSeed > 0 ? 1 : 0;
    clinchedArr[s] = clinched; seaSeedArr[s] = seaSeed; seedCounts[seaSeed]++;
    let seaWins = 0;
    for (let k = 0; k < seaMeta.length; k++)
      if (winnersAll[wOff + seaMeta[k].pos] === seaMeta[k].winVal) seaWins++;
    seaSlateArr[s] = seaWins;
    inCnt += clinched;

    for (let i = 0; i < gLen; i++) {
      if (winnersAll[wOff + i]) { homeN[i]++; homeIn[i] += clinched; }
      else { awayN[i]++; awayIn[i] += clinched; }
    }
  }

  const impacts = new Float32Array(gLen);
  for (let i = 0; i < gLen; i++) {
    impacts[i] = locks[i] !== -1 || !homeN[i] || !awayN[i]
      ? 0 : Math.abs(homeIn[i] / homeN[i] - awayIn[i] / awayN[i]) * 100;
  }

  return { inCnt, outCnt: samples - inCnt, seedCounts, impacts, winnersAll, wAll, lAll, clinchedArr, seaSeedArr, seaSlateArr };
}
