"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
    EARLIEST_DATE,
    addDays,
    comparePeriod,
    COMPARE_LABELS,
    formatRange,
    fromISO,
    fromNL,
    periodDays,
    PRESETS,
    shiftPeriod,
    todayUTC,
    toISO,
    toNL,
    type CompareMode,
    type PresetKey,
} from "@/lib/dates";

import { useTransition } from "react";
import LoadingBar from "@/components/ui/LoadingBar";
import { HEADER_BUTTON, HEADER_BUTTON_ACTIVE } from "@/lib/styles";
import { HEADER_BUTTON_LOADING, usePageLoading } from "@/components/navigation/usePageLoading";

/* ---------- types & helpers ---------- */

type Props = {
    start: string; // ISO, bv. "2026-11-23"
    end: string;
    preset: PresetKey | null;
    compareMode: CompareMode;
    compareStart: string | null;
    compareEnd: string | null;
    /** Overzicht: the two standard comparisons of Gisteren, Laatste 7 dagen and Vorige maand, used instead of
     *  "Vorige periode" (ISO dates). Null on other pages and for other periods. */
    standard?: { label: string; start: string; end: string }[] | null;
};

type Draft = {
    start: Date;
    end: Date;
    preset: PresetKey | "custom";
    rolling: boolean;
    compareOn: boolean;
    compareMode: Exclude<CompareMode, "off">;
    compareStart: Date;
    compareEnd: Date;
};

const ACCENT = "bg-accent";

/** Comparison as it reads on the button: "vs vorige periode". */
const COMPARE_SHORT: Record<CompareMode, string> = {
    previous: "vorige periode",
    year: "vorig jaar",
    custom: "aangepaste periode",
    off: "geen",
};
const WEEKDAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
const monthName = new Intl.DateTimeFormat("nl-NL", { month: "long", timeZone: "UTC" });

/** Starts on the 1st and ends on the last day of a month: then nov (30 days) vs okt (31 days) is not a mismatch. */
const isWholeMonths = (p: { start: Date; end: Date }) =>
    p.start.getUTCDate() === 1 &&
    p.end.getUTCDate() === new Date(Date.UTC(p.end.getUTCFullYear(), p.end.getUTCMonth() + 1, 0)).getUTCDate();
const firstOfMonth = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
const shiftMonths = (d: Date, n: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime();
const sorted = (a: Date, b: Date): [Date, Date] => (a <= b ? [a, b] : [b, a]);

function draftFromProps(p: Props): Draft {
    const start = fromISO(p.start);
    const end = fromISO(p.end);
    const mode = p.compareMode === "off" ? "previous" : p.compareMode;
    const computed = comparePeriod(start, end, mode === "custom" ? "previous" : mode)!;
    return {
        start,
        end,
        preset: p.preset ?? "custom",
        rolling: p.preset !== null,
        compareOn: p.compareMode !== "off",
        compareMode: mode,
        compareStart: p.compareStart ? fromISO(p.compareStart) : computed.start,
        compareEnd: p.compareEnd ? fromISO(p.compareEnd) : computed.end,
    };
}

/** Vergelijkingsperiode zoals die nu getoond moet worden. */
function effectiveCompare(d: Draft) {
    if (d.compareMode === "custom") return { start: d.compareStart, end: d.compareEnd };
    return comparePeriod(d.start, d.end, d.compareMode)!;
}

/* ---------- hoofdcomponent ---------- */

export default function DateRangePicker(props: Props) {
    const router = useRouter();
    const pathname = usePathname();
    const rootRef = useRef<HTMLDivElement>(null);
    const [isPending, startTransition] = useTransition();
    // greyed out while the page loads, like the other header buttons
    const pageLoading = usePageLoading();
    const loadingClass = pageLoading ? HEADER_BUTTON_LOADING : "";


    const [open, setOpen] = useState(false);
    const [compareMenu, setCompareMenu] = useState(false); // the small menu of the comparison button
    const [draft, setDraft] = useState<Draft>(() => draftFromProps(props));
    const [editing, setEditing] = useState<"main" | "compare">("main");
    const [pending, setPending] = useState<Date | null>(null); // eerste klik van een nieuwe range
    const [hover, setHover] = useState<Date | null>(null);
    const [view, setView] = useState(() => shiftMonths(firstOfMonth(fromISO(props.end)), -1));

    // Sluiten bij klik buiten de picker of Escape (kalender en vergelijkingsmenu)
    useEffect(() => {
        if (!open && !compareMenu) return;
        const close = () => {
            setOpen(false);
            setCompareMenu(false);
        };
        const onDown = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
        };
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, [open, compareMenu]);

    /** Opens the calendar. "compare": straight to choosing a custom comparison period. */
    function openPicker(focus: "main" | "compare" = "main") {
        let d = draftFromProps(props);
        if (focus === "compare") {
            const c = effectiveCompare(d);
            d = { ...d, compareOn: true, compareMode: "custom", compareStart: c.start, compareEnd: c.end };
        }
        setDraft(d);
        setEditing(focus);
        setPending(null);
        setView(shiftMonths(firstOfMonth(focus === "compare" ? d.compareEnd : d.end), -1));
        setCompareMenu(false);
        setOpen(true);
    }

    /** Changes the URL right away (arrows and comparison menu), without the calendar. */
    function navigate(update: (params: URLSearchParams) => void) {
        const params = new URLSearchParams(window.location.search);
        update(params);
        startTransition(() => {
            router.replace(`${pathname}?${params}`, { scroll: false });
        });
    }

    /** One period back or forward. The result is a fixed period; the comparison setting stays as it is. */
    function step(direction: -1 | 1) {
        const next = shiftPeriod(shown.start, shown.end, direction);
        if (!next) return;
        navigate((params) => {
            ["date", "preset"].forEach((k) => params.delete(k));
            params.set("startDate", toISO(next.start));
            params.set("endDate", toISO(next.end));
        });
    }

    function chooseCompare(mode: CompareMode) {
        if (mode === "custom") {
            openPicker("compare");
            return;
        }
        setCompareMenu(false);
        navigate((params) => {
            ["compare", "compareStart", "compareEnd"].forEach((k) => params.delete(k));
            if (mode !== "previous") params.set("compare", mode); // "previous" is de standaard
        });
    }

    /* --- wijzigingen --- */

    function setMain(start: Date, end: Date) {
        setDraft((d) => ({ ...d, start, end, preset: "custom", rolling: false }));
    }

    function setCompare(start: Date, end: Date) {
        setDraft((d) => ({ ...d, compareStart: start, compareEnd: end, compareMode: "custom", compareOn: true }));
    }

    function clickDay(day: Date) {
        const apply = editing === "main" ? setMain : setCompare;
        if (!pending) {
            setPending(day);
            apply(day, day);
        } else {
            apply(...sorted(pending, day));
            setPending(null);
        }
    }

    function choosePreset(value: string) {
        if (value === "custom") {
            setDraft((d) => ({ ...d, preset: "custom", rolling: false }));
            return;
        }
        const key = value as PresetKey;
        const [start, end] = PRESETS[key].range(todayUTC());
        setDraft((d) => ({ ...d, start, end, preset: key, compareOn: key === "complete" ? false : d.compareOn, rolling: true }));
        setView(shiftMonths(firstOfMonth(end), -1));
        setPending(null);
    }

    function chooseCompareMode(value: string) {
        const mode = value as Draft["compareMode"];
        setDraft((d) => {
            if (mode !== "custom") return { ...d, compareMode: mode };
            const c = effectiveCompare(d); // begin "aangepast" met de huidige waarden
            return { ...d, compareMode: mode, compareStart: c.start, compareEnd: c.end };
        });
        if (mode === "custom") setEditing("compare");
    }

    function apply() {
        const params = new URLSearchParams(window.location.search);
        ["date", "startDate", "endDate", "preset", "compare", "compareStart", "compareEnd"].forEach((k) => params.delete(k));

        if (draft.rolling && draft.preset !== "custom") {
            params.set("preset", draft.preset);
        } else {
            params.set("startDate", toISO(draft.start));
            params.set("endDate", toISO(draft.end));
        }

        if (!draft.compareOn) {
            params.set("compare", "off");
        } else if (draft.compareMode !== "previous") {
            params.set("compare", draft.compareMode); // "previous" is de standaard
            if (draft.compareMode === "custom") {
                params.set("compareStart", toISO(draft.compareStart));
                params.set("compareEnd", toISO(draft.compareEnd));
            }
        }

        startTransition(() => {
            router.replace(`${pathname}?${params}`, { scroll: false });
        });
        setOpen(false);
    }

    /* --- weergave --- */

    const compare = draft.compareOn ? effectiveCompare(draft) : null;
    const shown = draftFromProps(props);
    const shownCompare = props.compareMode === "off" ? null : effectiveCompare(shown);

    // Tijdens het kiezen van een range: voorbeeld tot de muis
    const preview = pending && hover ? sorted(pending, hover) : null;
    const mainRange: [Date, Date] = editing === "main" && preview ? preview : [draft.start, draft.end];
    const compareRange: [Date, Date] | null =
        editing === "compare" && preview ? preview : compare ? [compare.start, compare.end] : null;

    const presetLabel = shown.rolling && shown.preset !== "custom" ? PRESETS[shown.preset].label : null;
    const isComplete = props.preset === "complete"; // "Compleet": no steps and no comparison
    const back = shiftPeriod(shown.start, shown.end, -1);
    const forward = shiftPeriod(shown.start, shown.end, 1);
    const crossesYear = (p: { start: Date; end: Date }) => p.start.getUTCFullYear() !== shown.end.getUTCFullYear();
    // Overzicht's standard pair: "eergisteren en vorig jaar", with the dates in the tooltip
    const standardText = props.standard?.length ? props.standard.map((c) => c.label.replace(/^vs\s+/, "")).join(" en ") : null;
    const standardTitle = props.standard
        ?.map((c) => `${c.label}: ${formatRange(fromISO(c.start), fromISO(c.end))}`)
        .join("\n");

    return (
        <div ref={rootRef} className="relative flex items-center gap-1.5">
            {isPending && <LoadingBar label="Periode laden" />}

            {!isComplete && (
                <StepButton
                    direction={-1}
                    target={back}
                    onClick={() => step(-1)}
                    loading={pageLoading}
                />
            )}

            <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => (open ? setOpen(false) : openPicker())}
                className={`flex h-8 items-center gap-2 whitespace-nowrap px-3 text-sm ${HEADER_BUTTON} ${open ? HEADER_BUTTON_ACTIVE : ""} ${loadingClass}`}
            >
                <CalendarIcon />
                {presetLabel && <span className="font-semibold text-gray-900">{presetLabel}</span>}
                {presetLabel && <span className="text-gray-500" aria-hidden="true">·</span>}
                <span className={presetLabel ? "text-gray-500" : "font-semibold text-gray-900"}>
                    {formatRange(shown.start, shown.end)}
                </span>
                <ChevronDown />
            </button>

            {!isComplete && (
                <StepButton
                    direction={1}
                    target={forward}
                    onClick={() => step(1)}
                    loading={pageLoading}
                />
            )}

            {!isComplete && (
                <div className="relative ml-1.5">
                    <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={compareMenu}
                        onClick={() => {
                            setOpen(false);
                            setCompareMenu((v) => !v);
                        }}
                        className={`flex h-8 items-center gap-2 whitespace-nowrap px-3 text-sm text-gray-500 ${HEADER_BUTTON} ${compareMenu ? HEADER_BUTTON_ACTIVE : ""} ${loadingClass}`}
                    >
                        {props.compareMode === "previous" && standardText ? (
                            <span title={standardTitle}>
                                vs <span className="text-gray-900">{standardText}</span>
                            </span>
                        ) : shownCompare ? (
                            <>
                                <span>
                                    vs <span className="text-gray-900">{COMPARE_SHORT[props.compareMode]}</span>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRange(shownCompare.start, shownCompare.end, crossesYear(shownCompare))}</span>
                                {periodDays(shownCompare.start, shownCompare.end) !== periodDays(shown.start, shown.end) &&
                                    !(isWholeMonths(shown) && isWholeMonths(shownCompare)) && (
                                        <span className="text-amber-500" title="De vergelijkingsperiode is niet even lang als de periode">
                                            ({periodDays(shownCompare.start, shownCompare.end)} dagen)
                                        </span>
                                    )}
                            </>
                        ) : (
                            <span>Geen vergelijking</span>
                        )}
                        <ChevronDown />
                    </button>

                    {compareMenu && (
                        <div
                            role="menu"
                            aria-label="Vergelijken met"
                            className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-gray-200 bg-surface p-1 text-sm shadow-xl"
                        >
                            {(["previous", "year"] as const).map((mode) => {
                                const c = comparePeriod(shown.start, shown.end, mode)!;
                                // on Overzicht the default for these periods is the standard pair instead of one previous period
                                const standard = mode === "previous" && standardText;
                                return (
                                    <MenuItem
                                        key={mode}
                                        checked={props.compareMode === mode}
                                        onClick={() => chooseCompare(mode)}
                                        label={standard ? `Standaard: ${standardText}` : COMPARE_LABELS[mode]}
                                        detail={standard ? undefined : formatRange(c.start, c.end, crossesYear(c))}
                                    />
                                );
                            })}
                            <MenuItem
                                checked={props.compareMode === "custom"}
                                onClick={() => chooseCompare("custom")}
                                label="Aangepaste periode…"
                                detail={
                                    props.compareMode === "custom" && shownCompare
                                        ? formatRange(shownCompare.start, shownCompare.end, crossesYear(shownCompare))
                                        : "in de kalender"
                                }
                            />
                            <div className="my-1 border-t border-gray-200" />
                            <MenuItem checked={props.compareMode === "off"} onClick={() => chooseCompare("off")} label="Geen vergelijking" />
                        </div>
                    )}
                </div>
            )}

            {open && (
                <div className="absolute right-0 top-full z-50 mt-2 w-[860px] max-w-[95vw] rounded-lg border border-gray-200 bg-surface shadow-xl">
                    <div className="flex flex-col gap-6 p-5 lg:flex-row">
                        {/* Kalenders */}
                        <div className="flex flex-col gap-6 sm:flex-row" onMouseLeave={() => setHover(null)}>
                            {[0, 1].map((offset) => (
                                <Month
                                    key={offset}
                                    month={shiftMonths(view, offset)}
                                    onNav={(n) => setView((v) => shiftMonths(v, n))}
                                    mainRange={mainRange}
                                    compareRange={compareRange}
                                    onPick={clickDay}
                                    onHover={setHover}
                                />
                            ))}
                        </div>

                        {/* Instellingen */}
                        <div className="flex min-w-[260px] flex-1 flex-col gap-3 text-sm">
                            <label className="flex items-center gap-1.5 text-gray-700">
                                <InfoIcon /> Periode
                            </label>
                            <Select value={draft.preset} onChange={choosePreset}>
                                <option value="custom">Aangepaste periode</option>
                                {Object.entries(PRESETS).map(([key, p]) => (
                                    <option key={key} value={key}>
                                        {p.label}
                                    </option>
                                ))}
                            </Select>

                            <Select
                                value={draft.rolling ? "rolling" : "fixed"}
                                onChange={(v) => setDraft((d) => ({ ...d, rolling: v === "rolling" }))}
                                disabled={draft.preset === "custom"}
                                title="Doorlopend: de periode schuift mee met de datum van vandaag, ook als je de link later opent of deelt."
                            >
                                <option value="fixed">Vaste periode</option>
                                <option value="rolling">Doorlopende periode</option>
                            </Select>

                            <div className="grid grid-cols-2 gap-3">
                                <DateInput
                                    key={`draft-start-${draft.start.getTime()}`}
                                    value={draft.start}
                                    active={editing === "main"}
                                    onFocus={() => setEditing("main")}
                                    onCommit={(d) => setMain(...sorted(d, draft.end))}
                                />
                                <DateInput
                                    key={`draft-end-${draft.end.getTime()}`}
                                    value={draft.end}
                                    active={editing === "main"}
                                    onFocus={() => setEditing("main")}
                                    onCommit={(d) => setMain(...sorted(draft.start, d))}
                                />
                            </div>

                            <hr className="my-1 border-gray-200" />

                            <div className="flex items-center justify-between text-gray-700">
                                <span>Vergelijken</span>
                                <Toggle
                                    checked={draft.compareOn}
                                    onChange={(on) => {
                                        setDraft((d) => ({ ...d, compareOn: on }));
                                        if (!on) setEditing("main");
                                    }}
                                />
                            </div>

                            {draft.compareOn && compare && (
                                <>
                                    <Select value={draft.compareMode} onChange={chooseCompareMode}>
                                        {Object.entries(COMPARE_LABELS).map(([key, label]) => (
                                            <option key={key} value={key}>
                                                {label}
                                            </option>
                                        ))}
                                    </Select>
                                    <div className="grid grid-cols-2 gap-3">
                                        <DateInput
                                            key={`start-${compare.start.getTime()}`}
                                            value={compare.start}
                                            active={editing === "compare"}
                                            onFocus={() => setEditing("compare")}
                                            onCommit={(d) => setCompare(...sorted(d, compare.end))}
                                        />
                                        <DateInput
                                            key={`end-${compare.end.getTime()}`}
                                            value={compare.end}
                                            active={editing === "compare"}
                                            onFocus={() => setEditing("compare")}
                                            onCommit={(d) => setCompare(...sorted(compare.start, d))}
                                        />
                                    </div>
                                    <p className="text-xs text-gray-500">
                                        Klik op een vergelijkingsdatum om de vergelijkingsperiode in de kalender te kiezen.
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="rounded-md border border-accent px-4 py-2 text-sm font-medium text-accent hover:bg-surface-muted"
                        >
                            Annuleren
                        </button>
                        <button
                            type="button"
                            onClick={apply}
                            className={`rounded-md ${ACCENT} px-5 py-2 text-sm font-semibold text-[#182B43] hover:bg-accent-hover`}
                        >
                            Toepassen
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ---------- maandkalender ---------- */

function Month({
    month,
    onNav,
    mainRange,
    compareRange,
    onPick,
    onHover,
}: {
    month: Date;
    onNav: (months: number) => void;
    mainRange: [Date, Date];
    compareRange: [Date, Date] | null;
    onPick: (d: Date) => void;
    onHover: (d: Date) => void;
}) {
    const today = todayUTC();
    const offset = (month.getUTCDay() + 6) % 7; // maandag = 0
    const gridStart = addDays(month, -offset);
    const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
    const inRange = (d: Date, r: [Date, Date] | null) => !!r && d >= r[0] && d <= r[1];

    return (
        <div className="w-[252px]">
            <div className="mb-3 flex items-center justify-between text-sm font-medium text-gray-900">
                <NavButton label="Vorig jaar" onClick={() => onNav(-12)}>«</NavButton>
                <NavButton label="Vorige maand" onClick={() => onNav(-1)}>‹</NavButton>
                <span className="capitalize">
                    {monthName.format(month)} {month.getUTCFullYear()}
                </span>
                <NavButton label="Volgende maand" onClick={() => onNav(1)}>›</NavButton>
                <NavButton label="Volgend jaar" onClick={() => onNav(12)}>»</NavButton>
            </div>

            <div className="grid grid-cols-7 text-center text-xs text-gray-500">
                {WEEKDAYS.map((w) => (
                    <span key={w} className="py-1">{w}</span>
                ))}
            </div>

            <div className="grid grid-cols-7 text-center text-sm">
                {days.map((day) => {
                    const outside = day.getUTCMonth() !== month.getUTCMonth();
                    const tooEarly = day < EARLIEST_DATE;
                    const isEdge = sameDay(day, mainRange[0]) || sameDay(day, mainRange[1]);
                    const inMain = inRange(day, mainRange);
                    const isCompareEdge = !!compareRange && (sameDay(day, compareRange[0]) || sameDay(day, compareRange[1]));
                    const inCompare = inRange(day, compareRange);

                    let cls = outside ? "text-gray-400" : "text-gray-800";
                    if (tooEarly) cls = "text-gray-300 line-through cursor-not-allowed";
                    if (inCompare) cls = "bg-sky-100 text-sky-900";
                    if (isCompareEdge) cls = "bg-sky-600 text-white";
                    if (inMain) cls = "bg-[#493F27] text-foreground";
                    if (isEdge) cls = `${ACCENT} text-[#182B43] font-semibold`;

                    return (
                        <button
                            key={day.getTime()}
                            type="button"
                            disabled={tooEarly}
                            onClick={() => onPick(day)}
                            onMouseEnter={() => !tooEarly && onHover(day)}
                            className={`h-9 ${cls} ${sameDay(day, today) ? "ring-1 ring-inset ring-muted" : ""} hover:ring-1 hover:ring-inset hover:ring-accent`}
                        >
                            {day.getUTCDate()}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/* ---------- kleine bouwstenen ---------- */

function NavButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className="flex h-7 w-7 items-center justify-center rounded text-lg leading-none hover:bg-surface-muted"
        >
            {children}
        </button>
    );
}

function Select({
    value,
    onChange,
    disabled,
    title,
    children,
}: {
    value: string;
    onChange: (v: string) => void;
    disabled?: boolean;
    title?: string;
    children: React.ReactNode;
}) {
    return (
        <select
            value={value}
            title={title}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-surface px-3 py-2.5 font-medium text-gray-900 disabled:bg-gray-50 disabled:text-gray-400"
        >
            {children}
        </select>
    );
}

function DateInput({
    value,
    active,
    onFocus,
    onCommit,
}: {
    value: Date;
    active: boolean;
    onFocus: () => void;
    onCommit: (d: Date) => void;
}) {
    const [text, setText] = useState(toNL(value));
    const [invalid, setInvalid] = useState(false);

    function commit() {
        const d = fromNL(text);
        if (d && d >= EARLIEST_DATE) onCommit(d);
        else setInvalid(true);
    }

    return (
        <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={onFocus}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            placeholder="dd-mm-jjjj"
            className={`w-full rounded-md border px-3 py-2.5 text-center text-gray-900 outline-none ${invalid ? "border-red-500" : active ? "border-accent ring-1 ring-accent" : "border-gray-300"
                }`}
        />
    );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-accent" : "bg-gray-300"}`}
        >
            <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-foreground shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`}
            />
        </button>
    );
}

/** Arrow next to the date button: one period back or forward. Disabled when there is nothing to step to. */
function StepButton({
    direction,
    target,
    onClick,
    loading = false,
}: {
    direction: -1 | 1;
    target: { start: Date; end: Date } | null;
    onClick: () => void;
    /** The page is still loading: greyed out, like the other header buttons. */
    loading?: boolean;
}) {
    const label = direction === -1 ? "Vorige periode" : "Volgende periode";
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={!target}
            aria-label={target ? `${label}: ${formatRange(target.start, target.end)}` : label}
            title={target ? `${label}: ${formatRange(target.start, target.end)}` : direction === 1 ? "Er is nog geen volgende periode" : "Er is geen eerdere periode"}
            className={`flex h-8 w-8 items-center justify-center text-gray-500 hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-white/15 ${HEADER_BUTTON} ${loading ? HEADER_BUTTON_LOADING : ""}`}
        >
            <svg viewBox="0 0 20 20" className={`h-4 w-4 ${direction === 1 ? "rotate-180" : ""}`} aria-hidden="true">
                <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        </button>
    );
}

function MenuItem({ checked, onClick, label, detail }: { checked: boolean; onClick: () => void; label: string; detail?: string }) {
    return (
        <button
            type="button"
            role="menuitemradio"
            aria-checked={checked}
            onClick={onClick}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-surface-muted"
        >
            <span className={`w-4 text-accent ${checked ? "" : "invisible"}`} aria-hidden="true">✓</span>
            <span className="flex-1 font-medium text-gray-900">{label}</span>
            {detail && <span className="text-xs text-gray-500">{detail}</span>}
        </button>
    );
}

function ChevronDown() {
    return (
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-gray-500" aria-hidden="true">
            <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function CalendarIcon() {
    return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15" rx="2" />
            <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
    );
}

function InfoIcon() {
    return (
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <circle cx="10" cy="10" r="7.5" />
            <path d="M10 9v4.5M10 6.5v.01" strokeLinecap="round" />
        </svg>
    );
}