import { isFinal } from "../state/store.js";
import { fmtRecord } from "./format.js";

export function renderScenariosTable(
  els,
  { state, sim, games, tableTeamIdx, baseT, pageSize, samples },
) {
  const { filter } = state.ui;
  const matched = [];
  for (let s = 0; s < samples; s++) {
    const cl = sim.clinchedArr[s];
    if (filter === "ALL" || (filter === "IN" && cl === 1) || (filter === "OUT" && cl === 0)) {
      matched.push(s);
    }
  }

  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const page = Math.min(state.ui.page, pages - 1);
  const start = page * pageSize;
  const slice = matched.slice(start, start + pageSize);
  const share = (1 / samples) * 100;
  const hasLocks = games.some((g) => !isFinal(state, g.id) && state.locks[g.id] !== -1);

  els.pagePill.textContent = `${page + 1} / ${pages} (${matched.length.toLocaleString()})`;
  els.prevPage.disabled = page <= 0;
  els.nextPage.disabled = page >= pages - 1;

  els.scenarioRows.innerHTML = slice
    .map((s, i) => {
      const isIn = sim.clinchedArr[s] === 1;
      const seed = sim.seaSeedArr[s];
      const tOff = s * 16;
      const wOff = s * games.length;

      const recCells = tableTeamIdx
        .map(
          (ti, idx) =>
            `<td class="${idx === 0 ? "sea" : ""}">${fmtRecord(
              sim.wAll[tOff + ti],
              sim.lAll[tOff + ti],
              baseT[ti],
            )}</td>`,
        )
        .join("");

      const winners = games
        .map((g, gi) => {
          const code = sim.winnersAll[wOff + gi] ? g.home : g.away;
          if (isFinal(state, gi)) return `<span class="final-code" title="Final">${code}</span>`;
          return state.locks[gi] !== -1 ? `<span class="lock-star">${code}*</span>` : code;
        })
        .join(" ");

      return `<tr class="${hasLocks ? "locked-row" : ""}">
        <td>${start + i + 1}</td>
        <td style="color:${isIn ? "var(--green)" : "var(--red)"};font-weight:700">${isIn ? "IN" : "OUT"}</td>
        <td class="mono">${seed > 0 ? `#${seed}` : "—"}</td>
        <td>${share.toFixed(3)}%</td>
        <td class="mono">${sim.seaSlateArr[s]}/3</td>
        ${recCells}
        <td class="mono">${winners}</td>
      </tr>`;
    })
    .join("");

  return { matched, page, pages };
}
