import { HISTORY_LIMIT } from "../config.js";

export const getLock = (state, id) =>
  state.locks[id] === 0 || state.locks[id] === 1 ? state.locks[id] : -1;

export const effectiveProb = (state, game) =>
  typeof state.odds[game.id]?.homeProb === "number" ? state.odds[game.id].homeProb : game.homeProb;

export function getGameLine(state, game) {
  const sp = state.odds[game.id]?.homeSpread;
  if (typeof sp === "number") return `${game.home} ${sp > 0 ? `+${sp}` : sp}`;
  return game.spread || "TBD";
}

export function getCounts(state, games) {
  let locked = 0, spreads = 0, tbds = 0;
  for (const g of games) {
    if (getLock(state, g.id) !== -1) locked++;
    if (typeof state.odds[g.id]?.homeSpread === "number" || g.spread) spreads++;
    else tbds++;
  }
  return { open: games.length - locked, locked, spreads, tbds };
}

// Folds completed games into base standings/tiebreakers and returns only remaining games
export function deriveSlate(allGames, baseRec, done) {
  const w = Int16Array.from(baseRec.w), l = Int16Array.from(baseRec.l);
  const t = Int16Array.from(baseRec.t), c = Int16Array.from(baseRec.c);
  const divW = new Int16Array(16), divG = new Int16Array(16);
  const h2hW = new Int16Array(256), h2hG = new Int16Array(256);
  const oppMask = new Uint16Array(16);
  const games = [];

  for (const g of allGames) {
    oppMask[g.aIdx] |= 1 << g.hIdx;
    oppMask[g.hIdx] |= 1 << g.aIdx;
    const fin = done[g.id];
    if (fin === 0 || fin === 1) {
      const hw = fin === 1;
      const win = hw ? g.hIdx : g.aIdx, lose = hw ? g.aIdx : g.hIdx;
      if (w[win] + l[win] + t[win] < 17) w[win]++;
      if (w[lose] + l[lose] + t[lose] < 17) l[lose]++;
      if (g.conf) c[win]++;
      h2hW[win * 16 + lose]++; h2hG[win * 16 + lose]++; h2hG[lose * 16 + win]++;
      if (g.isDiv) { divW[win]++; divG[win]++; divG[lose]++; }
    } else {
      games.push(g);
    }
  }
  return { base: { w, l, t, c, divW, divG, h2hW, h2hG, oppMask }, games };
}

export function createStore({ storageKey }) {
  const state = {
    done: {},  // persisted real-world results folded into baseline; never shown in UI
    odds: {},
    locks: {}, // hypothetical picks keyed by game.id
    ui: { filter: "ALL", page: 0, sortByImpact: false },
  };
  let past = [], future = [];
  const listeners = new Set();

  const persist = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        done: state.done, odds: state.odds, locks: state.locks, ui: state.ui,
        past: past.slice(-HISTORY_LIMIT), future: future.slice(-HISTORY_LIMIT),
      }));
    } catch (_) {}
  };
  const emit = (needsSim) => { persist(); for (const fn of listeners) fn(state, { needsSim }); };

  return {
    getState: () => state,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    load() {
      try {
        const p = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (!p) return;
        if (p.done && typeof p.done === "object") state.done = p.done;
        if (p.odds && typeof p.odds === "object") state.odds = p.odds;
        if (p.locks && typeof p.locks === "object") state.locks = p.locks;
        for (const id of Object.keys(state.done)) { delete state.locks[id]; delete state.odds[id]; }
        if (p.ui) {
          if (["ALL", "IN", "OUT"].includes(p.ui.filter)) state.ui.filter = p.ui.filter;
          if (Number.isInteger(p.ui.page) && p.ui.page >= 0) state.ui.page = p.ui.page;
          if (typeof p.ui.sortByImpact === "boolean") state.ui.sortByImpact = p.ui.sortByImpact;
        }
        past = Array.isArray(p.past) ? p.past.slice(-HISTORY_LIMIT) : [];
        future = Array.isArray(p.future) ? p.future.slice(-HISTORY_LIMIT) : [];
      } catch (_) {}
    },

    setLock(id, value) {
      if (id in state.done) return false;
      const cur = getLock(state, id);
      const next = value === 0 || value === 1 ? value : -1;
      if (cur === next) return false;
      past.push({ ...state.locks });
      if (past.length > HISTORY_LIMIT) past = past.slice(-HISTORY_LIMIT);
      future = [];
      if (next === -1) delete state.locks[id];
      else state.locks[id] = next;
      state.ui.page = 0;
      emit(true);
      return true;
    },

    resetLocks() {
      if (!Object.keys(state.locks).length) return false;
      past.push({ ...state.locks });
      future = [];
      state.locks = {};
      state.ui.page = 0;
      emit(true);
      return true;
    },

    applyFinals(staged) {
      let changed = false;
      for (const s of staged) {
        if (s.id in state.done) continue;
        state.done[s.id] = s.winner;
        delete state.locks[s.id];
        delete state.odds[s.id];
        for (const snap of past) delete snap[s.id];
        for (const snap of future) delete snap[s.id];
        changed = true;
      }
      if (changed) { state.ui.page = 0; emit(true); }
      return changed;
    },

    applyOdds(staged) {
      let changed = false;
      for (const s of staged) {
        if (s.id in state.done) continue;
        const prev = state.odds[s.id];
        if (prev && Math.abs(prev.homeProb - s.homeProb) < 1e-6 && prev.homeSpread === s.homeSpread) continue;
        state.odds[s.id] = { homeProb: s.homeProb, homeSpread: s.homeSpread, observedAt: s.observedAt };
        changed = true;
      }
      if (changed) emit(true);
      return changed;
    },

    undo() {
      if (!past.length) return false;
      future.push({ ...state.locks });
      state.locks = past.pop();
      for (const id of Object.keys(state.done)) delete state.locks[id];
      emit(true);
      return true;
    },

    redo() {
      if (!future.length) return false;
      past.push({ ...state.locks });
      state.locks = future.pop();
      for (const id of Object.keys(state.done)) delete state.locks[id];
      emit(true);
      return true;
    },

    setFilter(filter) { if (state.ui.filter !== filter) { state.ui.filter = filter; state.ui.page = 0; emit(false); } },
    setPage(page) { const n = Math.max(0, page); if (state.ui.page !== n) { state.ui.page = n; emit(false); } },
    toggleSortByImpact() { state.ui.sortByImpact = !state.ui.sortByImpact; emit(false); },
  };
}
