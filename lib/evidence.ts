/** Each factor reports kilograms of CO₂. Only a vehicle-km factor needs occupancy. */
export interface TransportFactor {
  readonly kgCO2PerKm: number;
  readonly basis: "vehicle-km" | "passenger-km";
  readonly source: string;
  readonly year: string;
  readonly scope: string;
}

const roadStudy = "https://indiaghgp.org/sites/default/files/Road%20Transport%20Technical%20Paper.pdf";
const delhiStudy = "https://www.teriin.org/sites/default/transport/Per_passenger_emission_in_Delhi_Different_Modes.pdf";

export const TRANSPORT_FACTORS = {
  india: {
    car: {
      kgCO2PerKm: 0.14, basis: "vehicle-km", source: roadStudy, year: "2015",
      scope: "India GHG Program, petrol hatchback under 1.4 L, with the report's on-road adjustment.",
    },
    bus: {
      kgCO2PerKm: 0.015161, basis: "passenger-km", source: roadStudy, year: "2015",
      scope: "India GHG Program, conventional intracity diesel buses. BRT and intercity services fall outside the study.",
    },
  },
  delhi: {
    car: {
      kgCO2PerKm: 0.1439, basis: "vehicle-km", source: delhiStudy, year: "FY 2019–20 study baseline",
      scope: "TERI, Delhi private petrol car at 15.79 km/L, before sharing the trip across occupants.",
    },
    bus: {
      kgCO2PerKm: 0.02948, basis: "passenger-km", source: delhiStudy, year: "FY 2019–20",
      scope: "TERI, passenger-weighted Delhi DTC and cluster CNG bus services.",
    },
    metro: {
      kgCO2PerKm: 0.02073, basis: "passenger-km", source: delhiStudy, year: "FY 2019–20",
      scope: "TERI, Delhi Metro traction electricity, method 2 accounting for solar supply.",
    },
  },
} as const satisfies Record<string, Record<string, TransportFactor>>;

export const GUIDANCE_SOURCES = {
  cpcbBreakpoints: "https://www.cpcb.gov.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg%3D%3D",
  cpcbCalculator: "https://cpcb.gov.in/upload/national-air-quality-index/AQI-Calculator.xls",
  cpcbCoverage: "https://www.cpcb.gov.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvRklOQUwtUkVQT1JUX0FRSV8ucGRm",
  ncdcAdvisory: "https://ncdc.mohfw.gov.in/uploads/pdf/air7.pdf",
  purifierSizing: "https://ahamverifide.org/ach-faq/",
} as const;
