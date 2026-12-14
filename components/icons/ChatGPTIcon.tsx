export default function ChatGPTIcon({
    color = "#10A37F",
    symbolColor = "white",
}: {
    color?: string;
    symbolColor?: string;
}) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            {/* tekstballon met staartje */}
            <rect x="15" y="17" width="34" height="23" rx="7" fill={symbolColor} />
            <path d="M23 38 L23 48 L33 39 Z" fill={symbolColor} />
            {/* drie puntjes: "aan het typen" */}
            <circle cx="24" cy="28.5" r="2.6" fill={color} />
            <circle cx="32" cy="28.5" r="2.6" fill={color} />
            <circle cx="40" cy="28.5" r="2.6" fill={color} />
        </svg>
    );
}