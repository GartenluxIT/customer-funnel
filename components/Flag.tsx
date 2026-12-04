type FlagDef = { colors: string[]; vertical?: boolean };

const FLAGS: Record<string, FlagDef> = {
    NL: { colors: ["#AE1C28", "#FFFFFF", "#21468B"] },
    DE: { colors: ["#000000", "#DD0000", "#FFCE00"] },
    BE: { colors: ["#000000", "#FDDA24", "#EF3340"], vertical: true },
};

export default function Flag({ code }: { code: string }) {
    const flag = FLAGS[code];

    if (!flag) {
        return (
            <svg viewBox="0 0 24 24" className="h-5 w-7" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="#9CA3AF" strokeWidth="1.5" />
                <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" fill="none" stroke="#9CA3AF" strokeWidth="1.5" />
            </svg>
        );
    }

    const n = flag.colors.length;

    return (
        <svg viewBox="0 0 30 20" className="h-5 w-7 rounded-sm shadow-sm ring-1 ring-black/10" aria-hidden="true">
            {flag.colors.map((color, i) =>
                flag.vertical ? (
                    <rect key={i} x={(i * 30) / n} y="0" width={30 / n} height="20" fill={color} />
                ) : (
                    <rect key={i} x="0" y={(i * 20) / n} width="30" height={20 / n} fill={color} />
                )
            )}
        </svg>
    );
}