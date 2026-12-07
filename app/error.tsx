"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="glass max-w-md rounded-3xl p-8">
        <div className="text-5xl">💣</div>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tightest text-white">The clock lost signal.</h1>
        <p className="mt-2 text-sm text-slate-400">We couldn&apos;t reach the vault. The countdown keeps running server-side.</p>
        <button onClick={reset} className="arcade arcade-emerald mt-6 h-12 px-6 text-sm">
          Reconnect
        </button>
      </div>
    </main>
  );
}
