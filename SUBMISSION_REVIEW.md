# Vaayu submission review

This is a source comparison of the four supplied archives and a local verification of Vaayu. Test-file counts describe repository contents. Public uptime, actual competitor coverage and leaderboard scores were unavailable.

| Criterion | airpuredelhi | Promptwar-6 | Breath Shield | Saaf Saans challenge-6 | Vaayu verdict |
|---|---|---|---|---|---|
| Code quality | Separate calculation and UI modules | Same application source with CI added | Clear feature and provider boundaries | Clear feature boundaries with more integration paths | Behind Breath Shield and Saaf Saans in reviewable separation. Vaayu's main planner still coordinates several screens in one component. |
| Security | Backend validation and limits | Same backend | Explicit response policy and dependency tooling | CSP, explicit response policy and dedicated claim checks | Vaayu has bounded JSON, validation, rate limits and server-only credentials. Browser response-policy and dependency enforcement evidence is stronger in the Saaf Saans family. |
| Efficiency | Dashboard uses local bundled inputs | Same runtime | Slim frontend, provider deadlines and caching | Similar worker approach and caching | Vaayu polls in the foreground, stops overlapping fetches and shares requests server-side. Comparable cold-load and bundle measurements are still needed for a ranking. |
| Testing | 7 test files | 7 test files and CI | 91 test files, including accessibility | 98 test files, including accessibility and new feature coverage | Behind on breadth and release evidence. All 32 current Playwright tests pass locally, including API and Gemini fallback cases. |
| Accessibility | Accessible labels and live region in the source | Same app | Axe, keyboard and contrast checks in source | Same strong evidence with additional branches | Local keyboard checks passed for community selection and purifier input. At 360px and 1280px, axe found zero WCAG A/AA violations across the three main sections during an air-provider outage. Mobile city search and household dialogs also passed axe checks with fixture data. Escape returns focus to the household button. Screen-reader behaviour remains unverified. |
| Problem alignment | Broad UI using bundled zone inputs and simulation | Same app | Household and community strategy inputs with per-action formulas | Similar breadth plus timestamps and calendar actions | Vaayu leads the AeroGuard pair on verified current city data. Vaayu offers an India AQI estimate, automatic updates and an interactive decision flow. Breath Shield and Saaf Saans still show stronger per-action evidence and lifestyle coverage. |

## Release proof recorded locally

- Guwahati resolves through city search and returns CAMS modelled forecast and weather.
- Delhi's daily brief displayed a generated Gemini explanation and preserved the fixed pickup.
- Selecting School by keyboard showed a dated PE recommendation based on the scheduled forecast. Changing smoke CADR by keyboard updated the Indoor Lab result.
- Production build passed after the commute and explanation updates. The current test suite, lint and TypeScript pass. npm audit reported zero known vulnerabilities.

## Submission fields

**Changes and updates**  
Vaayu connects a city-specific forecast to household and school decisions. It preserves essential trips, compares outdoor exposure across slots, checks purifier sizing against room volume, and shows emissions trade-offs for alternative commutes. School and society calculations show their assumptions, and the dashboard distinguishes observed, modelled and stale values.

**GenAI services used**  
Google Gemini writes the explanation for the household plan using bounded, structured evidence from the planner. Vaayu ranks available free-tier Gemini models and falls back when a model is unavailable. Forecast retrieval, timing, exposure, and emissions calculations run in TypeScript.

**Demo sequence**  
Search Guwahati, inspect the source and timestamp, open the household decision and its explanation, test a known CADR in Indoor Lab, compare two commute distances, and finish with a scheduled school activity. Use the live result the app shows.


The Next production response passed a regression for frame ancestors, object sources, base URI and form actions. Generated Hindi explanations now reject the tested unsupported assurances and fall back to a labelled Hindi planner brief. The language filter is lexical and cannot establish every possible sentence is grounded.

The production-browser suite also exercises a populated forecast, opens the hourly table by keyboard and checks its accessibility. It then supplies a malformed refresh and verifies that the previous reading is labelled stale and the recommendation is withdrawn. These tests use controlled fixtures. The app validates the complete snapshot and reuses one IST time formatter for chart labels.

Across four consecutive air responses with unchanged decision inputs, a production-browser regression observed one brief request. The Hindi planner fallback and explicit HTTP-error state were also verified. Initial HTML and its linked stylesheets, independently gzipped at level 6 per file, totalled 7,518 bytes for Vaayu, 7,688 for Breath Shield and 7,448 for Saaf Saans. This excludes JS, images, fonts, API latency and rendering. The two Vite source shells are excluded because the archives do not contain their production bundles.

Eight production Edge viewport regressions cover 320 to 2560 CSS pixels, including short landscape, the three main sections, school mode and both dialogs with fixture data. School decisions now use child sensitivity independently of the household and report the trigger. CI checks high-severity dependency advisories.
