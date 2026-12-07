export default function FacebookIcon({ color = "#1877F2" }: { color?: string }) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <rect x="18" y="34" width="7" height="12" rx="1.5" fill="white" />
            <rect x="28.5" y="26" width="7" height="20" rx="1.5" fill="white" />
            <rect x="39" y="18" width="7" height="28" rx="1.5" fill="white" />
        </svg>
    );
}