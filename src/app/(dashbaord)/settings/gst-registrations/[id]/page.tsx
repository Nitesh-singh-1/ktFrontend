import React, { Suspense } from "react";
import GstRegistrationDetailClient from "./GstRegistrationDetailClient";

// Static export requires generateStaticParams to list every id the user may
// visit directly. The real id is read client-side via `useParams`, so we
// pre-generate a wide stub range (1..500) that covers any realistic tenant's
// registration ids without needing a build-time DB query.
export function generateStaticParams() {
  return Array.from({ length: 500 }, (_, i) => ({ id: String(i + 1) }));
}

export default function GstRegistrationDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-16">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-fp-primary mx-auto" />
        </div>
      }
    >
      <GstRegistrationDetailClient />
    </Suspense>
  );
}
