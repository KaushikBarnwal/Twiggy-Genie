import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-5">
        <img
          src="/logo.svg"
          alt="Twiggy Genie"
          width={48}
          height={48}
          className="mx-auto h-12 w-12 rounded-2xl shadow-sm"
        />
        <div className="space-y-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-orange-600">
            Error 404
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Page not found
          </h1>
          <p className="text-sm text-slate-600">
            The page you&apos;re looking for doesn&apos;t exist or may have moved.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            href="/"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition"
          >
            Back to Home
          </Link>
          <Link
            href="/login"
            className="rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 transition"
          >
            Try Demo
          </Link>
        </div>
      </div>
    </div>
  );
}
