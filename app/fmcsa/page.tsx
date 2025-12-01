"use client";

import React, { useState, FormEvent } from "react";

type FmcsaResult = {
  isInactive?: boolean;
  carrierName: string | null;
  usdotNumber: string | null;
  mcNumber: string | null;
  entityType: string | null;
  usdotStatus: string | null;
  outOfServiceDate: string | null;
  mcs150FormDate: string | null;
  mcs150MileageYear: string | null;
  physicalAddress: string | null;
  mailingAddress: string | null;
  phone: string | null;
  powerUnits: string | null;
  drivers: string | null;
  operatingAuthorityStatus: string | null;
};

export default function FmcsaPage() {
  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState<"dot" | "mc">("dot");
  const [result, setResult] = useState<FmcsaResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    const trimmed = query.trim();
    if (!trimmed) {
      setError("Please enter a USDOT or MC number.");
      return;
    }

    try {
      setLoading(true);
      const paramName = searchType === "dot" ? "dot" : "mc";
      const res = await fetch(
        `/api/fmcsa?${paramName}=${encodeURIComponent(trimmed)}`
      );

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(
          data?.error || `Lookup failed with status ${res.status}`
        );
      }

      const data = (await res.json()) as FmcsaResult;
      setResult(data);
    } catch (err: any) {
      setError(err?.message || "Something went wrong while fetching data.");
    } finally {
      setLoading(false);
    }
  }

  const hasResult = !!result && !error;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-10 md:py-14">
        {/* Header */}
        <header className="mb-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900/70 border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Live FMCSA / SAFER Snapshot
          </div>

          <h1 className="mt-4 text-3xl md:text-4xl font-semibold tracking-tight text-slate-50">
            Carrier Lookup
          </h1>
          <p className="mt-2 text-sm md:text-base text-slate-300 max-w-2xl">
            Search the FMCSA SAFER database by{" "}
            <span className="font-semibold text-emerald-300">USDOT</span> or{" "}
            <span className="font-semibold text-emerald-300">MC</span> number to
            quickly check carrier status, operating authority, and basic
            profile.
          </p>
        </header>

        {/* Search Card */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 shadow-[0_0_40px_rgba(0,0,0,0.45)] backdrop-blur-md p-5 md:p-6 mb-8">
          <form onSubmit={handleSearch} className="space-y-4">
            {/* Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 uppercase tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                Search Mode
              </div>
              <div className="inline-flex rounded-full bg-slate-800/80 p-1 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setSearchType("dot")}
                  className={`px-3 py-1.5 text-xs md:text-sm rounded-full transition ${
                    searchType === "dot"
                      ? "bg-emerald-400 text-slate-900 font-semibold shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  USDOT
                </button>
                <button
                  type="button"
                  onClick={() => setSearchType("mc")}
                  className={`px-3 py-1.5 text-xs md:text-sm rounded-full transition ${
                    searchType === "mc"
                      ? "bg-emerald-400 text-slate-900 font-semibold shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  MC
                </button>
              </div>
            </div>

            {/* Input + Button */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    searchType === "dot"
                      ? "Enter USDOT number (e.g. 2614442)"
                      : "Enter MC number (digits only)"
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm md:text-base text-slate-50 placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-emerald-400/70 focus:border-emerald-400/70 transition"
                />
                <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-slate-500 text-xs md:text-sm">
                  {searchType === "dot" ? "USDOT" : "MC"}
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-400 px-5 py-3 text-sm md:text-base font-semibold text-slate-950 shadow-lg shadow-emerald-500/30 hover:bg-emerald-300 active:bg-emerald-500 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? "Searching..." : "Search Carrier"}
              </button>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-xl border border-red-500/50 bg-red-950/50 px-3 py-2.5 text-xs md:text-sm text-red-200">
                {error}
              </div>
            )}

            {/* Helper text */}
            <p className="text-[11px] md:text-xs text-slate-500">
              Data returned directly from FMCSA SAFER. For detailed enforcement
              or insurance records, always verify with official FMCSA systems.
            </p>
          </form>
        </section>

        {/* Result Section */}
        {hasResult && result && (
          <section className="space-y-5">
            {/* Summary Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 md:p-6 shadow-[0_0_40px_rgba(0,0,0,0.45)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-slate-800/80 px-3 py-1 text-[11px] font-medium text-slate-300 border border-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    FMCSA Snapshot
                    {result.usdotNumber && (
                      <span className="text-slate-500">
                        · USDOT {result.usdotNumber}
                      </span>
                    )}
                    {result.mcNumber && (
                      <span className="text-slate-500">
                        · MC {result.mcNumber}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-xl md:text-2xl font-semibold text-slate-50">
                    {result.carrierName || "Carrier record"}
                  </h2>

                  <div className="mt-1 flex flex-wrap gap-2 text-xs md:text-[13px] text-slate-400">
                    {result.entityType && (
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1 w-1 rounded-full bg-slate-500" />
                        {result.entityType}
                      </span>
                    )}
                    {result.physicalAddress && (
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1 w-1 rounded-full bg-slate-500" />
                        {result.physicalAddress}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  {/* Status pill */}
                  <div
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold border ${
                      result.isInactive || result.usdotStatus === "INACTIVE"
                        ? "bg-red-500/15 border-red-500/60 text-red-200"
                        : "bg-emerald-500/15 border-emerald-500/60 text-emerald-200"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        result.isInactive || result.usdotStatus === "INACTIVE"
                          ? "bg-red-400"
                          : "bg-emerald-400"
                      }`}
                    />
                    {result.isInactive || result.usdotStatus === "INACTIVE"
                      ? "INACTIVE"
                      : result.usdotStatus || "ACTIVE / UNKNOWN"}
                  </div>

                  {/* Operating Authority */}
                  {result.operatingAuthorityStatus && (
                    <div className="rounded-xl bg-slate-800/80 border border-slate-700 px-3 py-2 text-[11px] md:text-xs text-slate-200 max-w-xs text-right">
                      <div className="uppercase tracking-wide text-slate-400 text-[10px] mb-0.5">
                        Operating Authority
                      </div>
                      <div className="font-medium">
                        {result.operatingAuthorityStatus}
                      </div>
                      {result.outOfServiceDate && (
                        <div className="mt-1 text-[10px] text-slate-400">
                          Out of Service: {result.outOfServiceDate}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Detail Grid */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 md:p-6 shadow-[0_0_40px_rgba(0,0,0,0.35)]">
              <h3 className="text-sm md:text-base font-semibold text-slate-100 mb-4 flex items-center gap-2">
                Carrier Snapshot Details
                <span className="text-[11px] font-normal text-slate-500">
                  (Parsed from FMCSA SAFER HTML)
                </span>
              </h3>

              <div className="grid gap-3 md:gap-4 md:grid-cols-2">
                {[
                  ["Carrier Name", result.carrierName],
                  ["USDOT Number", result.usdotNumber],
                  ["MC/MX/FF Number", result.mcNumber],
                  ["Entity Type", result.entityType],
                  ["USDOT Status", result.usdotStatus],
                  ["Out of Service Date", result.outOfServiceDate],
                  ["MCS-150 Form Date", result.mcs150FormDate],
                  ["MCS-150 Mileage (Year)", result.mcs150MileageYear],
                  ["Operating Authority", result.operatingAuthorityStatus],
                  ["Physical Address", result.physicalAddress],
                  ["Mailing Address", result.mailingAddress],
                  ["Phone", result.phone],
                  ["Power Units", result.powerUnits],
                  ["Drivers", result.drivers],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-slate-800 bg-slate-950/40 px-3.5 py-3"
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        {label}
                      </div>
                      <div className="mt-1.5 text-sm md:text-[15px] font-medium text-slate-50 break-words">
                        {String(value)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        {/* Empty state when no result yet */}
        {!hasResult && !error && !loading && (
          <div className="mt-6 text-xs md:text-sm text-slate-500">
            Enter a USDOT or MC number above to view a live FMCSA snapshot.
          </div>
        )}
      </div>
    </div>
  );
}
