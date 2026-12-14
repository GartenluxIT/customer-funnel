export default function MicrosoftIcon({
    color = "#0078D4",
    symbolColor = "white",
}: {
    color?: string;
    symbolColor?: string;
}) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <g fill="none" stroke={symbolColor} strokeWidth="5" strokeLinecap="round">
                <circle cx="28.5" cy="28.5" r="10" />
                <path d="M36 36 L45 45" />
            </g>
        </svg>
    );
}