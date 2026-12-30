/** The data sources the dashboard waits for, with their own colour. Shared by the server (tracking) and the browser (the lines). */
export type SourceKey =
  | "hubspot"
  | "meta"
  | "googleAds"
  | "ga4"
  | "microsoft"
  | "chatgpt"
  | "sheet"
  // sections of the Overzicht that load after the page is shown (HubSpot data, so HubSpot's colour)
  | "journey"
  | "appointments"
  | "cohorts"
  | "speed";

export const SOURCES: Record<SourceKey, { name: string; colour: string }> = {
  hubspot: { name: "HubSpot", colour: "#FF7A59" },
  meta: { name: "Meta", colour: "#1877F2" },
  googleAds: { name: "Google Ads", colour: "#4285F4" },
  ga4: { name: "Google Analytics", colour: "#F9AB00" },
  microsoft: { name: "Microsoft", colour: "#0078D4" },
  chatgpt: { name: "ChatGPT Ads", colour: "#10A37F" },
  sheet: { name: "Kostensheet", colour: "#0F9D58" },
  journey: { name: "Klantreis", colour: "#FF7A59" },
  appointments: { name: "Lead → afspraak", colour: "#FF7A59" },
  cohorts: { name: "Per instroomweek", colour: "#FF7A59" },
  speed: { name: "Snelheid van opvolgen", colour: "#FF7A59" },
};

export type SourceState = "running" | "done" | "failed";