type Props = {
    colors?: [string, string, string, string]; // linksboven, rechtsboven, linksonder, rechtsonder
};

export default function GoogleIcon({
    colors = ["#F5B400", "#E5483B", "#2FA84F", "#3B7DE0"],
}: Props) {
    const [lb, rb, lo, ro] = colors;

    return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
            <defs>
                <clipPath id="tegel">
                    <rect x="4" y="4" width="56" height="56" rx="12" />
                </clipPath>
                <filter id="schaduw" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="1.5" dy="2" stdDeviation="1.5" floodOpacity="0.2" />
                </filter>
            </defs>

            <g filter="url(#schaduw)">
                <g clipPath="url(#tegel)">
                    <rect x="4" y="4" width="28" height="28" fill={lb} />
                    <rect x="32" y="4" width="28" height="28" fill={rb} />
                    <rect x="4" y="32" width="28" height="28" fill={lo} />
                    <rect x="32" y="32" width="28" height="28" fill={ro} />
                </g>
            </g>
        </svg>
    );
}