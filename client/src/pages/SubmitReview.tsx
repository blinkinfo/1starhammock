import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import ClaimStatusBadge from "@/components/ClaimStatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, CheckCircle2, FileImage, Info, Loader2, LockKeyhole, ShieldCheck, Upload } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useLocation } from "wouter";

const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

function fileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read that screenshot."));
    reader.readAsDataURL(file);
  });
}

export default function SubmitReview() {
  const { user, loading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [reviewerName, setReviewerName] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [starRating, setStarRating] = useState("1");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = trpc.review.submit.useMutation({
    onSuccess: async () => {
      await utils.review.mine.invalidate();
      await utils.review.stats.invalidate();
      setLocation("/my-submissions");
    },
    onError: (reason) => setError(reason.message),
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!file) {
      setError("Attach a screenshot of the published review before submitting.");
      return;
    }
    if (!allowedTypes.includes(file.type) || file.size > 6 * 1024 * 1024) {
      setError("Use a PNG, JPEG, or WebP screenshot smaller than 6 MB.");
      return;
    }
    try {
      const screenshotDataUrl = await fileAsDataUrl(file);
      submit.mutate({ reviewerName, googleProfileUrl: profileUrl, reviewText, starRating: Number(starRating), screenshotDataUrl });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to prepare your screenshot.");
    }
  }

  if (loading) return <div className="min-h-screen bg-[#08090c]" />;

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-[#08090c] px-5 py-10 text-white sm:px-8">
        <div className="mx-auto max-w-xl">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"><ArrowLeft className="size-4" /> Back to the record</Link>
          <section className="mt-16 rounded-[2rem] border border-white/10 bg-white/[0.035] p-8 shadow-2xl shadow-black/30 sm:p-12">
            <LockKeyhole className="size-8 text-[#c9ff63]" />
            <h1 className="mt-8 text-3xl font-medium tracking-[-0.04em]">Sign in to submit evidence.</h1>
            <p className="mt-4 max-w-md text-sm leading-7 text-white/55">A secure account lets you follow the status of your own submission. Evidence is kept out of the public record.</p>
            <Button onClick={() => startLogin()} className="mt-8 h-12 rounded-full bg-[#c9ff63] px-6 text-[#111509] hover:bg-[#d8ff8d]">Continue securely</Button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#08090c] px-5 py-7 text-white sm:px-8 lg:px-12">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"><ArrowLeft className="size-4" /> Back to the record</Link>
          <Link href="/my-submissions" className="rounded-full border border-white/10 px-4 py-2 text-xs text-white/75 transition hover:border-white/25 hover:text-white">My submissions</Link>
        </header>

        <section className="mt-12 grid gap-8 lg:grid-cols-[1fr_0.62fr]">
          <div>
            <div className="eyebrow"><ShieldCheck className="size-3.5" /> PRIVATE EVIDENCE INTAKE</div>
            <h1 className="mt-5 text-4xl font-medium leading-[0.96] tracking-[-0.055em] sm:text-5xl">Document what you posted.</h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/55">This flow records independent feedback for review. It does not request a particular rating. Your Google profile URL is used only as a one-way duplicate check and is not stored in readable form.</p>
          </div>
          <aside className="rounded-3xl border border-[#c9ff63]/15 bg-[#c9ff63]/[0.055] p-5 text-sm leading-6 text-white/65">
            <Info className="mb-3 size-5 text-[#c9ff63]" />
            <p>Upload an unedited screenshot that clearly shows the business, your review text, your visible identity, and the rating you chose.</p>
          </aside>
        </section>

        <form onSubmit={handleSubmit} className="mt-10 space-y-6 rounded-[2rem] border border-white/10 bg-white/[0.035] p-6 sm:p-9">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2.5"><Label htmlFor="reviewerName">Name shown on the review</Label><Input id="reviewerName" value={reviewerName} onChange={(event) => setReviewerName(event.target.value)} required maxLength={200} placeholder="Your visible Google name" /></div>
            <div className="space-y-2.5"><Label htmlFor="rating">Rating you chose</Label><select id="rating" value={starRating} onChange={(event) => setStarRating(event.target.value)} className="field-control" aria-label="Rating shown on your review">{[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? "" : "s"}</option>)}</select></div>
          </div>
          <div className="space-y-2.5"><Label htmlFor="profileUrl">Google profile URL</Label><Input id="profileUrl" type="url" value={profileUrl} onChange={(event) => setProfileUrl(event.target.value)} required placeholder="https://www.google.com/maps/contrib/..." /><p className="text-xs leading-5 text-white/40">Only a SHA-256 duplicate-check value is retained. The original URL is not stored.</p></div>
          <div className="space-y-2.5"><Label htmlFor="reviewText">Review text as posted</Label><Textarea id="reviewText" value={reviewText} onChange={(event) => setReviewText(event.target.value)} required maxLength={4000} rows={6} placeholder="Paste the text exactly as it appears in your published review." /></div>
          <div className="space-y-2.5"><Label htmlFor="screenshot">Screenshot proof</Label><label htmlFor="screenshot" className="flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-white/15 bg-black/15 p-4 transition hover:border-[#c9ff63]/40 hover:bg-[#c9ff63]/[0.04]"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.07]"><FileImage className="size-5 text-[#c9ff63]" /></span><span className="min-w-0"><span className="block truncate text-sm text-white">{file ? file.name : "Choose PNG, JPEG, or WebP"}</span><span className="mt-1 block text-xs text-white/45">Maximum file size: 6 MB</span></span><Upload className="ml-auto size-4 text-white/45" /><input id="screenshot" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label></div>
          {error && <p className="rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">{error}</p>}
          <div className="flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-md text-xs leading-5 text-white/40">Automated screening checks visible evidence for relevance and obvious manipulation. An owner makes the final decision.</p><Button type="submit" disabled={submit.isPending} className="h-12 rounded-full bg-[#c9ff63] px-6 text-[#111509] hover:bg-[#d8ff8d]">{submit.isPending ? <><Loader2 className="mr-2 size-4 animate-spin" /> Screening evidence</> : <><CheckCircle2 className="mr-2 size-4" /> Submit privately</>}</Button></div>
        </form>
      </div>
    </main>
  );
}
