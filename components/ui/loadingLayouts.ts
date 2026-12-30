import type { LoadingLayout } from "@/components/ui/PageLoading";

/**
 * The shape of every page while it loads: the same blocks and the same number of columns and cards
 * as the real page shows on a wide screen. Change a page's layout? Change its line here too.
 * Only the first screen matters: two sections are enough, the rest is below the fold.
 */
export const LOADING = {
    /** Overzicht (components/overview/Overzicht.tsx):
     *  summary · De klantreis (8 steps) · Van lead naar showroomafspraak (all leads + 4 channels) ·
     *  Doelen & budget (total, Meta, Google Ads: 4 cards; Microsoft, ChatGPT: 2) · Per kanaal */
    overview: { summary: true, funnel: { steps: 8 }, sections: [{ columns: [1, 1, 1, 1, 1] }, { columns: [4, 4, 4, 2, 2] }, { columns: [4, 5, 4, 3, 1, 4] }] },

    /** HubSpot: funnel of 5 large cards · Per bron (4 sources, 5 cards) · Afspraken & opvolging (3 columns) */
    hubspot: { funnel: { steps: 5, large: true }, sections: [{ columns: [5, 5, 3, 3] }, { columns: [3, 2, 3] }] },

    /** Sales: per land / per verkoper · summary · Opvolging (6 cards per country) */
    sales: { choice: true, summary: true, sections: [{ columns: [6, 6, 6] }] },

    /** Analytics: website choice · summary · Bereik / Betrokkenheid / Resultaat · Per land */
    analytics: { choice: true, summary: true, sections: [{ columns: [3, 2, 2] }, { columns: [6, 6, 6, 6] }] },

    /** Meta: summary · funnel of 6 · Zien and Klikken per country (DE, NL, BE) */
    meta: { summary: true, funnel: { steps: 6 }, sections: [{ columns: [3, 3, 3] }, { columns: [3, 3, 3] }] },

    /** Google Ads: summary · funnel of 6 · Zien & klikken and Lead worden per account (DE, NL) */
    googleAds: { summary: true, funnel: { steps: 6 }, sections: [{ columns: [5, 5] }, { columns: [5, 5] }] },

    /** Microsoft: summary · funnel of 3 · Zien & klikken and Lead worden (one account) */
    microsoft: { summary: true, funnel: { steps: 3 }, sections: [{ columns: [5] }, { columns: [3] }] },
    /** ChatGPT Ads (app/chatgpt/page.tsx): the same layout as Microsoft, with columns per country */
    chatgpt: { summary: true, funnel: { steps: 3 }, sections: [{ columns: [5] }, { columns: [3] }] },

    /** Offline: the cost cards · costs per channel */
    offline: { sections: [{ columns: [1, 1, 1, 1] }, { columns: [6] }] },

    /** Datakwaliteit: arrive? complete? up to date? · per country */
    dataQuality: { sections: [{ columns: [3, 3, 7] }, { columns: [3, 3, 3] }] },
} satisfies Record<string, LoadingLayout>;