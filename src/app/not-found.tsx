import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-fp-background dark:bg-slate-950 p-6">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl border border-fp-border-light dark:border-slate-800 shadow-sm p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-fp-primary-soft dark:bg-slate-800 border border-fp-border dark:border-slate-700 flex items-center justify-center text-fp-primary">
          <Compass className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-3xl font-black text-fp-text-primary dark:text-white tracking-tight">404</h1>
          <p className="text-sm text-fp-text-secondary dark:text-slate-400">
            We couldn't find the page you're looking for. It may have been moved or no longer exists.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-fp-primary hover:bg-fp-primary-dark text-white font-bold rounded-xl text-sm transition cursor-pointer"
        >
          <Home className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
