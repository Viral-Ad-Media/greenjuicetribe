"use client";

import Link from "next/link";

// Shown if the database is unreachable or not set up yet, instead of a blank crash page.
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="font-display text-5xl font-black text-leaf-500">Oops</p>
      <h1 className="mt-4 font-display text-3xl font-black">We couldn&apos;t load this page.</h1>
      <p className="mt-3 text-ink/70">Please try again in a moment.</p>
      <div className="mt-8 flex gap-3">
        <button onClick={reset} className="rounded-full bg-leaf-600 px-5 py-2.5 font-semibold text-white hover:bg-leaf-700">Try again</button>
        <Link href="/" className="rounded-full bg-white px-5 py-2.5 font-semibold text-leaf-800 ring-1 ring-leaf-200 hover:bg-leaf-100">Home</Link>
      </div>
    </div>
  );
}
