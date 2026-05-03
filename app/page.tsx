"use client";

import { Camera, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";

type ComparisonRow = {
  originalLabel: string;
  decodedLabel: string;
  referenceItem: string | null;
  quotedPrice: number;
  referenceMarketPrice: number | null;
  difference: number | null;
  potentialSavings: number;
  status: "OVERCHARGED" | "FAIR" | "UNDER_MARKET" | "NO_REFERENCE";
};

type AuditResponse = {
  category: "AUTOMOTIVE" | "CONSTRUCTION";
  summary: string;
  totalPotentialSavings: number;
  comparisons: ComparisonRow[];
};

const formatPKR = (value: number): string => `PKR ${value.toLocaleString("en-PK")}`;

const statusClassMap: Record<ComparisonRow["status"], string> = {
  OVERCHARGED: "text-rose-400 border-rose-500/40 bg-rose-500/10",
  FAIR: "text-slate-300 border-slate-500/50 bg-slate-500/10",
  UNDER_MARKET: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  NO_REFERENCE: "text-amber-300 border-amber-500/40 bg-amber-500/10",
};

export default function Home() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [auditResult, setAuditResult] = useState<AuditResponse | null>(null);

  const onImageSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setSelectedImage(file);
    setAuditResult(null);
    setErrorMessage(null);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const analyzeParchee = async () => {
    if (!selectedImage) {
      setErrorMessage("Please select a parchee image first.");
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setAuditResult(null);

    try {
      const formData = new FormData();
      formData.append("parchee", selectedImage);

      const response = await fetch("/api/audit", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as AuditResponse | { error: string };

      if (!response.ok || "error" in payload) {
        throw new Error(
          "error" in payload ? payload.error : "Failed to audit the uploaded parchee.",
        );
      }

      setAuditResult(payload);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unexpected error while auditing bill.",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="relative overflow-hidden border-b border-slate-800">
        <div className="peshawar-pattern absolute inset-0 opacity-35" />
        <div className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Asaan Audit</h1>
            <p className="text-xs text-slate-300">Informal Economy Shield</p>
          </div>
          <ShieldCheck className="h-6 w-6 text-emerald-400" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-5">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-xl">
          <p className="mb-3 text-sm text-slate-300">
            Upload a handwritten parchee to decode local slang and detect overcharging in
            seconds.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={onImageSelected}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mx-auto flex w-full max-w-sm items-center justify-center gap-3 rounded-2xl border border-slate-700 bg-slate-800 px-6 py-6 text-lg font-semibold transition hover:bg-slate-700"
          >
            <Camera className="h-6 w-6" />
            Scan Parchee
          </button>

          {previewUrl && (
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-700">
              {/* blob preview URL is user-local and unsuitable for next/image optimization */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Parchee preview" className="h-52 w-full object-cover" />
            </div>
          )}

          <button
            type="button"
            onClick={analyzeParchee}
            disabled={isProcessing || !selectedImage}
            className="mt-4 w-full rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300"
          >
            {isProcessing ? "Analyzing..." : "Run Financial Health Check"}
          </button>

          {errorMessage && (
            <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              {errorMessage}
            </p>
          )}
        </section>

        {isProcessing && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="mb-3 text-sm font-medium text-emerald-300">Processing Slang...</p>
            <div className="space-y-2">
              <div className="h-4 animate-pulse rounded bg-slate-700" />
              <div className="h-4 w-11/12 animate-pulse rounded bg-slate-700" />
              <div className="h-4 w-9/12 animate-pulse rounded bg-slate-700" />
            </div>
          </section>
        )}

        {auditResult && (
          <section className="space-y-4">
            <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Financial Health Check
              </p>
              <p
                className={`mt-2 text-3xl font-bold ${
                  auditResult.totalPotentialSavings > 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                {formatPKR(auditResult.totalPotentialSavings)}
              </p>
              <p className="mt-1 text-sm text-slate-300">{auditResult.summary}</p>
              <p className="mt-3 inline-flex rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200">
                Category: {auditResult.category}
              </p>
            </article>

            <article className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-800/80 text-xs uppercase tracking-wide text-slate-300">
                    <tr>
                      <th className="px-3 py-3">Item</th>
                      <th className="px-3 py-3">Decoded</th>
                      <th className="px-3 py-3">Quoted</th>
                      <th className="px-3 py-3">Market</th>
                      <th className="px-3 py-3">Savings</th>
                      <th className="px-3 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditResult.comparisons.map((row, index) => (
                      <tr key={`${row.originalLabel}-${index}`} className="border-t border-slate-800">
                        <td className="px-3 py-3">{row.originalLabel}</td>
                        <td className="px-3 py-3 text-slate-300">{row.decodedLabel}</td>
                        <td className="px-3 py-3">{formatPKR(row.quotedPrice)}</td>
                        <td className="px-3 py-3">
                          {row.referenceMarketPrice !== null
                            ? formatPKR(row.referenceMarketPrice)
                            : "N/A"}
                        </td>
                        <td className="px-3 py-3 text-emerald-300">
                          {formatPKR(row.potentialSavings)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${statusClassMap[row.status]}`}
                          >
                            {row.status.replaceAll("_", " ")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
