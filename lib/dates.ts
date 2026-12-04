// lib/dates.ts
export function parseDate(value: string | string[] | undefined, fallback: Date): Date {
    const raw = Array.isArray(value) ? value[0] : value;
    if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return fallback;
    const date = new Date(`${raw}T00:00:00Z`);
    return isNaN(date.getTime()) ? fallback : date;
}

export function defaultPeriod() {
    const now = new Date();
    return {
        start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)),
        end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)),
    };
}

export function previousPeriod(start: Date, end: Date) {
    const DAY = 86_400_000;
    const length = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - DAY);
    const prevStart = new Date(prevEnd.getTime() - length);
    return { start: prevStart, end: prevEnd };
}