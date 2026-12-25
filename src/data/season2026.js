export const TEAMS = [
  "SF", "CHI", "DET", "MIN",
  "SEA", "CAR", "NYG", "LAR",
  "GB", "WAS", "DAL", "PHI",
  "TB", "ARI", "ATL", "NO",
];

export const T_IDX = Object.fromEntries(TEAMS.map((t, i) => [t, i]));
export const SEA_IDX = T_IDX.SEA;

export const DIV_OF = new Int8Array([
  0, 1, 1, 1, 0, 2, 3, 0, 1, 3, 3, 3, 2, 0, 2, 2,
]);

export const DIV_LIST = [
  ["SF", "SEA", "LAR", "ARI"].map((t) => T_IDX[t]),
  ["CHI", "DET", "MIN", "GB"].map((t) => T_IDX[t]),
  ["CAR", "TB", "ATL", "NO"].map((t) => T_IDX[t]),
  ["NYG", "WAS", "DAL", "PHI"].map((t) => T_IDX[t]),
];

const BASE_REC = {
  SF:  { w: 13, l: 1,  t: 0, c: 9 },
  CHI: { w: 11, l: 3,  t: 0, c: 7 },
  DET: { w: 11, l: 3,  t: 0, c: 7 },
  MIN: { w: 10, l: 4,  t: 0, c: 7 },
  SEA: { w: 9,  l: 5,  t: 0, c: 5 },
  CAR: { w: 8,  l: 6,  t: 0, c: 6 },
  NYG: { w: 8,  l: 5,  t: 1, c: 3 },
  LAR: { w: 8,  l: 6,  t: 0, c: 5 },
  GB:  { w: 8,  l: 6,  t: 0, c: 5 },
  WAS: { w: 6,  l: 7,  t: 1, c: 4 },
  DAL: { w: 5,  l: 9,  t: 0, c: 4 },
  PHI: { w: 4,  l: 10, t: 0, c: 3 },
  TB:  { w: 5,  l: 9,  t: 0, c: 4 },
  ARI: { w: 4,  l: 10, t: 0, c: 3 },
  ATL: { w: 4,  l: 10, t: 0, c: 3 },
  NO:  { w: 4,  l: 10, t: 0, c: 2 },
};

export const BASE_W = Int16Array.from(TEAMS, (t) => BASE_REC[t].w);
export const BASE_L = Int16Array.from(TEAMS, (t) => BASE_REC[t].l);
export const BASE_T = Int16Array.from(TEAMS, (t) => BASE_REC[t].t);
export const BASE_C = Int16Array.from(TEAMS, (t) => BASE_REC[t].c);

export const GAMES = [
  { id: 0,  wk: "W16", away: "LAR", home: "SEA", conf: true, homeProb: 0.695, spread: "SEA -4.5" },
  { id: 1,  wk: "W16", away: "GB",  home: "CHI", conf: true, homeProb: 0.688, spread: "CHI -4.5" },
  { id: 2,  wk: "W16", away: "WAS", home: "MIN", conf: true, homeProb: 0.700, spread: "MIN -7.0" },
  { id: 3,  wk: "W16", away: "NYG", home: "DET", conf: true, homeProb: 0.745, spread: "DET -6.5" },
  { id: 4,  wk: "W16", away: "SF",  home: "ARI", conf: true, homeProb: 0.720, spread: "SF -6.5" },
  { id: 5,  wk: "W16", away: "ATL", home: "CAR", conf: true, homeProb: 0.560, spread: "CAR -1.5" },
  { id: 6,  wk: "W16", away: "TB",  home: "NO",  conf: true, homeProb: 0.550, spread: "TB -2.0" },
  { id: 7,  wk: "W16", away: "PHI", home: "DAL", conf: true, homeProb: 0.520, spread: null },
  { id: 8,  wk: "W17", away: "SEA", home: "CAR", conf: true, homeProb: 0.560, spread: null },
  { id: 9,  wk: "W17", away: "DET", home: "CHI", conf: true, homeProb: 0.500, spread: null },
  { id: 10, wk: "W17", away: "LAR", home: "TB",  conf: true, homeProb: 0.540, spread: null },
  { id: 11, wk: "W17", away: "NYG", home: "DAL", conf: true, homeProb: 0.500, spread: null },
  { id: 12, wk: "W17", away: "SF",  home: "GB",  conf: true, homeProb: 0.580, spread: null },
  { id: 13, wk: "W17", away: "MIN", home: "PHI", conf: true, homeProb: 0.580, spread: null },
  { id: 14, wk: "W17", away: "WAS", home: "ATL", conf: true, homeProb: 0.520, spread: null },
  { id: 15, wk: "W17", away: "ARI", home: "NO",  conf: true, homeProb: 0.510, spread: null },
  { id: 16, wk: "W18", away: "SEA", home: "LAR", conf: true, homeProb: 0.500, spread: null },
  { id: 17, wk: "W18", away: "CHI", home: "MIN", conf: true, homeProb: 0.500, spread: null },
  { id: 18, wk: "W18", away: "DET", home: "GB",  conf: true, homeProb: 0.500, spread: null },
  { id: 19, wk: "W18", away: "PHI", home: "NYG", conf: true, homeProb: 0.520, spread: null },
  { id: 20, wk: "W18", away: "DAL", home: "WAS", conf: true, homeProb: 0.500, spread: null },
  { id: 21, wk: "W18", away: "CAR", home: "TB",  conf: true, homeProb: 0.510, spread: null },
  { id: 22, wk: "W18", away: "NO",  home: "ATL", conf: true, homeProb: 0.500, spread: null },
  { id: 23, wk: "W18", away: "ARI", home: "SF",  conf: true, homeProb: 0.300, spread: null },
].map((g) => ({
  ...g,
  aIdx: T_IDX[g.away],
  hIdx: T_IDX[g.home],
  isDiv: DIV_OF[T_IDX[g.away]] === DIV_OF[T_IDX[g.home]],
}));

export const SEA_GAMES = GAMES.filter((g) => g.aIdx === SEA_IDX || g.hIdx === SEA_IDX);
export const PIVOT_IDS = SEA_GAMES.map((g) => g.id);

export const TABLE_TEAM_CODES = ["SEA", "SF", "LAR", "DET", "CHI", "MIN", "CAR", "NYG", "GB"];
export const TABLE_TEAM_IDX = TABLE_TEAM_CODES.map((t) => T_IDX[t]);

export const TEAM_FULL_TO_CODE = {
  "Arizona Cardinals": "ARI",
  "Atlanta Falcons": "ATL",
  "Carolina Panthers": "CAR",
  "Chicago Bears": "CHI",
  "Dallas Cowboys": "DAL",
  "Detroit Lions": "DET",
  "Green Bay Packers": "GB",
  "Los Angeles Rams": "LAR",
  "Minnesota Vikings": "MIN",
  "New Orleans Saints": "NO",
  "New York Giants": "NYG",
  "Philadelphia Eagles": "PHI",
  "San Francisco 49ers": "SF",
  "Seattle Seahawks": "SEA",
  "Tampa Bay Buccaneers": "TB",
  "Washington Commanders": "WAS",
};

export const normCode = (code) => (code === "WSH" ? "WAS" : code);
