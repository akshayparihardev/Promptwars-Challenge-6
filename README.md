# Vaayu

An India-focused air planner for families, commuters, seniors and students. Choose a city or open the household selector for four preset journeys. The daily brief combines a timestamped local reading, a regional hourly forecast and household actions. Indoor Lab compares smoke CADR with room volume. Swaps & impact compares operational travel carbon and the outdoor portion of a journey.

## Run locally

Use Node.js 22.13 or newer. Run `npm ci`, then `npm run dev`. The default app opens at http://localhost:3000. Run `npm run typecheck`, `npm run lint` and `npm run build`, then `npm test` against the production build. Browser tests use installed Edge on Windows. On Linux install Chromium with `npx playwright install --with-deps chromium`. Vercel can deploy this folder as a Next.js project.

Copy .env.example to .env.local to enable the optional server-side integrations. OPENAQ_API_KEY enables station lookup. GEMINI_API_KEY enables constrained Gemini brief composition. The server discovers key-accessible models and uses free-tier text models in descending preference, starting with Gemini 4 Hydrogen. It automatically moves down the list on quota exhaustion or provider errors. Keep the Gemini project on the Free tier for free usage. Without credentials, Open-Meteo supplies real modelled data and the interface labels the deterministic explanation “Planner”.

## Method

The server searches for fresh OpenAQ particulate readings within 25 km and three hours. The regional fallback uses CAMS Global via Open-Meteo. A cached reading can be shown for up to 24 hours with a stale label and without an outdoor forecast window. The India AQI estimate covers the available PM2.5, PM10, NO₂ and SO₂ series. Each needs 16 distinct valid hourly buckets within 24 hours. Fewer than three pollutants or absence of a particle species produces a partial sub-index. The regional model cannot resolve a particular street.

Outdoor exposure integrates ambient PM2.5 times reported outdoor duration. It excludes vehicle cabins and indoor air. Carbon factors include study year, units and geographic scope in lib/evidence.ts. Household count scales monthly absolute changes. CADR divided by room volume gives equivalent clean-air changes per hour.

Gemini writes a short explanation of the plan using the household category, source type, recommended activity and computed outdoor exposure comparison. The server validates the reply shape and rejects digits, links, and selected unsupported claims. Measurements and impact values are rendered directly by the engine.

## Sources

- [CPCB AQI methodology](https://www.airquality.cpcb.gov.in/ccr_docs/How_AQI_Calculated.pdf)
- [Open-Meteo and CAMS data](https://open-meteo.com/en/docs/air-quality-api)
- [OpenAQ](https://docs.openaq.org/)
- [NCDC public health guidance](https://ncdc.mohfw.gov.in/uploads/pdf/air7.pdf)
- [AHAM filtration sizing](https://ahamverifide.org/ach-faq/)
- [TERI Delhi transport study](https://www.teriin.org/sites/default/transport/Per_passenger_emission_in_Delhi_Different_Modes.pdf)
- [India GHG Program road transport study](https://indiaghgp.org/sites/default/files/Road%20Transport%20Technical%20Paper.pdf)

The Delhi skyline is an original AI-generated editorial illustration. Future work includes full Hindi navigation and a community action kit.
