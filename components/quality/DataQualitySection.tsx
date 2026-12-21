import { Suspense } from "react";
import type { Kerncijfers } from "@/lib/kerncijfers";
import { getFreshness, type Freshness } from "@/lib/freshness";
import { DAY, addDays, todayUTC, toNL } from "@/lib/dates";
import { formatNumber, formatShare } from "@/lib/format";
import { maandLabel } from "@/lib/marketingkosten";
import SectionHeading from "@/components/ui/SectionHeading";
import Notice from "@/components/ui/Notice";
import ChannelColumn from "@/components/overview/ChannelColumn";
import QualityCard from "@/components/quality/QualityCard";
import type { StatusLevel } from "@/components/ui/StatusLabel";

// ---------- 1. do the leads arrive in HubSpot? ----------

export function Gap({ label, platform, platformName, hubspot }: { label: string; platform: number; platformName: string; hubspot: number }) {
    if (platform === 0 && hubspot === 0) {
        return <QualityCard label={label} value="Geen leads" level="good" status="Niets te vergelijken" />;
    }
    const gap = platform ? (hubspot - platform) / platform : 1;
    const size = Math.abs(gap);
    const level: StatusLevel = size <= 0.15 ? "good" : size <= 0.3 ? "warning" : "bad";
    const status = size <= 0.15 ? "Klopt grotendeels" : hubspot < platform ? "HubSpot mist leads" : "HubSpot telt er meer";
    const detail =
        size <= 0.15
            ? "Kleine verschillen zijn normaal: elk systeem telt op zijn eigen manier."
            : hubspot < platform
                ? `${formatNumber(platform - hubspot)} leads van ${platformName} komen niet, of zonder deze bron, in HubSpot aan. Kijk naar de formulierkoppeling en de bronregistratie.`
                : `HubSpot telt ${formatNumber(hubspot - platform)} meer. Mogelijk ook leads uit andere formulieren of dubbele contacten.`;

    return (
        <QualityCard
            label={label}
            value={`${formatNumber(platform)} → ${formatNumber(hubspot)} (${gap > 0 ? "+" : "−"}${formatShare(size)})`}
            level={level}
            status={status}
            detail={detail}
        />
    );
}

// ---------- 2. is HubSpot complete? ----------

export function Missing({ label, count, total, fix }: { label: string; count: number; total: number; fix: string }) {
    const share = total ? count / total : 0;
    const level: StatusLevel = share <= 0.05 ? "good" : share <= 0.15 ? "warning" : "bad";
    return (
        <QualityCard
            label={label}
            value={`${formatNumber(count)} van ${formatNumber(total)} (${formatShare(share)})`}
            level={level}
            status={level === "good" ? "In orde" : level === "warning" ? "Aandacht nodig" : "Te veel"}
            detail={level === "good" ? undefined : fix}
        />
    );
}

// ---------- 3. is everything up to date? ----------

function dayCard(label: string, f: Freshness, note?: string) {
    if (f.kind !== "day") return null;
    if (f.error) return <QualityCard label={label} value="Niet bereikbaar" level="bad" status="Fout bij ophalen" detail={f.error.slice(0, 140)} />;
    const yesterday = addDays(todayUTC(), -1);
    const behind = f.latest ? Math.round((yesterday.getTime() - f.latest.getTime()) / DAY) : null;
    const level: StatusLevel = behind === 0 ? "good" : behind === 1 ? "warning" : "bad";
    return (
        <QualityCard
            label={label}
            value={f.latest ? `t/m ${toNL(f.latest)}` : "Geen data, 3 dagen"}
            level={level}
            status={behind === 0 ? "Bijgewerkt t/m gisteren" : behind === 1 ? "Eén dag achter" : "Loopt achter"}
            detail={note}
        />
    );
}

export async function FreshnessCards() {
    const f = await getFreshness();

    const h = f.hubspot;
    let hubspotCard: React.ReactNode = null;
    if (h.kind === "moment") {
        const hours = h.latest ? (Date.now() - h.latest.getTime()) / 3_600_000 : Infinity;
        const level: StatusLevel = hours <= 24 ? "good" : hours <= 72 ? "warning" : "bad";
        const time = h.latest?.toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam", dateStyle: "short", timeStyle: "short" });
        hubspotCard = h.error ? (
            <QualityCard label="HubSpot" value="Niet bereikbaar" level="bad" status="Fout bij ophalen" detail={h.error.slice(0, 140)} />
        ) : (
            <QualityCard
                label="HubSpot · nieuwste lead"
                value={time ?? "Geen leads"}
                level={level}
                status={hours <= 24 ? "Leads komen binnen" : hours <= 72 ? "Rustig (weekend?)" : "Al dagen geen lead"}
                detail={level === "bad" ? "Controleer de formulieren en de koppelingen met Meta en de website." : undefined}
            />
        );
    }

    const c = f.costs;
    let costsCard: React.ReactNode = null;
    if (c.kind === "month") {
        const now = todayUTC();
        const lastFull = { jaar: now.getUTCFullYear(), maand: now.getUTCMonth() }; // previous month (maand 0 = dec. vorig jaar)
        if (lastFull.maand === 0) Object.assign(lastFull, { jaar: lastFull.jaar - 1, maand: 12 });
        const behind = c.month ? (lastFull.jaar - c.month.jaar) * 12 + (lastFull.maand - c.month.maand) : 99;
        const level: StatusLevel = behind <= 0 ? "good" : behind === 1 ? "warning" : "bad";
        costsCard = c.error ? (
            <QualityCard label="Kostenoverzicht (Sheet)" value="Niet bereikbaar" level="bad" status="Fout bij ophalen" detail={c.error.slice(0, 140)} />
        ) : (
            <QualityCard
                label="Kostenoverzicht (Sheet)"
                value={c.month ? `t/m ${maandLabel(c.month)}` : "Leeg"}
                level={level}
                status={behind <= 0 ? "Vorige maand ingevuld" : `${behind} ${behind === 1 ? "maand" : "maanden"} achter`}
                detail={c.updated ? `Stand volgens de titel: ${toNL(new Date(`${c.updated}T00:00:00Z`))}` : undefined}
            />
        );
    }

    return (
        <>
            {dayCard("Meta", f.meta)}
            {dayCard("Google Ads", f.googleAds)}
            {dayCard("Google Analytics", f.ga4, "GA4 verwerkt tot 48 uur na; cijfers van gisteren kunnen nog iets stijgen.")}
            {hubspotCard}
            {costsCard}
        </>
    );
}

/**
 * Can we trust the numbers? Three questions in columns:
 * do the leads arrive in HubSpot, is HubSpot complete, is every source up to date.
 */
export default function DataQualitySection({ current }: { current: Kerncijfers }) {
    const leads = current.hubspotLeads;
    const m = current.hubspotMissing;
    const ch = current.hubspotChannelLeads;

    return (
        <section>
            <SectionHeading title="Datakwaliteit" subtitle="Kunnen we de cijfers vertrouwen? Waar het misgaat, staat wat je kunt doen" />
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
                <ChannelColumn name="Komen de leads aan?" description="platform → HubSpot, deze periode">
                    <Gap label="Meta → HubSpot (betaalde social)" platform={current.metaLeads} platformName="Meta" hubspot={ch.meta} />
                    <Gap label="Google Ads (GA4) → HubSpot (betaald zoeken)" platform={current.googleAdsLeads} platformName="Google Ads" hubspot={ch.googleAds} />
                    <Gap label="Google organisch (GA4) → HubSpot" platform={current.googleOrganischLeads} platformName="Google organisch" hubspot={ch.organic} />
                </ChannelColumn>

                <ChannelColumn name="Is HubSpot compleet?" description={`${formatNumber(leads)} leads deze periode`}>
                    <Missing
                        label="Leads zonder bron"
                        count={m.source}
                        total={leads}
                        fix="Zonder bron telt een lead bij geen enkel kanaal mee. Vaak: handmatig aangemaakt of via een import."
                    />
                    <Missing
                        label="Leads zonder lead status"
                        count={m.status}
                        total={leads}
                        fix="Zonder status valt een lead buiten de funnel. Spreek met sales af dat elke lead een status krijgt."
                    />
                    <Missing
                        label="Leads zonder land"
                        count={m.country}
                        total={leads}
                        fix="Maak het veld land verplicht in de formulieren, of vul het automatisch vanuit het IP-adres."
                    />
                </ChannelColumn>

                <ChannelColumn name="Is alles bijgewerkt?" description="laatste gegevens per bron">
                    <Suspense fallback={<Notice>Bronnen controleren…</Notice>}>
                        <FreshnessCards />
                    </Suspense>
                </ChannelColumn>
            </div>
            <Notice className="mt-4">
                Meta telt leads uit zijn eigen formulieren, GA4 telt formulierverzendingen op de website en HubSpot telt contacten
                met een bron. Een verschil tot ongeveer 15% is normaal; daarboven loont het om uit te zoeken waar leads verdwijnen.
            </Notice>
        </section>
    );
}