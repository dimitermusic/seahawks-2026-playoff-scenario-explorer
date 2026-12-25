import { ODDS_API_KEY, PAGE_SIZE, RNG_SEED, SAMPLES, STORAGE_KEY } from "./config.js";
import {
  BASE_C,
  BASE_L,
  BASE_T,
  BASE_W,
  DIV_LIST,
  DIV_OF,
  GAMES,
  PIVOT_IDS,
  SEA_GAMES,
  SEA_IDX,
  TABLE_TEAM_CODES,
  TABLE_TEAM_IDX,
  TEAM_FULL_TO_CODE,
  normCode,
} from "./data/season2026.js";
import { fetchFinals } from "./services/finals.js";
import { fetchOdds } from "./services/odds.js";
import { createStore, effectiveProb, finalOf } from "./state/store.js";
import { renderClinchTree } from "./ui/clinchTree.js";
import { buildScenariosCsv, downloadCsv } from "./ui/format.js";
import { renderGamesList } from "./ui/gamesList.js";
import { renderScenariosTable } from "./ui/scenariosTable.js";
import { renderSummary } from "./ui/summary.js";

const $ = (id) => document.getElementById(id);

const els = {
  btnOdds: $("btnOdds"),
  btnFinals: $("btnFinals"),
  btnUndo: $("btnUndo"),
  btnRedo: $("btnRedo"),
  btnReset: $("btnReset"),
  btnClearFinals: $("btnClearFinals"),
  btnSortImpact: $("btnSortImpact"),
  syncPill: $("syncPill"),
  coveragePill: $("coveragePill"),
  kClinch: $("kClinch"),
  kClinchSub: $("kClinchSub"),
  kPaths: $("kPaths"),
  kOpen: $("kOpen"),
  kElim: $("kElim"),
  kElimSub: $("kElimSub"),
  kLine: $("kLine"),
  kLineMeta: $("kLineMeta"),
  seedBar: $("seedBar"),
  seedLegend: $("seedLegend"),
  gamesList: $("gamesList"),
  treeBox: $("treeBox"),
  outcomeFilter: $("outcomeFilter"),
  prevPage: $("prevPage"),
  nextPage: $("nextPage"),
  pagePill: $("pagePill"),
  exportCsv: $("exportCsv"),
  scenarioRows: $("scenarioRows"),
};

const GAMES_META = GAMES.map((g) => ({
  aIdx: g.aIdx,
  hIdx: g.hIdx,
  conf: g.conf,
  isDiv: g.isDiv,
}));

const store = createStore({ gameCount: GAMES.length, storageKey: STORAGE_KEY });
const worker = new Worker(new URL("./sim/worker.js", import.meta.url), { type: "module" });

let jobSeq = 0;
let latestSim = null;
let latestMatched = [];
let latestPage = 0;
let latestPages = 1;

function syncChrome(state) {
  els.btnUndo.disabled = !store.canUndo();
  els.btnRedo.disabled = !store.canRedo();
  els.outcomeFilter.value = state.ui.filter;
  els.btnSortImpact.textContent = state.ui.sortByImpact ? "Sort: Impact" : "Sort: Slate";
  els.btnSortImpact.classList.toggle("active", state.ui.sortByImpact);
}

function render(state, sim) {
  renderSummary(els, { state, sim, games: GAMES, seaGames: SEA_GAMES, samples: SAMPLES });
  renderGamesList(els.gamesList, { state, sim, games: GAMES });
  renderClinchTree(els.treeBox, {
    state,
    sim,
    games: GAMES,
    pivotIds: PIVOT_IDS,
    samples: SAMPLES,
    onLock: (id, val) => store.setLock(id, val),
  });
  const tableMeta = renderScenariosTable(els, {
    state,
    sim,
    games: GAMES,
    tableTeamIdx: TABLE_TEAM_IDX,
    baseT: BASE_T,
    pageSize: PAGE_SIZE,
    samples: SAMPLES,
  });
  latestMatched = tableMeta.matched;
  latestPage = tableMeta.page;
  latestPages = tableMeta.pages;
}

function scheduleSim(state) {
  const seq = ++jobSeq;
  els.syncPill.textContent = "Simulating...";
  worker.postMessage({
    seq,
    samples: SAMPLES,
    seed: RNG_SEED,
    finals: GAMES.map((g) => finalOf(state, g.id) ?? -1),
    locks: Array.from(state.locks),
    probs: GAMES.map((g) => effectiveProb(state, g)),
    baseW: Array.from(BASE_W),
    baseL: Array.from(BASE_L),
    baseT: Array.from(BASE_T),
    baseC: Array.from(BASE_C),
    divList: DIV_LIST,
    divOf: Array.from(DIV_OF),
    seaIdx: SEA_IDX,
    gamesMeta: GAMES_META,
  });
}

worker.onmessage = ({ data }) => {
  if (data.seq !== jobSeq) return;
  latestSim = data;
  els.syncPill.textContent = "Ready";
  render(store.getState(), latestSim);
};

store.subscribe((state, { needsSim }) => {
  syncChrome(state);
  if (needsSim) scheduleSim(state);
  else if (latestSim) render(state, latestSim);
});

async function runSync(btn, label, task, onData) {
  btn.disabled = true;
  els.syncPill.textContent = label;
  try {
    const items = await task();
    els.syncPill.textContent = onData(items);
  } catch (err) {
    els.syncPill.textContent = `Error (${err.message})`;
  } finally {
    btn.disabled = false;
  }
}

els.gamesList.onclick = (ev) => {
  const btn = ev.target.closest("button[data-id]");
  if (!btn || btn.disabled) return;
  store.setLock(Number(btn.dataset.id), Number(btn.dataset.v));
};

els.btnOdds.onclick = () =>
  runSync(
    els.btnOdds,
    "Syncing...",
    () => fetchOdds({ games: GAMES, teamMap: TEAM_FULL_TO_CODE, apiKey: ODDS_API_KEY }),
    (items) => {
      if (items.length) store.applyOdds(items);
      return `Synced ${items.length}`;
    },
  );

els.btnFinals.onclick = () =>
  runSync(
    els.btnFinals,
    "Checking finals...",
    () => fetchFinals({ games: GAMES, normCode }),
    (items) => {
      if (items.length) store.applyFinals(items);
      return `Finals ${items.length}`;
    },
  );

els.btnSortImpact.onclick = () => store.toggleSortByImpact();
els.btnReset.onclick = () => store.resetLocks();
els.btnClearFinals.onclick = () => store.clearFinals();
els.btnUndo.onclick = () => store.undo();
els.btnRedo.onclick = () => store.redo();
els.outcomeFilter.onchange = (e) => store.setFilter(e.target.value);
els.prevPage.onclick = () => store.setPage(Math.max(0, latestPage - 1));
els.nextPage.onclick = () => store.setPage(Math.min(latestPages - 1, latestPage + 1));

els.exportCsv.onclick = () => {
  if (!latestSim || !latestMatched.length) return;
  const csv = buildScenariosCsv({
    matched: latestMatched,
    sim: latestSim,
    state: store.getState(),
    games: GAMES,
    tableTeamIdx: TABLE_TEAM_IDX,
    tableTeamCodes: TABLE_TEAM_CODES,
    baseT: BASE_T,
    samples: SAMPLES,
  });
  downloadCsv("seahawks_2026_mc_scenarios.csv", csv);
};

store.load();
syncChrome(store.getState());
scheduleSim(store.getState());
