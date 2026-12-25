import { getGameLine } from "../state/store.js";
import { fmtRecord } from "./format.js";

const SEED_META = [
  { s: 1, label: "#1", color: "#22c55e" }, { s: 2, label: "#2", color: "#4ade80" },
  { s: 3, label: "#3", color: "#69be28" }, { s: 4, label: "#4", color: "#a3e635" },
  { s: 5, label: "#5", color: "#38bdf8" }, { s: 6, label: "#6", color: "#0ea5e9" },
  { s: 7, label: "#7", color: "#f59e0b" }, { s: 0, label: "OUT", color: "#ef4444" },
];

export function renderSummary(els, { state, sim, base, seaGames, seaIdx, relevantCount }) {
  const rec = fmtRecord(base.w[seaIdx], base.l[seaIdx], base.t[seaIdx]);
  els.subHeader.textContent = seaGames.length
    ? `SEA ${rec} · ${seaGames.length} Seahawks game${seaGames.length === 1 ? "" : "s"} left`
    : `SEA ${rec} · Season complete`;

  const pIn = sim.pIn * 100;
  els.kClinch.textContent = `${pIn.toFixed(1)}%`;
  els.kClinch.style.color = pIn <= 0.0001 ? "var(--red)" : pIn >= 99.9999 ? "var(--green)" : "var(--text)";
  els.kClinchSub.textContent = pIn <= 0.0001 ? "Mathematically eliminated"
    : pIn >= 99.9999 ? "Mathematically clinched"
    : `Miss playoffs: ${(sim.pOut * 100).toFixed(1)}%`;

  els.kRelevant.textContent = `${relevantCount}`;
  const top = sim.scenarios[0];
  els.kTopProb.textContent = top ? `${(top.prob * 100).toFixed(2)}%` : "—";
  els.kTopRes.textContent = top ? (top.isIn ? `IN (#${top.seed})` : "OUT") : "—";

  const nextSea = seaGames[0];
  els.kLine.textContent = nextSea ? getGameLine(state, nextSea) : "Done";
  els.kLineMeta.textContent = nextSea
    ? [nextSea.when || nextSea.wk, nextSea.net, `${nextSea.away} @ ${nextSea.home}`].filter(Boolean).join(" · ")
    : "No SEA games left";

  els.seedBar.innerHTML = SEED_META.map((m) => {
    const pct = sim.seedCounts[m.s] * 100;
    return pct > 0.05 ? `<div class="seed-seg" style="width:${pct.toFixed(2)}%;background:${m.color}" title="${m.label}: ${pct.toFixed(1)}%">${pct >= 5 ? `${m.label} ${pct.toFixed(1)}%` : ""}</div>` : "";
  }).join("");

  els.seedLegend.innerHTML = SEED_META.map((m) => {
    const pct = sim.seedCounts[m.s] * 100;
    return `<span><i class="dot" style="background:${m.color}"></i>${m.label}: <strong>${pct.toFixed(1)}%</strong></span>`;
  }).join("");
}
