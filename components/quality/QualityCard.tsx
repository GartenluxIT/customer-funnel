import { CARD, HOVER, TEXT_LABEL, TEXT_META } from "@/lib/styles";
import StatusLabel, { type StatusLevel } from "@/components/ui/StatusLabel";

/** A short check: what is measured, the outcome, a status and one line of explanation. */
export default function QualityCard({
    label,
    value,
    level,
    status,
    detail,
}: {
    label: string;
    value: string;
    level: StatusLevel;
    status: string;
    detail?: React.ReactNode;
}) {
    return (
        <div className={`flex flex-col gap-1.5 px-5 py-4 ${CARD} ${HOVER}`}>
            <span className={`truncate ${TEXT_LABEL}`} title={label}>
                {label}
            </span>
            <span className="text-xl font-semibold tabular-nums tracking-tight text-gray-900">{value}</span>
            <span className="text-xs">
                <StatusLabel level={level}>{status}</StatusLabel>
            </span>
            {detail && <span className={TEXT_META}>{detail}</span>}
        </div>
    );
}