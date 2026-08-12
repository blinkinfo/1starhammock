import { cn } from "@/lib/utils";

export default function ClaimStatusBadge({ status }: { status: "pending" | "approved" | "rejected" }) {
  const className = {
    pending: "border-amber-300/20 bg-amber-300/10 text-amber-200",
    approved: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
    rejected: "border-rose-300/20 bg-rose-300/10 text-rose-200",
  }[status];

  return <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em]", className)}>{status}</span>;
}
