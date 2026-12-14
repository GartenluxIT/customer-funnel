export default function EuroIcon({
    color = "#003399",
    symbolColor = "#FFCC00",
}: {
    color?: string;
    symbolColor?: string;
}) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <g fill="none" stroke={symbolColor} strokeWidth="5" strokeLinecap="round">
                {/* de boog van de € */}
                <path d="M44 20 A15.6 15.6 0 1 0 44 44" />
                {/* de twee dwarsstrepen */}
                <path d="M13 28.5 H33" />
                <path d="M13 35.5 H33" />
            </g>
        </svg>
    );
}