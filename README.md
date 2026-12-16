# minimahjong
playing online mahjong with ma friends

Hong Kong–style mahjong on a 3D table. Create a room, send the invite link, and bots fill any empty seats.

**Play it at [dayobamgbelu.com](https://dayobamgbelu.com).**

```
shared/   game engine: tiles, win detection, faan scoring, bot AI, network protocol (pure TS, unit tested)
party/    PartyServer on Cloudflare Workers: one authoritative room (Durable Object) per game, runs the engine, bots and timers
app/      Vite + React + three.js (react-three-fiber) frontend
```

The server deals and keeps every hand; each player is only ever sent their own tiles.

## Run locally

```sh
pnpm install
pnpm dev        # game server (wrangler) on :1999 + Vite on :5173
pnpm test       # engine tests, incl. ~100 all-bot hands
```

Open http://localhost:5173, create a room, and open the invite link in another tab (or on your phone on the same Wi-Fi, using your computer's IP) to play as a second person.

## Deploy

**1. Game server (Cloudflare Workers, free plan is enough):**

```sh
cd party
npx wrangler login      # one-time, opens a browser to sign in to Cloudflare
npx wrangler deploy
```

It prints a host like `mini-mahjong.<your-subdomain>.workers.dev`.

**2. Website (Vercel):**

1. Import this repo in Vercel and set **Root Directory** to `app` (framework: Vite).
2. Add an environment variable `VITE_PARTYKIT_HOST` = the Workers host from step 1 (no `https://`).
3. Deploy, then optionally add a custom domain such as `mahjong.yoursite.com` under Settings → Domains.

## Rules in this version

- 144 tiles with flowers and seasons. Chow (next player only), pung, kong (exposed, concealed, added). Added kongs can be robbed.
- Claim priority is win > pung/kong > chow. When two players can win on the same discard, the one next in turn order takes it.
- Minimum faan is set in the lobby (default 3). Scoring patterns:
  - All chows, all pungs
  - Mixed/pure one suit
  - Dragons, seat/prevailing wind
  - Small three dragons, small four winds
  - Seven pairs
  - Flowers and no flowers
  - Self-draw, concealed hand
  - Last tile, win after kong, robbing the kong
- Limit hands (13 faan):
  - Thirteen orphans, great three dragons, great four winds
  - All honors, all terminals
  - Four concealed pungs, four kongs, nine gates
  - Heavenly and earthly hands
- Payout: base = 2^faan (capped at 2^10). Self-draw: all three pay the base. Win off a discard: the discarder pays double.
- The dealer stays on a dealer win or a draw.
- Timers: 60s per turn (then auto-play), 10s to claim (then pass). Disconnected players are played by a bot until they reconnect.

## Credits

- Tile faces: [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles) (CC0).
- Flowers, seasons and the white dragon are drawn in-app.
- Sounds are synthesized with WebAudio.
