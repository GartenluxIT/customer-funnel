export default function LeadsIcon({
    color = "#1E3A8A",
    symbolColor = "#E8B84A",
}: {
    color?: string;
    symbolColor?: string;
}) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <circle cx="32" cy="25" r="8" fill={symbolColor} />
            <path d="M17 47 C17 38 24 34 32 34 C40 34 47 38 47 47 Z" fill={symbolColor} />
        </svg>
    );
}