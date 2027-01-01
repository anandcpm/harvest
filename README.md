# Harvest

Turn investment losses into tax opportunities.

**Try it:** https://anandcpm.github.io/harvest/

An educational, browser-based planner that estimates how selling an ETF or mutual fund at a loss could change your US federal tax. It compares holding with selling, shows where the loss goes, and works out what carries forward. Design follows [Vest](https://github.com/anandcpm/vest).

## Run locally

```bash
python3 serve.py
```

Then open http://localhost:4173. The app has no build step or runtime dependencies, but it uses JavaScript modules, so opening `index.html` directly won't work.

## Check changes

Needs Node 22 or later.

```bash
npm install
npm run check
```

This checks formatting and types, then runs the tests. The tests cover every calculation scenario in the technical specification, plus the page itself.

## Publish

Every pull request runs these checks. Merging to `main` runs them again, then publishes the page to GitHub Pages if they pass.

## How it is organized

- `src/domain/`: tax, date, money and validation rules. Nothing here touches the page.
- `src/data/example.js`: the preloaded examples.
- `src/ui/` and `src/app.js`: the form, the results and navigation.
- `tests/`: calculation and page tests.

## How the estimate works

1. The gain or loss is sale proceeds, after costs, minus cost basis. It is long-term when the shares were held more than one year.
2. Losses offset gains of the same type first, then gains of the other type.
3. Any net loss left reduces ordinary income by up to $3,000, or $1,500 if married filing separately.
4. The rest carries forward and stays short-term or long-term. Short-term losses are used first.
5. The tax reduction is the difference between holding and selling, at the rates entered.

Amounts are calculated in whole cents.

## Assumptions and limits

- Ordinary taxable income is high enough to use the full deduction.
- State tax, the net investment income tax, tax brackets, special-rate assets and basis adjustments are not modeled.
- Wash sales are not calculated. Results stay conditional until the user reviews them, and a known wash sale shows no estimate.
- For shares bought on the last day of a month, long-term treatment starts on the first day of the month, one year on. Publication 550 does not cover this case. Harvest extends the approach of Rev. Rul. 66-7, which was about a six-month period.
- The rules were checked against IRS Publication 550 for 2025 returns. Check the 2026 edition when it is published.
- Nothing entered is saved or sent anywhere.

Harvest is for education only. It is not tax, legal or investment advice.

## Roadmap

- Phase 2: Portfolio, with holdings, tax lots and CSV import and export.
- Phase 3: Fund Explorer, for researching replacement funds.

## Sources

- [IRS Publication 550](https://www.irs.gov/publications/p550)
- [IRS Topic 409](https://www.irs.gov/taxtopics/tc409)
- [Fidelity: tax-loss harvesting using ETFs](https://www.fidelity.com/viewpoints/active-investor/tax-loss-harvesting-using-ETFs)
