const BOOK_PRIORITY = ["draftkings", "fanduel", "betmgm", "caesars"];

const americanToProb = (o) => (o < 0 ? -o / (-o + 100) : 100 / (o + 100));

function deVig(awayOdds, homeOdds) {
  const pa = americanToProb(awayOdds);
  const ph = americanToProb(homeOdds);
  return Number.isFinite(pa) && Number.isFinite(ph) && pa + ph > 0 ? ph / (pa + ph) : null;
}

function pickBook(books = []) {
  for (const key of BOOK_PRIORITY) {
    const match = books.find((b) => b.key === key);
    if (match) return match;
  }
  return books[0] || null;
}

export async function fetchOdds({ games, teamMap, apiKey }) {
  const url =
    `https://api.the-odds-api.com/v4/sports/americanfootball_nfl/odds` +
    `?regions=us&markets=h2h,spreads&oddsFormat=american&apiKey=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const data = await res.json();
  const staged = [];
  const observedAt = Date.now();

  for (const ev of Array.isArray(data) ? data : []) {
    const h = teamMap[ev.home_team];
    const a = teamMap[ev.away_team];
    const g = games.find((x) => x.home === h && x.away === a);
    if (!g) continue;

    const book = pickBook(ev.bookmakers);
    const h2h = book?.markets?.find((m) => m.key === "h2h")?.outcomes;
    const oh = h2h?.find((o) => o.name === ev.home_team);
    const oa = h2h?.find((o) => o.name === ev.away_team);
    if (!oh || !oa) continue;

    const homeProb = deVig(oa.price, oh.price);
    if (homeProb === null) continue;

    const sh = book?.markets
      ?.find((m) => m.key === "spreads")
      ?.outcomes?.find((o) => o.name === ev.home_team);

    staged.push({
      id: g.id,
      homeProb,
      homeSpread: typeof sh?.point === "number" ? sh.point : null,
      observedAt,
    });
  }
  return staged;
}
