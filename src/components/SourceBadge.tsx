import { SOURCE_META } from "@/lib/format";
import type { CountSource } from "@/lib/types";

export function SourceBadge({ source }: { source: CountSource }) {
  const meta = SOURCE_META[source];
  return (
    <span title={meta.title} className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}
