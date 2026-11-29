# Vaayu

Vaayu helps Indian families and communities decide when to shift outdoor activities, how to improve room filtration, and what changes when they choose a different commute.

[Live app](https://promptwars-challenge-6-umber.vercel.app/)

## Try it

1. Search for an Indian city or use your device location. The dashboard refreshes local air and weather data automatically and shows the air-data source and timestamp.
2. Open **Adapt my day** and enter “Pickup 4 PM fixed hai. Walk 5 PM ke baad, 30 minutes.” Gemini extracts editable routine constraints. Review and apply them to update your plan.
3. Open **Why this plan?** to read a Gemini explanation in English or Hindi. If generation fails, the card offers a retry.
4. Use **Indoor Lab** to compare your purifier’s smoke CADR with room volume. Use **Compare a road trip** to inspect road alternatives, estimated time and per-person CO₂. Enter fuel price and mileage to estimate fuel cost.
5. Enter your trips in **Swaps & Impact** to compare round-trip emissions and estimated outdoor exposure. Add participating households and switch days for a monthly estimate, or use School mode to assess a scheduled outdoor session.

## How it works

- **Air data.** The app uses fresh nearby OpenAQ particulate readings when configured and available, and CAMS Global via Open-Meteo for regional forecasts. The AQI estimate is marked partial when pollutant coverage is insufficient. Previous readings are labelled stale when an update fails, and forecast-based recommendations are withdrawn.
- **Outdoor exposure.** The estimate integrates forecast PM₂.₅ over the selected outdoor minutes. It represents ambient exposure over time. Indoor and in-vehicle concentrations require separate measurements.
- **Road trips.** OSRM provides driving geometry, distance and estimated duration. Vaayu computes per-person operational CO₂ using cited factors and estimates fuel cost from user inputs. The map does not include live traffic, tolls, or street-level pollution.
- **Indoor filtration.** Smoke CADR divided by room volume estimates equivalent clean-air changes per hour. Room concentration depends on factors including outdoor infiltration, indoor sources and purifier placement.
- **Gemini.** The server extracts routine constraints as validated JSON and generates explanations from the planner’s evidence. The user reviews extracted changes before applying them. TypeScript computes AQI, exposure, CADR and emissions. The server keeps the API key private and tries eligible models in ranked order.

## Run locally

Use Node.js 22.13 or newer.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` for routine extraction and explanations. Optionally set `OPENAQ_API_KEY` for station lookups. On Vercel, configure these variables on the server and use the Next.js framework preset.

## Verify

```bash
npm run lint
npm run typecheck
npm run build
npm test
```

Playwright uses installed Edge on Windows. On Linux, install Chromium with `npx playwright install --with-deps chromium`. Checks cover AQI and exposure calculations, input validation, Gemini fallback across models, responsive layouts, keyboard access and stale data.

## Data and methods

- [CPCB AQI methodology](https://www.airquality.cpcb.gov.in/ccr_docs/How_AQI_Calculated.pdf)
- [Open-Meteo and CAMS air-quality data](https://open-meteo.com/en/docs/air-quality-api)
- [OpenAQ](https://docs.openaq.org/)
- [OSRM routing](https://project-osrm.org/) and [OpenStreetMap](https://www.openstreetmap.org/copyright)
- [NCDC public health guidance](https://ncdc.mohfw.gov.in/uploads/pdf/air7.pdf)
- [AHAM filtration sizing](https://ahamverifide.org/ach-faq/)
- [TERI Delhi transport study](https://www.teriin.org/sites/default/transport/Per_passenger_emission_in_Delhi_Different_Modes.pdf)
- [India GHG Program road transport study](https://indiaghgp.org/sites/default/files/Road%20Transport%20Technical%20Paper.pdf)

Built for **PromptWars Virtual Challenge 6 — Urban Air Quality Assistant**.
