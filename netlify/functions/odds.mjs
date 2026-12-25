export default async () => {
  const apiKey = Netlify.env.get("ODDS_API_KEY");
  if (!apiKey) return Response.json({ error: "Missing ODDS_API_KEY" }, { status: 500 });
  const url = "https://api.the-odds-api.com/v4/sports/americanfootball_nfl/odds?regions=us&markets=h2h,spreads&oddsFormat=american&apiKey=" + encodeURIComponent(apiKey);
  const res = await fetch(url);
  return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
};
