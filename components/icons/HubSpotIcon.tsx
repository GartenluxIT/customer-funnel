export default function HubSpotIcon({ color = "#FF5C35" }: { color?: string }) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />

            <circle cx="31" cy="32" r="8" fill="white" />
            <circle cx="31" cy="32" r="3" fill={color} />

            <circle cx="47" cy="18" r="5" fill="white" />
            <circle cx="18" cy="46" r="4.5" fill="white" />
            <circle cx="48" cy="43" r="3.5" fill="white" />

            <path
                d="M31 25V14M31 39v8M38 25l7-5M38 35l7 6"
                fill="none"
                stroke="white"
                strokeWidth="5"
                strokeLinecap="round"
            />
        </svg>
    );
}
