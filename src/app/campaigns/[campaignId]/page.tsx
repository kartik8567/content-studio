"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { useCampaignAnalytics, useCampaignPreview, useSendCampaign } from "@/lib/hooks/crm";
import {
  ArrowLeft,
  MousePointerClick,
  Clock,
  ArrowDown,
  Users,
  Mail,
  BarChart3,
  Send,
} from "lucide-react";
import { ignoreTextSelection } from "@/utils/shared/selection.utils";

type Tab = "analytics" | "preview";

export default function CampaignDetailPage() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const router = useRouter();
  const id = parseInt(campaignId, 10);
  const [tab, setTab] = useState<Tab>("analytics");

  const { data, isLoading } = useCampaignAnalytics(id);
  const { data: preview, isLoading: previewLoading } = useCampaignPreview(id);
  const sendMutation = useSendCampaign();

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <p className="text-center py-12 text-base-content/50">Campaign not found.</p>
      </div>
    );
  }

  const { campaign, summary, recipients } = data;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.push(routes.crm.campaigns())} className="btn btn-ghost btn-sm">
          <ArrowLeft size={16} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{campaign.name}</h1>
          <p className="text-base-content/60 text-sm">
            {campaign.kpiBasket} / {campaign.kpiTopic?.replace(/_/g, " ")} &middot;{" "}
            <span className={`badge badge-sm ${campaign.status === "sent" ? "badge-success" : "badge-ghost"}`}>
              {campaign.status}
            </span>
          </p>
        </div>
        {campaign.status === "draft" && (
          <button
            className="btn btn-primary btn-sm gap-2"
            onClick={() => {
              if (confirm(`Send to ${preview?.recipientCount ?? "?"} contacts?`)) {
                sendMutation.mutateAsync(campaign.id);
              }
            }}
            disabled={sendMutation.isPending}
          >
            <Send size={14} /> {sendMutation.isPending ? "Sending..." : "Send Campaign"}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs tabs-bordered mb-6">
        <button
          className={`tab gap-2 ${tab === "preview" ? "tab-active" : ""}`}
          onClick={() => setTab("preview")}
        >
          <Mail size={14} /> Email Preview
        </button>
        <button
          className={`tab gap-2 ${tab === "analytics" ? "tab-active" : ""}`}
          onClick={() => setTab("analytics")}
        >
          <BarChart3 size={14} /> Analytics
        </button>
      </div>

      {tab === "preview" && (
        <div>
          {previewLoading ? (
            <div className="flex justify-center py-12">
              <span className="loading loading-spinner loading-lg" />
            </div>
          ) : preview ? (
            <div>
              <div className="flex items-center gap-4 mb-4 text-sm">
                <span className="font-semibold">Subject:</span>
                <span className="text-base-content/70">{preview.subject}</span>
                <span className="ml-auto badge badge-ghost">
                  <Users size={12} className="mr-1" /> {preview.recipientCount} recipients
                </span>
              </div>
              <div className="border border-base-300 rounded-lg overflow-hidden bg-white">
                <iframe
                  srcDoc={preview.html}
                  className="w-full border-0"
                  style={{ minHeight: 500 }}
                  title="Email preview"
                  sandbox=""
                />
              </div>
              <p className="text-xs text-base-content/50 mt-2">
                This is a preview with sample data. Actual emails will use each contact&apos;s name and a unique tracking link.
              </p>
            </div>
          ) : (
            <p className="text-base-content/50">Unable to load preview.</p>
          )}
        </div>
      )}

      {tab === "analytics" && (
        <div>
          {/* Summary stats */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            <div className="stat bg-base-100 border border-base-300 rounded-lg p-4">
              <div className="stat-title text-xs flex items-center gap-1"><Users size={12} /> Recipients</div>
              <div className="stat-value text-lg">{summary.totalRecipients}</div>
            </div>
            <div className="stat bg-base-100 border border-base-300 rounded-lg p-4">
              <div className="stat-title text-xs flex items-center gap-1"><MousePointerClick size={12} /> Clicked</div>
              <div className="stat-value text-lg">{summary.clickedCount}</div>
              <div className="stat-desc text-xs">{summary.clickRate}% rate</div>
            </div>
            <div className="stat bg-base-100 border border-base-300 rounded-lg p-4">
              <div className="stat-title text-xs flex items-center gap-1"><Clock size={12} /> Avg Time</div>
              <div className="stat-value text-lg">{Math.round(summary.avgTimeSeconds / 60)}m</div>
            </div>
            <div className="stat bg-base-100 border border-base-300 rounded-lg p-4">
              <div className="stat-title text-xs flex items-center gap-1"><ArrowDown size={12} /> Avg Scroll</div>
              <div className="stat-value text-lg">{summary.avgScrollPercent}%</div>
            </div>
            <div className="stat bg-base-100 border border-base-300 rounded-lg p-4">
              <div className="stat-title text-xs">Engagements</div>
              <div className="stat-value text-lg">{summary.totalEngagements}</div>
            </div>
          </div>

          {/* Recipients table */}
          <h2 className="text-lg font-semibold mb-3">BD Follow-up List</h2>
          <p className="text-sm text-base-content/60 mb-4">
            Sorted by engagement score. Higher score = stronger signal for follow-up.
          </p>

          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Contact</th>
                  <th>Email</th>
                  <th>Clicked</th>
                  <th>Time Spent</th>
                  <th>Scroll</th>
                  <th>Sections</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((r) => (
                  <tr key={r.contactId} className="hover">
                    <td>
                      <button
                        className="link link-primary text-sm"
                        onClick={ignoreTextSelection(() => router.push(routes.crm.contact(String(r.contactId))))}
                      >
                        {r.contactName}
                      </button>
                    </td>
                    <td className="text-xs text-base-content/60">{r.contactEmail}</td>
                    <td>
                      {r.clickedAt ? (
                        <span className="badge badge-success badge-xs">Yes</span>
                      ) : (
                        <span className="badge badge-ghost badge-xs">No</span>
                      )}
                    </td>
                    <td className="text-sm">
                      {r.engagement
                        ? `${Math.round(r.engagement.timeSpentSeconds / 60)}m ${r.engagement.timeSpentSeconds % 60}s`
                        : "-"}
                    </td>
                    <td className="text-sm">
                      {r.engagement ? `${r.engagement.scrollDepthPercent}%` : "-"}
                    </td>
                    <td className="text-xs">
                      {r.engagement?.sectionsViewed?.join(", ") || "-"}
                    </td>
                    <td>
                      <span
                        className={`badge badge-sm ${
                          r.engagementScore >= 4
                            ? "badge-success"
                            : r.engagementScore >= 2
                              ? "badge-warning"
                              : "badge-ghost"
                        }`}
                      >
                        {r.engagementScore}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {recipients.length === 0 && (
            <div className="text-center py-8 text-base-content/50">
              No engagement data yet. Recipients will appear here after the campaign is sent.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
