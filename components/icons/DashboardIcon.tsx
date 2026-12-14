export default function DashboardIcon({ color = "#34eeaa" }: { color?: string }) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <rect x="22" y="18" width="7" height="28" rx="1.5" fill="white" />
            <rect x="35" y="18" width="7" height="28" rx="1.5" fill="white" />
        </svg>
    );
}