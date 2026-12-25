const ESPN_SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";

export async function fetchFinals({ games, normCode }) {
  const res = await fetch(ESPN_SCOREBOARD_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const data = await res.json();
  const staged = [];
  const observedAt = Date.now();

  for (const ev of data?.events || []) {
    const comp = ev?.competitions?.[0];
    if (!comp?.status?.type?.completed) continue;

    const h = comp.competitors?.find((c) => c.homeAway === "home");
    const a = comp.competitors?.find((c) => c.homeAway === "away");
    const g = games.find(
      (x) =>
        x.home === normCode(h?.team?.abbreviation) &&
        x.away === normCode(a?.team?.abbreviation),
    );
    if (!g) continue;

    const hs = Number(h.score);
    const as = Number(a.score);
    if (Number.isFinite(hs) && Number.isFinite(as) && hs !== as) {
      staged.push({ id: g.id, winner: hs > as ? 1 : 0, observedAt });
    }
  }
  return staged;
}
