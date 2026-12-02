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