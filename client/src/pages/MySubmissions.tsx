import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import ClaimStatusBadge from "@/components/ClaimStatusBadge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, ChevronRight, ClipboardCheck, Loader2, Plus } from "lucide-react";
import { Link } from "wouter";

export default function MySubmissions() {
  const { loading, isAuthenticated } = useAuth();
  const claims = trpc.review.mine.useQuery(undefined, { enabled: isAuthenticated });

  if (loading) return <div className="min-h-screen bg-[#08090c]" />;
  if (!isAuthenticated) {
    return <main className="grid min-h-screen place-items-center bg-[#08090c] px-5 text-center text-white"><div><ClipboardCheck className="mx-auto size-8 text-[#c9ff63]" /><h1 className="mt-5 text-3xl tracking-[-0.04em]">Your submission status is private.</h1><Button onClick={() => startLogin()} className="mt-7 rounded-full bg-[#c9ff63] text-[#111509]">Sign in to continue</Button></div></main>;
  }

  return (
    <main className="min-h-screen bg-[#08090c] px-5 py-7 text-white sm:px-8 lg:px-12">
      <div className="mx-auto max-w-4xl"><header className="flex items-center justify-between"><Link href="/" className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"><ArrowLeft className="size-4" /> Back to the record</Link><Link href="/submit" className="inline-flex items-center gap-2 rounded-full bg-[#c9ff63] px-4 py-2 text-xs font-medium text-[#111509] transition hover:bg-[#d8ff8d]"><Plus className="size-3.5" /> New submission</Link></header><section className="mt-14"><div className="eyebrow"><ClipboardCheck className="size-3.5" /> PRIVATE TRACKING</div><h1 className="mt-5 text-4xl font-medium tracking-[-0.055em] sm:text-5xl">Your submissions</h1><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">Only you and the owner can see the evidence attached to these entries.</p></section>
      <section className="mt-10 space-y-3">{claims.isLoading ? <div className="flex items-center gap-3 rounded-3xl border border-white/10 bg-white/[0.035] p-7 text-white/55"><Loader2 className="size-4 animate-spin" /> Loading your private records</div> : claims.data?.length ? claims.data.map((claim) => <article key={claim.id} className="group rounded-3xl border border-white/10 bg-white/[0.035] p-5 transition hover:border-white/20 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-mono text-[10px] uppercase tracking-[0.15em] text-white/40">Record #{String(claim.id).padStart(4, "0")} · {new Date(claim.createdAt).toLocaleDateString()}</p><h2 className="mt-3 text-lg font-medium">{claim.reviewerName} <span className="text-white/35">· {claim.starRating} star{claim.starRating === 1 ? "" : "s"}</span></h2></div><ClaimStatusBadge status={claim.status} /></div><p className="mt-4 line-clamp-2 text-sm leading-6 text-white/55">{claim.reviewText}</p><div className="mt-5 flex items-center gap-2 text-xs text-white/45"><span className="inline-block size-1.5 rounded-full bg-[#c9ff63]" /> {claim.validationSummary || "Evidence is awaiting screening."}<ChevronRight className="ml-auto size-4 opacity-0 transition group-hover:opacity-100" /></div>{claim.decisionNotes && <p className="mt-4 rounded-xl bg-white/[0.04] px-3 py-2 text-xs leading-5 text-white/55">Owner note: {claim.decisionNotes}</p>}</article>) : <div className="rounded-[2rem] border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center"><p className="text-white/55">You have not submitted any evidence yet.</p><Link href="/submit" className="mt-5 inline-flex items-center gap-2 text-sm text-[#c9ff63]">Document a review <ChevronRight className="size-4" /></Link></div>}</section></div>
    </main>
  );
}
