import { getLock } from "../state/store.js";

export function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const fmtRecord = (w, l, t) => (t ? `${w}-${l}-${t}` : `${w}-${l}`);

export function buildScenariosCsv({ matched, sim, state, games, seaCount, tableTeamIdx, tableTeamCodes, baseT }) {
  const lines = [`result,seed,sea_left,${tableTeamCodes.join(",")},all_winners`];
  matched.forEach((s) => {
    const tOff = s * 16, wOff = s * games.length;
    const recs = tableTeamIdx.map((ti) => fmtRecord(sim.wAll[tOff + ti], sim.lAll[tOff + ti], baseT[ti])).join(",");
    const winners = games.map((g, gi) => {
      const code = sim.winnersAll[wOff + gi] ? g.home : g.away;
      return getLock(state, g.id) !== -1 ? `${code}*` : code;
    }).join(" ");
    const seed = sim.seaSeedArr[s];
    const wins = sim.seaSlateArr[s];
    const seaLeft = seaCount ? `${wins}-${seaCount - wins}` : "0-0";
    lines.push(`${sim.clinchedArr[s] ? "IN" : "OUT"},${seed > 0 ? `#${seed}` : "OUT"},${seaLeft},${recs},"${winners}"`);
  });
  return lines.join("\n");
}

export function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
