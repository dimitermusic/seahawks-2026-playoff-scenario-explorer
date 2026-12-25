import { getLock } from "../state/store.js";

export function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export const fmtRecord = (w, l, t) => (t ? `${w}-${l}-${t}` : `${w}-${l}`);

export function buildScenariosCsv({ matched, cols, state }) {
  const header = ["likelihood_pct", "result", "seed", ...cols.map(({ g }) => `${g.wk}_${g.away}@${g.home}`)];
  const lines = [header.join(",")];
  for (const sc of matched) {
    const winners = cols.map(({ g, pos }) => {
      const code = ((sc.mask >>> pos) & 1) === 1 ? g.home : g.away;
      return getLock(state, g.id) !== -1 ? `${code}*` : code;
    });
    lines.push([`${(sc.prob * 100).toFixed(4)}%`, sc.isIn ? "IN" : "OUT", sc.seed > 0 ? `#${sc.seed}` : "OUT", ...winners].join(","));
  }
  return lines.join("\n");
}

export function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
