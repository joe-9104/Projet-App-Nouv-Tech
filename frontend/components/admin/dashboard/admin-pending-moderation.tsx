"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ExternalLink, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { SectionHeader, Surface } from "@/components/ui/surface";
import { conceptsApi, type BackendConceptProposal } from "@/features/concepts/concepts.api";
import { ApiError } from "@/lib/api/errors";
import { timeAgo } from "@/lib/utils";

export interface AdminPendingModerationProps {
  proposals: BackendConceptProposal[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onModerated: () => void;
}

export function AdminPendingModeration({
  proposals,
  isLoading,
  isError,
  onRetry,
  onModerated,
}: AdminPendingModerationProps) {
  const [busyId, setBusyId] = useState<number | null>(null);

  const pending = (proposals ?? []).filter((p) => p.status === "pending");
  const visible = pending.slice(0, 6);

  async function handleApprove(proposal: BackendConceptProposal) {
    if (busyId !== null) return;
    setBusyId(proposal.id);
    try {
      if (proposal.reason_type === "ambiguous") {
        const candidate = proposal.candidate_concepts?.[0];
        if (!candidate) {
          toast.info("Open Review to select an existing concept for this ambiguous proposal.");
          return;
        }
        await conceptsApi.approveExistingProposal(proposal.id, {
          concept_id: candidate.id,
          mapping_confidence: "high",
        });
        toast.success("Proposal approved & linked", {
          description: `${proposal.candidate_label} → ${candidate.nom}`,
        });
      } else {
        await conceptsApi.createConceptFromProposal(proposal.id, {
          code: proposal.normalized_code,
          nom: proposal.candidate_label,
        });
        toast.success("Proposal approved & added to catalog", {
          description: proposal.candidate_label,
        });
      }
      onModerated();
    } catch (err) {
      toast.error("Could not approve proposal", {
        description: err instanceof ApiError ? err.message : "Open full moderation view to resolve.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(proposal: BackendConceptProposal) {
    if (busyId !== null) return;
    setBusyId(proposal.id);
    try {
      await conceptsApi.rejectProposal(proposal.id);
      toast.success("Proposal rejected", {
        description: proposal.candidate_label,
      });
      onModerated();
    } catch (err) {
      toast.error("Could not reject proposal", {
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Surface className="overflow-hidden">
      <div className="border-b border-line p-5 sm:px-6">
        <SectionHeader
          eyebrow="Priority Moderation Queue"
          title="Pending Moderation"
          description="Review AI-proposed pedagogical concepts before they enter the canonical catalog."
          action={
            <div className="flex items-center gap-2">
              {!isLoading && !isError && (
                <Badge tone={pending.length > 0 ? "warning" : "success"} className="font-mono tabular">
                  {pending.length} pending
                </Badge>
              )}
              <Button asChild variant="secondary" size="xs">
                <Link href="/concepts/proposals">
                  View All Proposals
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            </div>
          }
        />
      </div>

      <div className="p-5 sm:p-6">
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            className="py-8"
            title="Could not load pending proposals"
            description="Check your administrator session and retry."
            onRetry={onRetry}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="Moderation queue is clear"
            description="No AI-generated concept proposals are waiting for review right now."
            className="rounded-lg border border-dashed border-line bg-canvas/50"
          />
        ) : (
          <div className="divide-y divide-line-subtle rounded-lg border border-line">
            {visible.map((proposal) => {
              const isBusy = busyId === proposal.id;
              return (
                <div
                  key={proposal.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-canvas/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-fg">{proposal.candidate_label}</p>
                      <Badge tone="warning" className="text-[10px]">
                        Pending
                      </Badge>
                      <Badge tone="neutral" className="font-mono text-[10px]">
                        LLM · {proposal.reason_type}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-fg-2">
                      {proposal.question?.text
                        ? `Question: "${proposal.question.text}"`
                        : `Code: ${proposal.normalized_code}`}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-fg-3">
                      Submitted {timeAgo(proposal.created_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <Button asChild variant="ghost" size="xs">
                      <Link href="/concepts/proposals">
                        <ExternalLink className="size-3" aria-hidden />
                        Review
                      </Link>
                    </Button>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={busyId !== null}
                      loading={isBusy}
                      onClick={() => void handleReject(proposal)}
                      className="text-danger-ink hover:border-danger/40 hover:bg-danger-bg/60"
                    >
                      <X className="size-3.5" aria-hidden />
                      Reject
                    </Button>
                    <Button
                      variant="gold"
                      size="xs"
                      disabled={busyId !== null}
                      loading={isBusy}
                      onClick={() => void handleApprove(proposal)}
                    >
                      <Check className="size-3.5" aria-hidden />
                      Approve
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Surface>
  );
}
