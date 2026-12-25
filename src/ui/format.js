import { isFinal } from "../state/store.js";

export function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const fmtRecord = (w, l, t) => (t ? `${w}-${l}-${t}` : `${w}-${l}`);

export function buildScenariosCsv({
  matched,
  sim,
  state,
  games,
  tableTeamIdx,
  tableTeamCodes,
  baseT,
  samples,
}) {
  const header = `rank,status,seed,share,sea_slate,${tableTeamCodes.join(",")},winners`;
  const lines = [header];
  const share = ((1 / samples) * 100).toFixed(4);

  matched.forEach((s, i) => {
    const tOff = s * 16;
    const wOff = s * games.length;
    const recs = tableTeamIdx
      .map((ti) => fmtRecord(sim.wAll[tOff + ti], sim.lAll[tOff + ti], baseT[ti]))
      .join(",");
    const winners = games
      .map((g, gi) => {
        const code = sim.winnersAll[wOff + gi] ? g.home : g.away;
        return !isFinal(state, gi) && state.locks[gi] !== -1 ? `${code}*` : code;
      })
      .join(" ");
    const seed = sim.seaSeedArr[s];
    lines.push(
      `${i + 1},${sim.clinchedArr[s] ? "IN" : "OUT"},${seed > 0 ? `#${seed}` : "OUT"},${share}%,${sim.seaSlateArr[s]}/3,${recs},"${winners}"`,
    );
  });

  return lines.join("\n");
}

export function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
