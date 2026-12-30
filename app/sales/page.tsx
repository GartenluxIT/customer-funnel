import { connection } from "next/server";
import {
    countryOf,
    getFunnelContacts,
    getOwners,
    getPropertyOptions,
    groupBy,
    type Contact,
} from "@/lib/hubspot/hubspot-funnel";
import { salesStats, type SalesStats } from "@/lib/metrics/sales";
import { getFirstFollowUps } from "@/lib/hubspot/lead-status-history";
import { resolvePeriods, toISO, type ComparisonPeriod, type PeriodParams } from "@/lib/dates";
import PeriodCard from "@/components/ui/PeriodCard";
import KpiCard from "@/components/ui/KpiCard";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import Flag from "@/components/ui/Flag";
import PageLoading from "@/components/ui/PageLoading";
import PageSuspense from "@/components/loading/PageSuspense";
import SourceProgress from "@/components/loading/SourceProgress";
import { track } from "@/lib/source-progress";
import ChannelColumn from "@/components/overview/ChannelColumn";
import SiteTabs from "@/components/navigation/SiteTabs";
import MetricIcon, { type MetricSoort } from "@/components/icons/MetricIcon";
import { LOADING } from "@/components/ui/loadingLayouts";

const HUBSPOT = "#FF7A59";
const icon = (kind: MetricSoort) => <MetricIcon soort={kind} color={HUBSPOT} />;

type CardDef = {
    label: string;
    format: "number" | "percent";
    higherIsBetter?: boolean;
    icon: MetricSoort;
    value: (s: SalesStats) => number | null;
};

const pct = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0);

/** The sales side in three questions. Each group is a row, each country or salesperson a column. */
const GROUPS: { name: string; question: string; cards: CardDef[] }[] = [
    {
        name: "Opvolging",
        question: "hoe snel wordt een nieuwe lead opgevolgd (eerste statuswijziging na New)",
        cards: [
            { label: "Leads", format: "number", icon: "conversies", value: (s) => s.leads },
            { label: "Mediane tijd tot eerste opvolging (uren)", format: "number", higherIsBetter: false, icon: "tijd", value: (s) => s.medianHours },
            { label: "Binnen 1 uur opgevolgd", format: "percent", icon: "bellen", value: (s) => pct(s.within1h, s.leads) },
            { label: "Binnen 24 uur opgevolgd", format: "percent", icon: "bellen", value: (s) => pct(s.within24h, s.leads) },
            { label: "Na 48 uur nog niet bereikt", format: "number", higherIsBetter: false, icon: "bellen", value: (s) => s.waiting48h },
            { label: "Nog niet opgevolgd", format: "percent", higherIsBetter: false, icon: "mail", value: (s) => pct(s.leads - s.followedUp, s.leads) },
        ],
    },
    {
        name: "Van afspraak naar offerte",
        question: "gaan afspraken door (inschatting, zolang de uitkomst niet wordt vastgelegd)",
        cards: [
            { label: "Leads met afspraak", format: "number", icon: "afspraak", value: (s) => s.appointments },
            { label: "Afspraak → offerte", format: "percent", icon: "formulier", value: (s) => pct(s.appointmentToQuote, s.appointments) },
            { label: "Afspraak zonder vervolg (14+ dagen)", format: "number", higherIsBetter: false, icon: "afspraak", value: (s) => s.stalledAppointments },
        ],
    },
    {
        name: "Waarom vallen leads af",
        question: "afgeleid uit de lead status, zonder apart veld voor de reden",
        cards: [
            { label: "Geen resultaat, nooit opgevolgd", format: "number", higherIsBetter: false, icon: "bellen", value: (s) => s.noContactNoResult },
            { label: "Geen resultaat na opvolging", format: "number", higherIsBetter: false, icon: "klant", value: (s) => s.noResultAfterContact },
            { label: "Toekomstige interesse", format: "number", icon: "tijd", value: (s) => s.later },
            { label: "Geblokkeerd", format: "number", higherIsBetter: false, icon: "klant", value: (s) => s.blocked },
        ],
    },
];

const SUMMARY: CardDef[] = [GROUPS[0].cards[1], GROUPS[0].cards[3], GROUPS[0].cards[4], GROUPS[1].cards[1]];

const COUNTRY_NAMES: Record<string, string> = {
    DE: "Duitsland",
    NL: "Nederland",
    BE: "België",
    overig: "Overige landen",
    onbekend: "Onbekend",
};

type Grouping = "country" | "owner";

/** Columns: per country (default) or per salesperson (contact owner). */
function columnsFor(contacts: Contact[], grouping: Grouping, owners: Record<string, string>) {
    if (grouping === "country") {
        const by = groupBy(contacts, countryOf);
        return ["DE", "NL", "BE", "overig", "onbekend"]
            .filter((code) => by[code]?.length)
            .map((code) => ({ key: code, name: COUNTRY_NAMES[code], contacts: by[code] }));
    }
    const by = groupBy(contacts, (c) => c.properties.hubspot_owner_id || "none");
    return Object.entries(by)
        .sort(([, a], [, b]) => b.length - a.length)
        .map(([id, list]) => ({
            key: id,
            name: id === "none" ? "Niet toegewezen" : (owners[id] ?? `Eigenaar ${id}`),
            contacts: list,
        }));
}

export default function SalesPage({ searchParams }: { searchParams: Promise<PeriodParams & { group?: string }> }) {
    return (
        <PageSuspense fallback={<PageLoading {...LOADING.sales} progress={<SourceProgress sources={["hubspot"]} message="Opvolging van de leads ophalen uit HubSpot…" />} />}>
            <SalesContent searchParams={searchParams} />
        </PageSuspense>
    );
}

async function SalesContent({ searchParams }: { searchParams: Promise<PeriodParams & { group?: string }> }) {
    await connection();
    const params = await searchParams;
    const { start, end, compare } = resolvePeriods(params);
    const grouping: Grouping = params.group === "owner" ? "owner" : "country";
    const comparisons: ComparisonPeriod[] = compare ? [{ ...compare, label: "vs vergelijkingsperiode" }] : [];

    const [contacts, previous, statusLabels, owners] = await Promise.all([
        track("hubspot", getFunnelContacts(toISO(start), toISO(end))),
        compare ? track("hubspot", getFunnelContacts(toISO(compare.start), toISO(compare.end))) : null,
        getPropertyOptions("hs_lead_status"),
        getOwners(),
    ]);

    // first follow-up per lead from the lead status history (the same as "Snelheid van opvolgen" on the Overzicht)
    let historyError: string | undefined;
    const readFollowUps = (list: Contact[]) =>
        getFirstFollowUps(list, statusLabels).catch((err: Error) => {
            historyError = err.message;
            return new Map<string, number | null>();
        });
    const [followUps, followUpsBefore] = await Promise.all([
        track("hubspot", readFollowUps(contacts)),
        previous ? track("hubspot", readFollowUps(previous)) : undefined,
    ]);

    const total = salesStats(contacts, statusLabels, followUps);
    const totalBefore = previous ? salesStats(previous, statusLabels, followUpsBefore) : null;
    const columns = columnsFor(contacts, grouping, owners).map((col) => ({ ...col, stats: salesStats(col.contacts, statusLabels, followUps) }));
    const previousColumns = previous
        ? Object.fromEntries(
            columnsFor(previous, grouping, owners).map((col) => [col.key, salesStats(col.contacts, statusLabels, followUpsBefore)])
        )
        : {};

    const card = (def: CardDef, s: SalesStats, before: SalesStats | null | undefined, large = false) => {
        const value = def.value(s);
        if (value === null) {
            return <Notice key={def.label}>{def.label}: nog geen enkele lead opgevolgd.</Notice>;
        }
        const prev = before ? def.value(before) : null;
        return (
            <KpiCard
                key={def.label}
                size={large ? "large" : "default"}
                label={def.label}
                value={def.format === "number" && def.label.includes("uren") ? Math.round(value * 10) / 10 : value}
                format={def.format}
                higherIsBetter={def.higherIsBetter ?? true}
                icon={icon(def.icon)}
                comparisons={prev !== null && before ? comparisons.map((c) => ({ label: c.label, value: prev })) : undefined}
            />
        );
    };

    const cols = columns.length >= 4 ? "xl:grid-cols-4" : columns.length === 3 ? "xl:grid-cols-3" : "md:grid-cols-2";

    return (
        <main className="dashboard-page">
            <SiteTabs
                label="Kolommen"
                param="group"
                value={grouping}
                params={params}
                options={[
                    { key: "country", naam: "Per land" },
                    { key: "owner", naam: "Per verkoper" },
                ]}
            />
            <div className="mt-4">
                <PeriodCard period={{ start, end }} comparisons={comparisons} />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {SUMMARY.map((def) => card(def, total, totalBefore, true))}
            </div>
            {historyError && (
                <Notice tone="warning" className="mt-3">
                    De statusgeschiedenis kon niet worden gelezen, dus opvolging telt nu alleen gelogde gesprekken, mails en
                    afspraken: {historyError.slice(0, 200)}
                </Notice>
            )}

            {GROUPS.map((g) => (
                <section key={g.name}>
                    <SectionHeading title={g.name} subtitle={g.question}>
                        <div className={`grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 ${cols}`}>
                            {columns.map((col) => (
                                <ChannelColumn
                                    key={col.key}
                                    name={col.name}
                                    icon={grouping === "country" && ["DE", "NL", "BE"].includes(col.key) ? <Flag code={col.key} /> : undefined}
                                    colour={grouping === "country" && ["DE", "NL", "BE"].includes(col.key) ? undefined : "#6B7280"}
                                    description={`${col.stats.leads} leads`}
                                >
                                    {g.cards.map((def) => card(def, col.stats, previousColumns[col.key]))}
                                </ChannelColumn>
                            ))}
                        </div>
                    </SectionHeading>
                </section>
            ))}

            <div className="mt-6 flex flex-col gap-1">
                <Notice>
                    Leads die in deze periode binnenkwamen, met hun lead status van nu. &quot;Eerste opvolging&quot; is het eerste moment
                    dat de lead status van New naar iets anders ging (Attempted to contact, In contact, …), of een eerder gelogd
                    gesprek, mail of afspraak. Zo telt bellen en appen buiten HubSpot ook mee, zolang de status wordt bijgewerkt.
                </Notice>
                <Notice>
                    Show rate en de echte reden van afvallen worden nog niet vastgelegd. Zodra HubSpot een veld krijgt voor de uitkomst
                    van een afspraak en voor de reden van afvallen, komen die hier in plaats van de inschatting.
                </Notice>
            </div>
        </main>
    );
}