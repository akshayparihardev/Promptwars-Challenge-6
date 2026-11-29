import "leaflet/dist/leaflet.css";
import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Vaayu • Your daily air planner", description: "Plan your day around India's air. Explore local pollution, indoor guidance and the impact of everyday travel choices." };
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
