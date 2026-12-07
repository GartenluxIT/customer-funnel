export default function GoogleIcon({ color = "#BBBBBB" }: { color?: string }) {
    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <circle cx="32" cy="32" r="32" fill={color} />
            <rect x="28.5" y="16" width="7" height="32" rx="1.5" fill="white" />
            <rect x="16" y="28.5" width="32" height="7" rx="1.5" fill="white" />
        </svg>
    );
}