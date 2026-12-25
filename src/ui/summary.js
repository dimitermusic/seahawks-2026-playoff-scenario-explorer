import { getGameLine } from "../state/store.js";
import { fmtRecord } from "./format.js";

const SEED_META = [
  { s: 1, label: "#1", color: "#22c55e" }, { s: 2, label: "#2", color: "#4ade80" },
  { s: 3, label: "#3", color: "#69be28" }, { s: 4, label: "#4", color: "#a3e635" },
  { s: 5, label: "#5", color: "#38bdf8" }, { s: 6, label: "#6", color: "#0ea5e9" },
  { s: 7, label: "#7", color: "#f59e0b" }, { s: 0, label: "OUT", color: "#ef4444" },
];

export function renderSummary(els, { state, sim, base, seaGames, seaIdx, samples }) {
  const rec = fmtRecord(base.w[seaIdx], base.l[seaIdx], base.t[seaIdx]);
  const left = seaGames.length;
  els.subHeader.textContent = left
    ? `SEA ${rec} · ${left} Seahawks game${left === 1 ? "" : "s"} left`
    : `SEA ${rec} · Season complete`;

  const pIn = (sim.inCnt / samples) * 100;
  const pOut = (sim.outCnt / samples) * 100;
  const divCnt = sim.seedCounts[1] + sim.seedCounts[2] + sim.seedCounts[3] + sim.seedCounts[4];
  const wcCnt = sim.seedCounts[5] + sim.seedCounts[6] + sim.seedCounts[7];

  els.kClinch.textContent = `${pIn.toFixed(1)}%`;
  els.kClinchSub.textContent = `Miss playoffs: ${pOut.toFixed(1)}%`;
  els.kDiv.textContent = `${((divCnt / samples) * 100).toFixed(1)}%`;
  els.kWc.textContent = `${((wcCnt / samples) * 100).toFixed(1)}%`;

  const nextSea = seaGames[0];
  els.kLine.textContent = nextSea ? getGameLine(state, nextSea) : "Done";
  els.kLineMeta.textContent = nextSea ? `${nextSea.wk} · ${nextSea.away} @ ${nextSea.home}` : "No SEA games left";

  els.seedBar.innerHTML = SEED_META.map((m) => {
    const pct = (sim.seedCounts[m.s] / samples) * 100;
    return pct > 0 ? `<div class="seed-seg" style="width:${pct.toFixed(2)}%;background:${m.color}" title="${m.label}: ${pct.toFixed(1)}%">${pct >= 5 ? `${m.label} ${pct.toFixed(1)}%` : ""}</div>` : "";
  }).join("");

  els.seedLegend.innerHTML = SEED_META.map((m) => {
    const pct = (sim.seedCounts[m.s] / samples) * 100;
    return `<span><i class="dot" style="background:${m.color}"></i>${m.label}: <strong>${pct.toFixed(1)}%</strong></span>`;
  }).join("");
}
