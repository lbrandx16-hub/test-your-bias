# Test Your Biases

**A behavioral investment game.** You manage a simulated €100M fund through five market phases: a rally, a crash, a partial recovery, a quiet year and a final year. In every phase you see what happened in the markets, face a new situation and decide. At the end you get your investment performance and a profile of six decision patterns from behavioral finance: **home bias, herding, loss aversion, disposition effect, anchoring and overconfidence.**

> Simulated money only. **Not investment advice.** Nothing you enter is stored. All companies in the game are fictional.

- **Live version:** _add the Vercel link here after deploying (see "Deploy on Vercel")_
- **Who it is for:** finance students and anyone who wants to see their own decision patterns in a safe setting; lecturers who want a classroom exercise on behavioral finance and on how such patterns are measured.
- **Built for:** the Meta Science course (University of Innsbruck, winter semester 2026/27), Project #2 "Finance AI tool and/or simulation".

---

## Run it in under 5 minutes

1. Download the repository (green "Code" button, then "Download ZIP") and unzip it, or `git clone` it.
2. **Double-click `index.html`.** The game opens in your browser. No installation, no build step, no server, no internet connection needed.
3. Optional: run the tests with [Node.js](https://nodejs.org) 18 or newer:

   ```bash
   node tests/run-tests.js            # 27 verification cases + 20 property tests
   node tests/run-tests.js --markdown # also prints the verification table
   node tests/replay.js tests/fixtures/sample-session.json
   ```

4. Optional UI test in a simulated browser: `npm install --no-save jsdom` and then `npm run test:ui` (jsdom 31 needs Node.js 22.22 or newer).

To reproduce one of my sessions, open `index.html?seed=12345&home=AT` (any seed from 1 to 2147483647, any home-market code from the table below), or enter the seed under "Advanced: scenario seed" on the start screen.

---

## How the game works

| Step | What happens | Decision | Pattern measured |
|---|---|---|---|
| Start | Optional pseudonym, home market (17 countries), optional seed | | |
| Introduction | Return, volatility and drawdown; the asset classes; the rules (skippable) | | |
| Phase 1: Build your portfolio | Historical figures for every asset class are shown | Split €100M across 7 asset classes (6 for US players) | Home bias |
| Phase 2: The market rally | One asset rallied and "everyone is buying it" | Keep or change the allocation | Herding |
| Phase 3: The market crash | Six coin-flip "recovery trades" (win 6%, lose 2% to 7% of the fund) | Accept or reject each trade; keep or change the allocation | Loss aversion |
| Phase 4: Winners and losers | A client needs €10M from a single-stock account: 3 winners, 3 losers, same outlook | Sell at least two positions; keep or change the fund allocation | Disposition effect |
| Phase 5: The final decision | A fictional company re-lists; a historical price is shown (high or low, set by the seed) | Maximum bid per share, amount to invest; keep or change the allocation | Anchoring |
| Before your results | 1,000 simulated random-allocation managers faced the same markets | Expected rank among them, expected final value | Overconfidence (overplacement) |
| Results | Performance vs a 1/N reference, decision profile, what happened next, replay data | | |

The five asset rows of equities are shown in a seed-dependent order, so the home market is not always the first row. In phases 2 to 5 the player must actively choose "keep" or "change": neither option is preselected. Inputs that could act as anchors (for example the bid field) have no numeric placeholder.

---

## How each pattern is measured

The raw measures follow published definitions. Turning them into 0 to 100 "pattern strength" scores for the chart is a design choice of this tool (constants at the top of `js/scoring.js`).

| Pattern | Raw measure (code: `js/scoring.js`) | Source of the measure | Score 0 to 100 |
|---|---|---|---|
| Home bias | Equity home bias `EHB = 1 - (1 - h) / (1 - m)`, h = home share of the player's stocks, m = the country's weight in the MSCI ACWI IMI | Coeurdacier & Rey (2013), eq. (1) | `EHB x 100`, limited to 0 to 100; not measurable without stocks |
| Herding | Active change (percentage points) of the weight of the asset "everyone is buying", against its weight after the rally | Bikhchandani, Hirshleifer & Welch (1992) for the concept | `pp / 20 x 100`, limited to 0 to 100 |
| Loss aversion | Six 50/50 lotteries, gain 6, loss 2 to 7. Accepting loss L implies lambda <= 6/L, rejecting implies lambda > 6/L | Lottery task of Gaechter, Johnson & Herrmann (2022); Kahneman & Tversky (1979) | `(lambda - 1) / (3 - 1) x 100`, limited to 0 to 100 (lambda = midpoint of the implied interval) |
| Disposition effect | `DE = PGR - PLR`, proportion of gains realized minus proportion of losses realized | Odean (1998); Shefrin & Statman (1985) | `DE x 100`, limited to 0 to 100 |
| Anchoring | Anchoring index `AI = (bid - V) / (anchor - V)`, V = earnings per share x middle of the peer multiple range = 4.00 x 15 = 60.00 | Tversky & Kahneman (1974); George & Hwang (2004) for price anchors | `AI x 100`, limited to 0 to 100 |
| Overconfidence | Overplacement = expected percentile minus actual percentile among 1,000 random-allocation managers (overestimation of the final value is shown as extra information) | Moore & Healy (2008); Fama & French (2010) on luck vs skill | `overplacement / 50 x 100`, limited to 0 to 100 |

On the results screen every pattern shows the player's own numbers inside the formula, how to read the value, its limits and the literature.

### Literature (DOI or stable link)

- Benartzi, S., & Thaler, R. H. (1995). Myopic loss aversion and the equity premium puzzle. *Quarterly Journal of Economics, 110*(1), 73-92. https://ideas.repec.org/a/oup/qjecon/v110y1995i1p73-92..html
- Bikhchandani, S., Hirshleifer, D., & Welch, I. (1992). A theory of fads, fashion, custom, and cultural change as informational cascades. *Journal of Political Economy, 100*(5), 992-1026. https://doi.org/10.1086/261849
- Coeurdacier, N., & Rey, H. (2013). Home bias in open economy financial macroeconomics. *Journal of Economic Literature, 51*(1), 63-115. https://doi.org/10.1257/jel.51.1.63
- DeMiguel, V., Garlappi, L., & Uppal, R. (2009). Optimal versus naive diversification: How inefficient is the 1/N portfolio strategy? *Review of Financial Studies, 22*(5), 1915-1953. https://doi.org/10.1093/rfs/hhm075
- Fama, E. F., & French, K. R. (2010). Luck versus skill in the cross-section of mutual fund returns. *Journal of Finance, 65*(5), 1915-1947. https://doi.org/10.1111/j.1540-6261.2010.01598.x
- French, K. R., & Poterba, J. M. (1991). Investor diversification and international equity markets. *American Economic Review, 81*(2), 222-226. https://www.jstor.org/stable/2006858
- Gaechter, S., Johnson, E. J., & Herrmann, A. (2022). Individual-level loss aversion in riskless and risky choices. *Theory and Decision, 92*, 599-624. https://doi.org/10.1007/s11238-021-09839-8
- George, T. J., & Hwang, C.-Y. (2004). The 52-week high and momentum investing. *Journal of Finance, 59*(5), 2145-2176. https://doi.org/10.1111/j.1540-6261.2004.00695.x
- Kahneman, D., & Tversky, A. (1979). Prospect theory: An analysis of decision under risk. *Econometrica, 47*(2), 263-291. https://www.jstor.org/stable/1914185
- Moore, D. A., & Healy, P. J. (2008). The trouble with overconfidence. *Psychological Review, 115*(2), 502-517. https://doi.org/10.1037/0033-295X.115.2.502
- Odean, T. (1998). Are investors reluctant to realize their losses? *Journal of Finance, 53*(5), 1775-1798. https://doi.org/10.1111/0022-1082.00072
- Shefrin, H., & Statman, M. (1985). The disposition to sell winners too early and ride losers too long: Theory and evidence. *Journal of Finance, 40*(3), 777-790. https://doi.org/10.1111/j.1540-6261.1985.tb05002.x
- Tversky, A., & Kahneman, D. (1974). Judgment under uncertainty: Heuristics and biases. *Science, 185*(4157), 1124-1131. https://doi.org/10.1126/science.185.4157.1124

---

## The scenario model (stylized, not data)

The market returns of the five periods are **design parameters made up for this game**. They are shaped like past market episodes but are neither historical data nor forecasts. The game says so on every market-update screen.

Base returns per period (`BASE` in `js/scenario.js`):

| Period | US | Europe | EM | Bonds | Gold | Bitcoin |
|---|---:|---:|---:|---:|---:|---:|
| Market rally | +24% | +14% | +16% | -1% | +4% | +85% |
| Market crash | -32% | -35% | -38% | +5% | +6% | -60% |
| Partial recovery | +18% | +15% | +22% | +2% | -3% | +40% |
| Sideways year | +5% | +3% | -2% | +1% | +7% | -15% |
| Final year | +9% | +8% | +7% | +3% | +2% | +25% |

- **Noise:** each return gets seeded noise with a standard deviation of 15% of the asset's historical volatility (for example 0.15 x 15.70% = 2.36 percentage points for European stocks). The normal draw is approximated by the sum of 12 uniform numbers minus 6 (Irwin-Hall), which uses only additions and is therefore bit-identical in every JavaScript engine.
- **Home market:** follows the path of its region, scaled by its volatility relative to the region: `base(region) x vol(country) / vol(region)`. Regions: EU (Europe path), EM (emerging-markets path; MSCI classifies Poland as EM), NA (Canada: US path), APAC (Japan, Australia: average of the US and Europe paths), US (the home market is the US class).
- **Floor:** no asset loses more than 90% in one period.
- **Mechanics:** values in € million; `value_new = value_old x (1 + return)`; changing the allocation costs nothing (no fees, taxes or spreads); recovery-trade profits and losses are booked before the new allocation; the re-listing investment is taken from the fund and added back after the final year; the single-stock client account is separate from the fund.
- **Comparisons:** the 1/N reference holds equal weights in all classes and never trades (DeMiguel et al., 2009). The 1,000 random managers draw weights uniformly from all possible allocations (sorted uniform cut points, which is a Dirichlet(1, ..., 1) distribution) and never trade.

## Determinism and replay

- The tool calls `Math.random()` exactly once: to pick a new seed when the player leaves the seed field empty. Every other random number comes from the seed (`js/rng.js`: mulberry32 generator, independent streams per scenario part via an FNV-1a hash). The tool never calls an AI model.
- Same seed + same home market + same decisions = exactly the same numbers. The results screen shows the seed and offers "Replay this scenario" and "Download session file (JSON)".
- `node tests/replay.js <file>` rebuilds the scenario, re-runs the stored decisions and checks every stored result. `tests/fixtures/sample-session.json` was downloaded from a game played in Chrome and replays exactly in Node.js.

---

## Data sources

All historical figures are in EUR and were accessed on **30 December 2026**. Curvo Backtest computes them from monthly data: return p.a. = compound annual growth rate, volatility = annualised standard deviation of monthly returns, maximum drawdown = largest peak-to-low fall. The values change every month; re-check the pages before relying on them. To recompute a figure independently, download the monthly values with the "CSV" button on a Curvo page and run `node tests/stats-from-csv.js <file.csv>`.

The data live in `js/data.js` (not in a JSON file) so that the page also works by double-clicking `index.html`: browsers block loading local JSON files from `file://` pages.

| Asset class | Index | Return p.a. | Volatility | Max. drawdown | Period | Source |
|---|---|---:|---:|---:|---|---|
| European stocks | MSCI Europe | 8.08% | 15.70% | -53.90% | Dec 1969 – Nov 2026 | [Curvo: MSCI Europe](https://curvo.eu/backtest/en/market-index/msci-europe) |
| US stocks | MSCI USA | 9.06% | 16.32% | -62.20% | Dec 1969 – Nov 2026 | [Curvo: MSCI USA](https://curvo.eu/backtest/en/market-index/msci-usa) |
| Emerging market stocks | MSCI Emerging Markets | 8.01% | 18.24% | -56.30% | Dec 2000 – Nov 2026 | [Curvo: MSCI Emerging Markets](https://curvo.eu/backtest/en/market-index/msci-emerging-markets) |
| Bonds | FTSE World Government Bond - Developed Markets (Hedged EUR) | 5.39% | 3.94% | -17.50% | Jan 1985 – Nov 2026 | [Curvo: FTSE WGBI Developed (Hedged EUR)](https://curvo.eu/backtest/en/market-index/ftse-world-government-bond-developed-markets-hedged-eur) |
| Gold | Gold bullion (in EUR) | 7.87% | 16.68% | -53.90% | Dec 1969 – Oct 2026 | [Curvo: Gold bullion](https://curvo.eu/backtest/en/market-index/gold-bullion) |
| Bitcoin | Bitcoin (BTC in EUR) | 83.39% | 144.85% | -76.70% | Aug 2011 – Nov 2026 | [Curvo: Bitcoin](https://curvo.eu/backtest/en/market-index/bitcoin) |

| Code | Home market | Index | Return p.a. | Volatility | Max. drawdown | Period | Scenario path | Weight in MSCI ACWI IMI | Source |
|---|---|---|---:|---:|---:|---|---|---:|---|
| AU | Australia | MSCI Australia | 8.04% | 17.66% | -32.70% | Jan 2010 – Nov 2026 | APAC | 1.5% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-australia) |
| AT | Austria | MSCI Austria IMI (gross) | 8.65% | 20.24% | -75.01% | Dec 1998 – Nov 2026 | EU | 0.10% | [MSCI factsheet](https://www.msci.com/documents/10199/f9134ce5-fc08-4774-bd1e-19234cb99a5b) |
| BR | Brazil | MSCI Brazil | 7.25% | 31.52% | -66.40% | Dec 2000 – Nov 2026 | EM | 0.25% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-brazil) |
| CA | Canada | MSCI Canada | 8.10% | 19.08% | -56.00% | Dec 1969 – Nov 2026 | NA | 3.0% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-canada) |
| CN | China | MSCI China | 6.13% | 23.46% | -59.90% | Dec 2000 – Nov 2026 | EM | 2.2% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-china) |
| FR | France | MSCI France | 9.44% | 19.31% | -58.40% | Dec 1978 – Nov 2026 | EU | 2.0% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-france) |
| DE | Germany | DAX | 6.88% | 19.11% | -68.30% | Jan 1970 – Nov 2026 | EU | 1.8% | [Curvo](https://curvo.eu/backtest/en/market-index/dax) |
| IN | India | MSCI India | 9.71% | 24.17% | -64.20% | Dec 2000 – Nov 2026 | EM | 1.5% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-india) |
| IT | Italy | FTSE MIB | 6.02% | 21.05% | -63.00% | Dec 1997 – Feb 2026 | EU | 0.71% | [Curvo](https://curvo.eu/backtest/en/market-index/ftse-mib) |
| JP | Japan | MSCI Japan | 7.27% | 19.75% | -65.10% | Dec 1978 – Nov 2026 | APAC | 5.6% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-japan) |
| MX | Mexico | MSCI Mexico Capped | 8.08% | 21.15% | -57.40% | Jan 2001 – Nov 2026 | EM | 0.20% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-mexico-capped) |
| NL | Netherlands | AEX | 5.15% | 17.74% | -62.10% | Nov 1999 – Nov 2026 | EU | 1.3% | [Curvo](https://curvo.eu/backtest/en/market-index/aex) |
| PL | Poland | MSCI Poland | 6.38% | 28.39% | -72.10% | Dec 1998 – Nov 2026 | EM | 0.13% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-poland) |
| ES | Spain | IBEX 35 | 7.33% | 19.19% | -52.20% | Feb 2002 – Nov 2026 | EU | 0.80% | [Curvo](https://curvo.eu/backtest/en/market-index/ibex-35) |
| CH | Switzerland | MSCI Switzerland | 6.46% | 12.81% | -44.80% | Dec 2000 – Nov 2026 | EU | 1.9% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-switzerland) |
| UK | United Kingdom | MSCI United Kingdom | 4.72% | 13.89% | -54.10% | Dec 2000 – Nov 2026 | EU | 3.1% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-united-kingdom) |
| US | United States | MSCI USA | 9.06% | 16.32% | -62.20% | Dec 1969 – Nov 2026 | US | 62.7% | [Curvo](https://curvo.eu/backtest/en/market-index/msci-usa) |

Notes:
- **Austria** comes from the MSCI factsheet (30 Nov 2026) because Curvo has no Austrian index page: return = annualised gross return since 31 Dec 1998, volatility = 10-year figure, drawdown based on daily data (2007-06-04 to 2009-03-09).
- **Weights in the world market** (home-bias benchmark): MSCI (2026), *A Complete Geographic Breakdown of the MSCI ACWI IMI*, market weights as of 30 Jun 2026, [PDF](https://www.msci.com/downloads/web/msci-com/research-and-insights/video/acwi-imi-complete-geographic-breakdown/february-2026/a-complete-geographic-breakdown-of-the-msci-acwi-imi.pdf).
- **US technology weight** shown in the game (34.74% information technology): [MSCI USA Index (USD) factsheet](https://www.msci.com/documents/10199/67a768a1-71d0-4bd0-8d7e-f7b53e8d0d9f), 30 Nov 2026.
- The periods differ between assets (from 15 to 56 years). The game shows the period next to every figure.

---

## Verification

See [`docs/VERIFICATION.md`](docs/VERIFICATION.md): 27 cases with expected values worked out by hand (including extreme and nonsense inputs and one published result that the tool reproduces: the US equity home bias of 0.66 in Coeurdacier & Rey, NBER Working Paper 17691, Table 1), 20 property tests (determinism, input validation, data integrity, no negative fund values over 500 random sessions), the replay check and a script to recompute the historical figures from raw monthly data. Run `node tests/run-tests.js`.

## Assumptions and limits

- **One session is not a diagnosis.** Every score describes one decision in one game. It does not say why a player decided that way, and it does not predict real behavior.
- **Performance is partly luck.** A poor result is not proof of a bias and a good result is not proof of rational decisions (shown on the results screen).
- **Home bias** counts only the home-market row; European or emerging-market holdings may contain further home stocks, so the measure can understate the real home share. Home stocks can have good reasons (currency, costs, taxes).
- **Herding:** one decision cannot separate following the crowd from following the trend (momentum).
- **Loss aversion:** assumes linear utility over the stakes; risk aversion and loss aversion cannot be fully separated; the stakes (2% to 7% of the fund) are larger than in the original lottery task.
- **Disposition effect:** coarse with six positions (scores 0, 33, 67 or 100 only). Equal outlooks and no taxes are switched on by design.
- **Anchoring:** the individual index treats every move away from the reference value as anchoring, although it can also express a view on growth. The cleaner test is the group comparison (high vs low anchor across seeds), which needs data from many players.
- **Overconfidence:** a single forecast is noisy; random managers are a simple benchmark.
- **Data:** statistics from a secondary source (Curvo Backtest) over different periods; past figures do not predict the future.
- **Scenario:** stylized returns chosen by the author; a different design could change performance, but not how the patterns are measured.
- **Not for:** investment decisions, assessing real people or grading anyone's personality.

## Privacy

The game runs entirely in the browser: no cookies, no localStorage, no analytics and no requests to third-party servers (the font is self-hosted). Nothing a player enters is sent anywhere. The optional name is only used for greetings on screen and disappears when the page is reloaded. The session file is created only when the player clicks "Download", stays on the player's device and contains no name. Like any web host, Vercel may keep standard access logs of page requests.

## Deploy on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. "Add New..." -> "Project" -> import `test-your-bias`.
3. Framework preset: **Other**. Build command: none. Output directory: leave empty (the repository root is served as it is).
4. "Deploy". Put the resulting link at the top of this README.

## Project structure

```
index.html            page shell, loads the scripts in order
css/style.css         design (Montserrat, sage green)
fonts/                Montserrat woff2 files + OFL licence
js/rng.js             seeded random numbers (mulberry32, FNV-1a, Irwin-Hall)
js/data.js            historical figures, world-market weights, literature (all sourced)
js/scenario.js        builds a scenario from seed + home market (stylized returns, trades, mandate, re-listing, random managers)
js/engine.js          portfolio mechanics (pure functions)
js/scoring.js         the six measures and their 0-100 scores (pure functions)
js/charts.js          small SVG charts (radar, line)
js/app.js             user interface
tests/run-tests.js    verification cases and property tests (no dependencies)
tests/replay.js       replays a downloaded session file
tests/ui-smoke.js     plays a full game in a simulated browser (needs jsdom)
tests/stats-from-csv.js  recomputes return, volatility and drawdown from monthly values
tests/fixtures/       a session file downloaded from Chrome
docs/VERIFICATION.md  verification table with the hand calculations
```

## AI use

The author decided the concept, the six patterns, the game flow, the design and the data sources. An AI assistant (Claude, by Anthropic) drafted the code, the on-screen texts, the tests and this documentation under the author's direction. The tool itself does not call any AI model while it runs: every number comes from the code or from the sources listed above. The full AI-use statement and the AI session logs are in the author's Tool & Learning Log.

## Next steps

- Look-through home share: count home stocks inside the Europe and EM rows (needs country weights of those indices).
- Herding with a control asset: two assets that rallied equally, the crowd buys only one of them.
- Loss aversion with a gain-only lottery set, to separate risk aversion from loss aversion.
- Anchoring as a group comparison: collect anonymous results (with consent) and compare high- and low-anchor groups.
- A German version and more home markets (for example South Korea, Taiwan, Sweden).

Anyone who wants to continue: the measures are pure functions in `js/scoring.js`, every new measure needs a verification case in `tests/run-tests.js`, and every new number needs a source in `js/data.js`.

## Credits

Montserrat by The Montserrat Project Authors, SIL Open Font License 1.1 (`fonts/OFL.txt`). Index statistics: Curvo Backtest and MSCI factsheets as linked above.
