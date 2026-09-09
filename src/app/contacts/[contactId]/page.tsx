"use client";

import { use } from "react";
import Link from "next/link";
import { ArrowLeft, UserRound } from "lucide-react";

// SANDBOX STUB. In production this is the full contact record at
// /crm/contacts/[contactId]. The campaign analytics table links here from the
// BD follow-up list; the record itself is outside this sandbox's scope.
export default function ContactStubPage({
  params,
}: {
  params: Promise<{ contactId: string }>;
}) {
  const { contactId } = use(params);
  return (
    <div className="mx-auto max-w-6xl p-6 space-y-5">
      <Link
        href="/campaigns"
        className="inline-flex items-center gap-1.5 text-sm text-neutral hover:text-base-content"
      >
        <ArrowLeft size={15} /> Campaigns
      </Link>
      <div className="border border-dashed border-base-300 rounded-lg p-10 text-center">
        <UserRound size={28} className="mx-auto text-neutral mb-3" />
        <p className="text-sm font-semibold">Contact #{contactId}</p>
        <p className="text-sm text-neutral mt-1">
          The full contact record lives in the production CRM and is outside this sandbox&apos;s scope.
        </p>
      </div>
    </div>
  );
}
