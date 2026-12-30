# Verification

This file documents how the numbers of *Test Your Biases* were checked. Everything here can be re-run with

```bash
node tests/run-tests.js            # all cases below + 20 property tests, exit code 0 only if all pass
node tests/run-tests.js --markdown # prints the table below from the live code
```

**Principle.** For every case the expected value was worked out from the formula on paper first and written into `tests/run-tests.js`; only then was it compared with what the tool computes. Tolerance: 1e-9, so a case passes only if the tool matches up to floating-point rounding.

**For the author:** the expected values below were drafted with AI assistance. Before submission, re-compute at least ten of them yourself (calculator or spreadsheet, without looking at the tool output) and tick the last column. That independent re-check is what the course asks for.

Status on 30 December 2026: **27/27 cases pass, 20/20 property tests pass.**

## 1. Verification table

| # | What is checked | Input | Expected (worked out by hand) | Tool output | Result | Re-checked by author |
|---|---|---|---|---|---|---|
| V1 | Home bias | AT player, stocks only: home 30%, Europe 30%, US 20%, EM 20%; Austria = 0.10% of MSCI ACWI IMI | h = 0.30, m = 0.0010: EHB = 1 − 0.70 / 0.999 = 0.299; score 29.9 | EHB 0.299; score 29.9 | Pass | ☐ |
| V2 | Home bias | US player: home (US) 60%, Europe 20%, EM 20%; US = 62.7% of MSCI ACWI IMI | EHB = 1 − 0.40 / 0.373 = −0.072; score 0 (below the world weight) | EHB −0.072; score 0.0 | Pass | ☐ |
| V3 | Home bias, extreme | DE player, 100% bonds (no stocks) | not measurable (no division by a zero equity share) | not measurable | Pass | ☐ |
| V4 | Home bias, extreme | DE player, 100% home stocks | h = 1: EHB = 1 − 0 / 0.982 = 1; score 100 | EHB 1.000; score 100.0 | Pass | ☐ |
| V5 | Home bias, **published result** | Coeurdacier & Rey, NBER WP 17691, Table 1, United States 2008: domestic market 32.6% of world market capitalisation, 77.2% of the US equity portfolio in domestic equity | EHB = 1 − 0.228 / 0.674 = 0.662; the paper reports **0.66** | EHB 0.66 | Pass | ☐ |
| V6 | Herding | Hot asset 30.0% of the fund after the rally, 45.0% after the decision | +15.0 pp; score 15 / 20 × 100 = 75 | +15.0 pp; score 75.0 | Pass | ☐ |
| V7 | Herding | Hot asset 30.0% after the rally, 20.0% after the decision | −10.0 pp; score 0 (contrarian) | −10.0 pp; score 0.0 | Pass | ☐ |
| V8 | Loss aversion | Accept A (loss 2) and B (loss 3), reject C to F; the gain is always 6 | λ in (6/4, 6/3] = (1.50, 2.00], midpoint 1.75; score (1.75 − 1) / 2 × 100 = 37.5 | λ between 1.50 and 2.00, point 1.75; score 37.5 | Pass | ☐ |
| V9 | Loss aversion, extreme | Reject all six trades | λ > 6/2 = 3; score 100 | λ greater than 3.00; score 100.0 | Pass | ☐ |
| V10 | Loss aversion, extreme | Accept all six trades, including F (negative expected value) | λ ≤ 6/7 = 0.857; score 0 | λ at most 0.86; score 0.0 | Pass | ☐ |
| V11 | Loss aversion, nonsense input | Accept A and C but reject B (inconsistent) | flagged as inconsistent; 2 accepted, so λ point 1.75 | inconsistent, point 1.75 | Pass | ☐ |
| V12 | Disposition effect | Sell 2 of 3 winners, 0 of 3 losers | PGR = 2/3 = 0.667, PLR = 0/3 = 0, DE = 0.667; score 66.7 | PGR 0.667, PLR 0.000, DE 0.667; score 66.7 | Pass | ☐ |
| V13 | Disposition effect | Sell 1 winner and 1 loser | PGR = 1/3, PLR = 1/3, DE = 0; score 0 | DE 0.000; score 0.0 | Pass | ☐ |
| V14 | Disposition effect, extreme | Sell all 3 losers, keep all winners | PGR = 0, PLR = 1, DE = −1; score 0 | DE −1.000; score 0.0 | Pass | ☐ |
| V15 | Anchoring | Anchor €148 (all-time high), reference value €60, bid €90 | AI = 30 / 88 = 0.341; score 34.1 | AI 0.341; score 34.1 | Pass | ☐ |
| V16 | Anchoring | Anchor €22 (IPO price), reference value €60, bid €45 | AI = (−15) / (−38) = 0.395; score 39.5 | AI 0.395; score 39.5 | Pass | ☐ |
| V17 | Anchoring | Bid exactly at the reference value €60 | AI = 0; score 0 | AI 0.000; score 0.0 | Pass | ☐ |
| V18 | Anchoring, extreme | Bid €1,000 with anchor €148 | AI = 940 / 88 = 10.682; score capped at 100 | AI 10.682; score 100.0 | Pass | ☐ |
| V19 | Overconfidence | Expected to beat 80% of the managers, actually beat 55% | overplacement +25 pp; score 25 / 50 × 100 = 50 | +25.0 pp; score 50.0 | Pass | ☐ |
| V20 | Overconfidence | Expected to beat 30%, actually beat 55% | −25 pp (underplacement); score 0 | −25.0 pp; score 0.0 | Pass | ☐ |
| V21 | Portfolio value | €100M, 50% US / 50% bonds, returns +24% / −1% | 50 × 1.24 + 50 × 0.99 = 111.5 | 111.500 | Pass | ☐ |
| V22 | Percentile rank | Player €110M vs managers 90, 100, 110, 120 | (2 below + 0.5 × 1 tie) / 4 = 62.5% | 62.5% | Pass | ☐ |
| V23 | Maximum drawdown | Path 100, 120, 90, 108 | (90 − 120) / 120 = −25.0% | −25.0% | Pass | ☐ |
| V24 | Recovery trades | Fund €80M; accept A (heads) and B (tails) | A: +6% × 80 = +4.80; B: −3% × 80 = −2.40; total +2.40 | total 2.400 | Pass | ☐ |
| V25 | Whole game | Hand-made scenario (section 2) | path 100, 105, 82.5, 93.28, 93.28, 98.2938; percentile 2/4 = 50%; max. drawdown (82.5 − 105) / 105 = −21.4% | identical | Pass | ☐ |
| V26 | 1/N reference | Same scenario, 50% home / 50% bonds, never traded | path 100, 105, 82.5, 88, 88, 91.3 | identical | Pass | ☐ |
| V27 | Return and risk (data-check script) | Monthly values 100, 110, 99, 108.9 | CAGR = 1.089^(12/3) − 1 = 40.64%; volatility = sample sd 0.11547 × √12 = 40.00%; max. drawdown = 99/110 − 1 = −10.00% | 40.64%; 40.00%; −10.00% | Pass | ☐ |

Formulas (all in `js/scoring.js` and `js/engine.js`):

- EHB = 1 − (1 − h) / (1 − m), h = home share of the player's stocks, m = the home country's weight in the world market (Coeurdacier & Rey, equation 1).
- Loss aversion: a 50/50 lottery "win 6, lose L" is accepted only if λ ≤ 6/L (linear utility).
- PGR = realized gains / (realized gains + paper gains); PLR = realized losses / (realized losses + paper losses); DE = PGR − PLR (Odean, 1998).
- AI = (bid − V) / (anchor − V), V = earnings per share × middle of the peer multiple range = 4.00 × 15 = 60.00.
- Overplacement = expected percentile − actual percentile (Moore & Healy, 2008).
- Scores: each raw measure is mapped to 0 to 100 and limited to that range (constants at the top of `js/scoring.js`; a design choice of this tool).

## 2. Hand calculation for V25 and V26

Scenario written by hand (two asset classes, simple returns, all coin flips heads, four managers):

| Period | Home | Bonds |
|---|---:|---:|
| Rally | +10% | 0% |
| Crash | −50% | +10% |
| Recovery | +20% | 0% |
| Sideways | 0% | 0% |
| Final | +10% | 0% |

Decisions: 50% home / 50% bonds; keep the allocation in every phase; accept only trade A; sell two winners in the client account (separate, not part of the fund); bid €70 against an offering price of €60 with 10% of the fund; Calyra returns +20%.

| Step | Home | Bonds | Fund |
|---|---:|---:|---:|
| Start | 50.00 | 50.00 | 100.00 |
| After the rally | 55.00 | 50.00 | **105.00** |
| After the crash | 27.50 | 55.00 | **82.50** |
| Trade A (heads): +6% × 82.50 = +4.95 | | | 87.45 |
| Keep the weights 1/3 and 2/3 | 29.15 | 58.30 | 87.45 |
| After the recovery | 34.98 | 58.30 | **93.28** |
| After the sideways year | 34.98 | 58.30 | **93.28** |
| Calyra: 10% × 93.28 = 9.328 invested; weights 0.375 / 0.625 on 83.952 | 31.482 | 52.470 | 83.952 |
| After the final year | 34.6302 | 52.470 | 87.1002 |
| Plus Calyra: 9.328 × 1.20 = 11.1936 | | | **98.2938** |

Percentile against the managers 90, 95, 100, 105: two below → 2/4 = 50%. Largest drop: from 105.00 to 82.50 = −21.4%.

1/N reference (V26): 50 / 50, never traded: 100 → 55 + 50 = 105 → 27.5 + 55 = 82.5 → 33 + 55 = 88 → 88 → 36.3 + 55 = 91.3.

## 3. Extreme and nonsense inputs

| Check | Where | Result |
|---|---|---|
| No stocks at all (home bias undefined) | V3 | reported as "not measurable", no division by zero |
| Everything in one asset class | V4, property test "no negative fund value" | EHB = 1; fund stays positive |
| Reject or accept every trade | V9, V10 | λ > 3 or λ ≤ 0.857; scores 100 and 0 |
| Inconsistent trade choices | V11 | flagged on the results screen |
| Sell only losers | V14 | DE = −1, score 0 |
| Absurd bid (€1,000) | V18 | score capped at 100 |
| Weights that do not add up to 100% | property test | rejected with an error |
| Negative weights | property test | rejected |
| Invalid seeds (0, −1, 1.5, 2^31, NaN, text) | property test | rejected |
| Unknown home market | property test | rejected |
| Extreme scenario draws (1,000 seeds × 17 markets) | property test | no return below the −90% floor |
| 500 random sessions with all-in portfolios, all trades accepted and maximum bids | property test | the fund value never becomes zero or negative |
| User interface: "Invest" before 100% is allocated, only one sale in the client account | `tests/ui-smoke.js` | the buttons stay disabled |

## 4. Known published result

V5 reproduces a number from the literature with the tool's own function: Coeurdacier & Rey, *Home Bias in Open Economy Financial Macroeconomics*, NBER Working Paper 17691, Table 1 ("Home Bias in Equities in 2008 for selected countries", source IMF and FIBV), row United States: 32.6% of world market capitalisation, 77.2% domestic equity, EHB 0.66. The tool gives 0.66. (Published version: *Journal of Economic Literature* 51(1), 2013, https://doi.org/10.1257/jel.51.1.63.)

## 5. Determinism and replay

| Check | How | Result |
|---|---|---|
| Same seed + same home market → identical scenario | property test | identical |
| Different seeds → different scenarios | property test | different |
| Random generator stays in [0, 1); normal approximation has mean ≈ 0 and sd ≈ 1 | property tests (100,000 draws each) | pass |
| A session played in Chrome replays exactly in Node.js | `node tests/replay.js tests/fixtures/sample-session.json` | all stored results reproduced |
| Numbers on the results screen equal the engine's numbers | `tests/ui-smoke.js` (plays a full game in a simulated browser) | equal |

## 6. Data checks

Every historical figure in `js/data.js` was copied from the page linked next to it on 30 December 2026 (list in the README). Two ways to check them:

1. **Compare:** open the linked page, set the currency to EUR and compare return p.a., volatility and maximum drawdown with the README table.
2. **Recompute independently:** download the monthly values with the "CSV" button on a Curvo index page and run `node tests/stats-from-csv.js <file.csv>`. The script computes CAGR, annualised volatility and maximum drawdown itself (tested in V27). Suggested: MSCI Europe and Bitcoin.

| Index | Figure on the source page | Recomputed by the script | Match? |
|---|---|---|---|
| MSCI Europe (EUR) | 8.08% / 15.70% / −53.9% | | ☐ |
| Bitcoin (EUR) | 83.39% / 144.85% / −76.7% | | ☐ |

## 7. What this does not verify

- **The scenario returns** are stylized design parameters, not data. Tests check that they are applied correctly, not that they are realistic.
- **The 0 to 100 mappings** are design choices. Tests check that they are applied as documented.
- **Validity:** whether a score reflects a stable personal bias. One decision in one game cannot show that; it would need user tests and comparisons across many players (for example high vs low anchor groups).
