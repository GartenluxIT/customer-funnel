import { Suspense } from "react";
import { DAY, toNL } from "@/lib/dates";
import { getKerncijfers, type Kerncijfers } from "@/lib/metrics/kerncijfers";
import { getTargetRows, targetsFor, totalTargets, type Targets } from "@/lib/sheet/targets";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import CollapsedSection, { Chevron } from "@/components/ui/CollapsedSection";
import ChannelColumn from "@/components/overview/ChannelColumn";
import TargetCard from "@/components/targets/TargetCard";
import { GOOGLE_KLEUREN } from "@/components/icons/MetricIcon";

/** What one column shows: the actual figures of a channel (or the total). */
type Actuals = { spend: number; leads: number; appointments: number };

const meta = (k: Kerncijfers): Actuals => ({ spend: k.metaSpend, leads: k.metaLeads, appointments: k.metaAppointments });
const googleAds = (k: Kerncijfers): Actuals => ({
    spend: k.googleAdsSpend,
    leads: k.googleAdsLeads,
    appointments: k.googleAdsAppointments,
});
/** Microsoft: conversions count as leads; HubSpot does not split its appointments from Google's yet. */
const microsoft = (k: Kerncijfers): Actuals => ({ spend: k.microsoftSpend, leads: k.microsoftConversions, appointments: 0 });
/** ChatGPT Ads: conversions count as leads; HubSpot does not recognise ChatGPT leads yet. */
const chatgpt = (k: Kerncijfers): Actuals => ({ spend: k.chatgptSpend, leads: k.chatgptConversions, appointments: 0 });
const total = (k: Kerncijfers): Actuals => {
    const parts = [meta(k), googleAds(k), microsoft(k), chatgpt(k)];
    return {
        spend: parts.reduce((s, p) => s + p.spend, 0),
        leads: parts.reduce((s, p) => s + p.leads, 0),
        appointments: parts.reduce((s, p) => s + p.appointments, 0),
    };
};

/** The target cards of one column. Without HubSpot appointments (Microsoft) only spend and leads. */
function Cards({
    actual,
    targets,
    pace,
    appointments = true,
}: {
    actual: Actuals;
    targets: Targets;
    pace?: number;
    appointments?: boolean;
}) {
    // pace: multiplier from "so far" to "expected month end" (days in month ÷ days elapsed)
    const p = (v: number) => (pace ? v * pace : undefined);
    const cpa = actual.appointments ? actual.spend / actual.appointments : 0;
    return (
        <>
            <TargetCard label="Uitgaven" value={actual.spend} projected={p(actual.spend)} target={targets.budget} kind="budget" format="currency" />
            <TargetCard label="Leads" value={actual.leads} projected={p(actual.leads)} target={targets.leads} kind="atLeast" format="number" />
            {appointments && (
                <>
                    <TargetCard
                        label="Leads met afspraak (HubSpot)"
                        value={actual.appointments}
                        projected={p(actual.appointments)}
                        target={targets.appointments}
                        kind="atLeast"
                        format="number"
                    />
                    <TargetCard label="Kosten per afspraak" value={cpa} target={targets.maxCostPerAppointment} kind="atMost" format="currency" />
                </>
            )}
        </>
    );
}

/** The days the targets are judged on. Month to date: from the 1st; the targets are those of the whole month. */
function judgedRange(start: Date, end: Date, mode: "period" | "monthToDate") {
    const from = mode === "monthToDate" ? new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1)) : start;
    const monthEnd = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0));
    return { from, monthEnd, targetEnd: mode === "monthToDate" ? monthEnd : end };
}

const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
/** "04-2026" → "april 2026". */
const monthName = (key: string) => {
    const [month, year] = key.split("-");
    return `${MONTHS[Number(month) - 1] ?? month} ${year}`;
};

/**
 * Months as short readable text: consecutive months become a range ("januari – maart 2026").
 * More than three pieces (a long period, e.g. "Compleet"): only how many and between which months.
 */
const monthList = (keys: string[]) => {
    const sorted = [...new Set(keys)].sort((a, b) => a.slice(3).localeCompare(b.slice(3)) || a.localeCompare(b));
    const index = (key: string) => Number(key.slice(3)) * 12 + Number(key.slice(0, 2));
    const ranges: [string, string][] = [];
    for (const key of sorted) {
        const last = ranges[ranges.length - 1];
        if (last && index(key) === index(last[1]) + 1) last[1] = key;
        else ranges.push([key, key]);
    }
    if (ranges.length > 3) return `${sorted.length} maanden tussen ${monthName(sorted[0])} en ${monthName(sorted[sorted.length - 1])}`;
    return ranges.map(([a, b]) => (a === b ? monthName(a) : `${monthName(a)} – ${monthName(b)}`)).join(", ");
};

async function Content({
    start,
    end,
    mode,
    figures,
}: {
    start: Date;
    end: Date;
    mode: "period" | "monthToDate";
    figures?: Kerncijfers;
}) {
    const { from, monthEnd, targetEnd } = judgedRange(start, end, mode);

    const [{ rows, error }, k] = await Promise.all([
        getTargetRows(),
        figures && mode === "period" ? figures : getKerncijfers(from, end),
    ]);

    const m = targetsFor(rows, from, targetEnd, "meta");
    const g = targetsFor(rows, from, targetEnd, "googleAds");
    const ms = targetsFor(rows, from, targetEnd, "microsoft");
    const gpt = targetsFor(rows, from, targetEnd, "chatgpt");
    const t = totalTargets(m.targets, g.targets, ms.targets, gpt.targets);
    // Microsoft and ChatGPT without any target rows are not "missing": they may simply have no targets yet
    const missing = [...new Set([...m.missingMonths, ...g.missingMonths])];

    const elapsed = Math.round((end.getTime() - from.getTime()) / DAY) + 1;
    const monthDays = monthEnd.getUTCDate();
    const pace = mode === "monthToDate" && elapsed < monthDays ? monthDays / elapsed : undefined;

    return (
        <>
            {(error || missing.length > 0) && (
                <Notice tone="warning" className="mb-4">
                    {error ?? `Nog geen doelen ingevuld voor ${monthList(missing)}.`} Vul het tabblad &quot;Doelen&quot; in de
                    Google Sheet met de kosten.
                </Notice>
            )}
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                <ChannelColumn name="Totaal online" description="alle advertentiekanalen" colour="#E8B84A">
                    <Cards actual={total(k)} targets={t} pace={pace} />
                </ChannelColumn>
                <ChannelColumn name="Meta" colour="#1877F2">
                    <Cards actual={meta(k)} targets={m.targets} pace={pace} />
                </ChannelColumn>
                <ChannelColumn name="Google Ads" description="leads volgens GA4" colour={GOOGLE_KLEUREN}>
                    <Cards actual={googleAds(k)} targets={g.targets} pace={pace} />
                </ChannelColumn>
                <ChannelColumn name="Microsoft" description="conversies als leads" colour="#0078D4">
                    <Cards actual={microsoft(k)} targets={ms.targets} pace={pace} appointments={false} />
                </ChannelColumn>
                <ChannelColumn name="ChatGPT Ads" description="conversies als leads" colour="#10A37F">
                    <Cards actual={chatgpt(k)} targets={gpt.targets} pace={pace} appointments={false} />
                </ChannelColumn>
            </div>
            {pace && (
                <Notice className="mt-4">
                    &quot;Verwacht eind maand&quot; rekent het tempo van {elapsed} {elapsed === 1 ? "dag" : "dagen"} door naar de
                    hele maand. De status gaat over die verwachting. Afspraken lopen achter op leads, dus vroeg in de maand valt
                    die verwachting vaak te laag uit.
                </Notice>
            )}
        </>
    );
}

/**
 * Targets and budget pacing in columns: total, Meta, Google Ads, Microsoft, ChatGPT Ads.
 * - "period": the page's own period against the share of the monthly targets for those days.
 * - "monthToDate": this month so far (for a single day, which is too short to judge).
 */
export default function TargetsSection({
    start,
    end,
    mode = "period",
    figures,
}: {
    start: Date;
    end: Date;
    mode?: "period" | "monthToDate";
    /** Key figures the page already has, to avoid fetching them again (period mode only). */
    figures?: Kerncijfers;
}) {
    const monthStart = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    const subtitle =
        mode === "monthToDate"
            ? `Deze maand tot nu toe: ${toNL(monthStart)} – ${toNL(end)}, tegen de doelen van de hele maand`
            : `${toNL(start)} – ${toNL(end)}, tegen het deel van de maanddoelen voor deze dagen`;

    const title = mode === "monthToDate" ? "Doelen & budget deze maand" : "Doelen & budget";

    return (
        <section>
            {/* until the Sheet is read: the closed title as usual */}
            <Suspense fallback={<SectionHeading title={title} subtitle={subtitle} aside={<Chevron />} />}>
                <Targets start={start} end={end} mode={mode} figures={figures} title={title} subtitle={subtitle} />
            </Suspense>
        </section>
    );
}

/**
 * Decides from the Sheet what the title says, so you see it without opening the section:
 * - no targets at all for these days (or the Sheet cannot be read): grey title with the reason, nothing to open;
 * - targets for part of the period: the missing months next to the arrow, the details inside;
 * - everything there: the closed section as usual.
 */
async function Targets({
    start,
    end,
    mode,
    figures,
    title,
    subtitle,
}: {
    start: Date;
    end: Date;
    mode: "period" | "monthToDate";
    figures?: Kerncijfers;
    title: string;
    subtitle: string;
}) {
    const { rows, error } = await getTargetRows();
    const { from, targetEnd } = judgedRange(start, end, mode);
    const channels = (["meta", "googleAds", "microsoft", "chatgpt"] as const).map((c) => targetsFor(rows, from, targetEnd, c));
    const none = channels.every((c) => Object.keys(c.targets).length === 0);
    const missing = monthList([...channels[0].missingMonths, ...channels[1].missingMonths]);

    if (error || none) {
        const months = monthList(channels[0].missingMonths);
        return (
            <SectionHeading
                title={title}
                subtitle={subtitle}
                unavailable={
                    error
                        ? "Het tabblad Doelen kon niet worden gelezen"
                        : `Geen doelen voor ${months || "deze periode"} · vul het tabblad Doelen in de Sheet`
                }
            />
        );
    }

    return (
        <CollapsedSection
            heading={
                <SectionHeading
                    title={title}
                    subtitle={subtitle}
                    aside={
                        <div className="flex items-center gap-3">
                            {missing && <span className="text-xs text-amber-500">Geen doelen voor {missing}</span>}
                            <Chevron />
                        </div>
                    }
                />
            }
        >
            <Suspense fallback={<Notice>Doelen en budget ophalen…</Notice>}>
                <Content start={start} end={end} mode={mode} figures={figures} />
            </Suspense>
        </CollapsedSection>
    );
}