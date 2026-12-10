"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Filter,
  Link2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  conceptsApi,
  type BackendConcept,
  type BackendConceptProposal,
  type BackendQuestionConcept,
} from "@/features/concepts/concepts.api";
import { useAuth } from "@/features/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { TabList, Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { formatDate } from "@/lib/utils";

type TabKey = "catalog" | "proposals" | "mappings" | "rejected";

function confidenceTone(conf: "high" | "medium" | "low") {
  if (conf === "high") return "success" as const;
  if (conf === "medium") return "info" as const;
  return "warning" as const;
}

export function ConceptsAdminView({ initialTab = "catalog" }: { initialTab?: TabKey }) {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.is_staff || user?.is_superuser);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);

  // Catalog server-side pagination, search, filters, sorting
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [ordering, setOrdering] = useState("-created_at");
  const [hasQuestionsFilter, setHasQuestionsFilter] = useState<"all" | "true" | "false">("all");
  const [hasAliasesFilter, setHasAliasesFilter] = useState<"all" | "true" | "false">("all");
  const [dateRange, setDateRange] = useState<"all" | "today" | "7d" | "30d" | "custom">("all");
  const [customDate, setCustomDate] = useState("");
  const [inspectedConcept, setInspectedConcept] = useState<BackendConcept | null>(null);

  // Concept create / edit form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingConcept, setEditingConcept] = useState<BackendConcept | null>(null);
  const [formCode, setFormCode] = useState("");
  const [formNom, setFormNom] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formAliases, setFormAliases] = useState("");

  // Proposal moderation state
  const [proposalStatusFilter, setProposalStatusFilter] = useState<string>("pending");
  const [selectedTargetConcept, setSelectedTargetConcept] = useState<Record<number, string>>({});

  // QuestionConcept inspector state
  const [mappingSearch, setMappingSearch] = useState("");
  const [mappingConfidenceFilter, setMappingConfidenceFilter] = useState("all");
  const [mappingSourceFilter, setMappingSourceFilter] = useState("all");
  const [editingMappingId, setEditingMappingId] = useState<number | null>(null);
  const [editMappingConceptId, setEditMappingConceptId] = useState<string>("");
  const [editMappingConfidence, setEditMappingConfidence] = useState<"high" | "medium" | "low">("high");

  const { createdAfter, createdBefore } = useMemo(() => {
    const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);
    if (dateRange === "today") {
      const today = toIsoDate(new Date());
      return { createdAfter: today, createdBefore: today };
    }
    if (dateRange === "7d") {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      return { createdAfter: toIsoDate(d), createdBefore: undefined };
    }
    if (dateRange === "30d") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      return { createdAfter: toIsoDate(d), createdBefore: undefined };
    }
    if (dateRange === "custom" && customDate) {
      return { createdAfter: customDate, createdBefore: customDate };
    }
    return { createdAfter: undefined, createdBefore: undefined };
  }, [dateRange, customDate]);

  const conceptsQuery = useQuery({
    queryKey: [
      "learning",
      "concepts",
      search,
      page,
      pageSize,
      ordering,
      hasQuestionsFilter,
      hasAliasesFilter,
      createdAfter,
      createdBefore,
    ],
    queryFn: () =>
      conceptsApi.listConcepts({
        search,
        page,
        page_size: pageSize,
        ordering,
        has_questions: hasQuestionsFilter,
        has_aliases: hasAliasesFilter,
        created_after: createdAfter,
        created_before: createdBefore,
      }),
    staleTime: 20_000,
    retry: false,
  });

  const allConceptsQuery = useQuery({
    queryKey: ["learning", "concepts", "all-dropdown"],
    queryFn: () => conceptsApi.listConcepts({ page: 1, page_size: 100, ordering: "nom" }),
    enabled: isAdmin && (activeTab === "proposals" || activeTab === "mappings"),
    staleTime: 30_000,
    retry: false,
  });

  const proposalsQuery = useQuery({
    queryKey: ["learning", "proposals", proposalStatusFilter],
    queryFn: () => conceptsApi.listProposals(proposalStatusFilter === "all" ? undefined : proposalStatusFilter),
    enabled: isAdmin && activeTab === "proposals",
    staleTime: 15_000,
    retry: false,
  });

  const mappingsQuery = useQuery({
    queryKey: ["learning", "question-concepts", mappingSearch, mappingConfidenceFilter, mappingSourceFilter],
    queryFn: () =>
      conceptsApi.listQuestionConcepts({
        q: mappingSearch,
        confidence: mappingConfidenceFilter,
        source: mappingSourceFilter,
      }),
    enabled: isAdmin && activeTab === "mappings",
    staleTime: 15_000,
    retry: false,
  });

  const rejectedQuery = useQuery({
    queryKey: ["learning", "rejected-observations"],
    queryFn: () => conceptsApi.listRejectedObservations(),
    enabled: isAdmin && activeTab === "rejected",
    staleTime: 15_000,
    retry: false,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["learning", "concepts"] });
    void queryClient.invalidateQueries({ queryKey: ["learning", "proposals"] });
    void queryClient.invalidateQueries({ queryKey: ["learning", "question-concepts"] });
  };

  const createConceptMutation = useMutation({
    mutationFn: conceptsApi.createConcept,
    onSuccess: (created) => {
      toast.success(`Concept "${created.nom}" created`);
      setShowCreateForm(false);
      resetConceptForm();
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not create concept"),
  });

  const updateConceptMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<{ code: string; nom: string; description: string; aliases: string[] }>;
    }) => conceptsApi.updateConcept(id, data),
    onSuccess: (updated) => {
      toast.success(`Concept "${updated.nom}" updated`);
      setEditingConcept(null);
      resetConceptForm();
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not update concept"),
  });

  const deleteConceptMutation = useMutation({
    mutationFn: (id: number) => conceptsApi.deleteConcept(id),
    onSuccess: () => {
      toast.success("Concept deleted");
      setInspectedConcept(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not delete concept"),
  });

  const approveExistingMutation = useMutation({
    mutationFn: ({ id, conceptId }: { id: number; conceptId: number }) =>
      conceptsApi.approveExistingProposal(id, { concept_id: conceptId, mapping_confidence: "high" }),
    onSuccess: () => {
      toast.success("Proposal linked to existing concept");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not approve proposal"),
  });

  const createFromProposalMutation = useMutation({
    mutationFn: (id: number) => conceptsApi.createConceptFromProposal(id),
    onSuccess: () => {
      toast.success("New concept created and proposal approved");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not create concept from proposal"),
  });

  const rejectProposalMutation = useMutation({
    mutationFn: (id: number) => conceptsApi.rejectProposal(id),
    onSuccess: () => {
      toast.success("Proposal rejected");
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not reject proposal"),
  });

  const updateMappingMutation = useMutation({
    mutationFn: ({
      id,
      concept_id,
      mapping_confidence,
    }: {
      id: number;
      concept_id: number;
      mapping_confidence: "high" | "medium" | "low";
    }) => conceptsApi.updateQuestionConcept(id, { concept_id, mapping_confidence, source: "manual" }),
    onSuccess: () => {
      toast.success("Question-Concept link updated");
      setEditingMappingId(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message || "Could not update mapping"),
  });

  function resetConceptForm() {
    setFormCode("");
    setFormNom("");
    setFormDescription("");
    setFormAliases("");
  }

  function startEditConcept(c: BackendConcept) {
    setEditingConcept(c);
    setShowCreateForm(false);
    setInspectedConcept(null);
    setFormCode(c.code);
    setFormNom(c.nom);
    setFormDescription(c.description);
    setFormAliases((c.aliases ?? []).join(", "));
  }

  function handleConceptSubmit(e: React.FormEvent) {
    e.preventDefault();
    const aliases = formAliases
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (editingConcept) {
      updateConceptMutation.mutate({
        id: editingConcept.id,
        data: { code: formCode, nom: formNom, description: formDescription, aliases },
      });
    } else {
      createConceptMutation.mutate({
        code: formCode,
        nom: formNom,
        description: formDescription,
        aliases,
      });
    }
  }

  const totalConceptsCount = conceptsQuery.data?.count ?? 0;
  const concepts = conceptsQuery.data?.results ?? [];
  const totalPages = Math.max(1, Math.ceil(totalConceptsCount / pageSize));
  const dropdownConcepts = allConceptsQuery.data?.results ?? concepts;
  const proposals = proposalsQuery.data?.proposals ?? [];
  const mappings = mappingsQuery.data?.question_concepts ?? [];
  const rejectedObservations = rejectedQuery.data?.rejected_observations ?? [];

  const tabItems = useMemo(() => {
    const base = [{ value: "catalog", label: "Concept Catalog", count: totalConceptsCount }];
    if (isAdmin) {
      base.push(
        { value: "proposals", label: "Proposal Moderation", count: proposals.length },
        { value: "mappings", label: "Question-Concept Inspector", count: mappings.length },
        { value: "rejected", label: "Rejected Signals", count: rejectedObservations.length },
      );
    }
    return base;
  }, [totalConceptsCount, isAdmin, mappings.length, proposals.length, rejectedObservations.length]);

  const hasCatalogFilters =
    search.trim().length > 0 ||
    hasQuestionsFilter !== "all" ||
    hasAliasesFilter !== "all" ||
    dateRange !== "all";

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="System C · Global Concept Catalog"
        title="Concept Catalog & Moderation"
        description={
          isAdmin
            ? `Shared global catalog (${totalConceptsCount} concept${totalConceptsCount === 1 ? "" : "s"}). Manage concepts, aliases, proposals, and question-concept links.`
            : "Browse the global pedagogical concept catalog."
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="gold" className="font-mono text-xs tabular">
              {totalConceptsCount} total
            </Badge>
            {isAdmin && (
              <Button
                variant="gold"
                size="sm"
                onClick={() => {
                  setEditingConcept(null);
                  resetConceptForm();
                  setShowCreateForm((v) => !v);
                  setActiveTab("catalog");
                }}
              >
                <Plus className="size-4" aria-hidden />
                New Concept
              </Button>
            )}
          </div>
        }
      />

      {isAdmin && (
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)}>
          <TabList variant="pill" value={activeTab} items={tabItems} aria-label="Concept catalog sections" />
        </Tabs>
      )}

      {/* TAB 1: CONCEPT CATALOG (PAGINATED, FILTERED, SORTED) */}
      {activeTab === "catalog" && (
        <div className="space-y-5">
          {isAdmin && (showCreateForm || editingConcept) && (
            <Surface className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-fg">
                  {editingConcept ? `Edit Concept: ${editingConcept.nom}` : "Create New Concept"}
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setShowCreateForm(false);
                    setEditingConcept(null);
                    resetConceptForm();
                  }}
                >
                  <X className="size-4" />
                </Button>
              </div>
              <form onSubmit={handleConceptSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-fg-2">Code (slug)</label>
                  <Input
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. parcours-en-largeur"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-fg-2">Name</label>
                  <Input
                    required
                    value={formNom}
                    onChange={(e) => setFormNom(e.target.value)}
                    placeholder="e.g. Parcours en largeur"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-fg-2">
                    Aliases (comma-separated — prevents duplicate concepts for variants)
                  </label>
                  <Input
                    value={formAliases}
                    onChange={(e) => setFormAliases(e.target.value)}
                    placeholder="e.g. BFS, Breadth-First Search"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-fg-2">Description</label>
                  <Textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Optional pedagogical description..."
                  />
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button
                    type="submit"
                    variant="gold"
                    size="sm"
                    disabled={createConceptMutation.isPending || updateConceptMutation.isPending}
                  >
                    {editingConcept ? "Save Changes" : "Create Concept"}
                  </Button>
                </div>
              </form>
            </Surface>
          )}

          <Surface className="p-4 sm:p-5 space-y-4">
            {/* Search, Filters, Sorting, Page Size */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by name, code, description, or alias..."
                  leading={<Search />}
                  className="h-9 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="hidden items-center gap-1 text-xs font-medium text-fg-3 xl:inline-flex">
                  <Filter className="size-3.5" aria-hidden />
                  Filters:
                </span>

                <Select
                  value={hasQuestionsFilter}
                  onValueChange={(v) => {
                    setHasQuestionsFilter(v as "all" | "true" | "false");
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[160px] text-xs" aria-label="Filter by question links">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All questions</SelectItem>
                    <SelectItem value="true">With questions</SelectItem>
                    <SelectItem value="false">Without questions</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={hasAliasesFilter}
                  onValueChange={(v) => {
                    setHasAliasesFilter(v as "all" | "true" | "false");
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[145px] text-xs" aria-label="Filter by aliases">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All aliases</SelectItem>
                    <SelectItem value="true">With aliases</SelectItem>
                    <SelectItem value="false">Without aliases</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={dateRange}
                  onValueChange={(v) => {
                    setDateRange(v as "all" | "today" | "7d" | "30d" | "custom");
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[145px] text-xs" aria-label="Filter by creation date">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All dates</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="7d">Last 7 days</SelectItem>
                    <SelectItem value="30d">Last 30 days</SelectItem>
                    <SelectItem value="custom">Specific date…</SelectItem>
                  </SelectContent>
                </Select>

                {dateRange === "custom" && (
                  <Input
                    type="date"
                    value={customDate}
                    onChange={(e) => {
                      setCustomDate(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 w-[145px] text-xs"
                    aria-label="Pick creation date"
                  />
                )}

                <Select
                  value={ordering}
                  onValueChange={(v) => {
                    setOrdering(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[180px] text-xs" aria-label="Sort concepts">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="code">Code (A → Z)</SelectItem>
                    <SelectItem value="nom">Name (A → Z)</SelectItem>
                    <SelectItem value="-nom">Name (Z → A)</SelectItem>
                    <SelectItem value="-created_at">Newest first</SelectItem>
                    <SelectItem value="created_at">Oldest first</SelectItem>
                    <SelectItem value="-question_count">Most questions</SelectItem>
                    <SelectItem value="question_count">Fewest questions</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => {
                    setPageSize(Number(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[110px] text-xs" aria-label="Items per page">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10 / page</SelectItem>
                    <SelectItem value="20">20 / page</SelectItem>
                    <SelectItem value="50">50 / page</SelectItem>
                    <SelectItem value="100">100 / page</SelectItem>
                  </SelectContent>
                </Select>

                {hasCatalogFilters && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setSearch("");
                      setHasQuestionsFilter("all");
                      setHasAliasesFilter("all");
                      setDateRange("all");
                      setCustomDate("");
                      setPage(1);
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>

            {conceptsQuery.isLoading ? (
              <Skeleton className="h-56 rounded-xl" />
            ) : conceptsQuery.isError ? (
              <ErrorState
                title="Could not load concept catalog"
                description="Verify you are signed in and retry."
                onRetry={() => {
                  void conceptsQuery.refetch();
                }}
              />
            ) : concepts.length === 0 ? (
              <EmptyState
                icon={BookOpenText}
                title="No concepts found"
                description={
                  hasCatalogFilters
                    ? "No concepts match your search or filters."
                    : "The global concept catalog is currently empty."
                }
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-line bg-canvas/75 text-[11px] font-semibold uppercase tracking-wider text-fg-3">
                        <th className="px-3 py-2.5">Concept</th>
                        <th className="px-3 py-2.5">Code</th>
                        <th className="px-3 py-2.5">Aliases</th>
                        <th className="px-3 py-2.5">Questions</th>
                        <th className="px-3 py-2.5">Created</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {concepts.map((c) => {
                        const hasDeps = c.question_count > 0 || (c.observation_count ?? 0) > 0;
                        return (
                          <tr key={c.id} className="transition-colors hover:bg-canvas/50">
                            <td className="px-3 py-3 max-w-[260px]">
                              <p className="font-semibold text-fg text-[13px]">{c.nom}</p>
                              {c.description && (
                                <p className="mt-0.5 line-clamp-1 text-fg-2">{c.description}</p>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              <Badge tone="neutral" className="font-mono text-[11px]">
                                {c.code}
                              </Badge>
                            </td>
                            <td className="px-3 py-3 max-w-[220px]">
                              {c.aliases && c.aliases.length > 0 ? (
                                <div className="flex flex-wrap gap-1">
                                  {c.aliases.slice(0, 3).map((a) => (
                                    <Badge key={a} tone="neutral" className="text-[10px]">
                                      {a}
                                    </Badge>
                                  ))}
                                  {c.aliases.length > 3 && (
                                    <Badge tone="neutral" className="text-[10px]">
                                      +{c.aliases.length - 3}
                                    </Badge>
                                  )}
                                </div>
                              ) : (
                                <span className="text-fg-3">—</span>
                              )}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap font-mono tabular">
                              <Badge tone={c.question_count > 0 ? "info" : "neutral"}>
                                {c.question_count}
                              </Badge>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap text-fg-3">
                              {formatDate(c.created_at)}
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => setInspectedConcept(c)}
                                >
                                  <Eye className="size-3.5" />
                                  Details
                                </Button>
                                {isAdmin && (
                                  <>
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      onClick={() => startEditConcept(c)}
                                    >
                                      <Edit3 className="size-3.5" />
                                      Edit
                                    </Button>
                                    <Tooltip
                                      content={
                                        hasDeps
                                          ? `Protected: ${c.question_count} question(s) / ${c.observation_count ?? 0} observation(s) linked. Edit aliases instead.`
                                          : "Delete unused concept"
                                      }
                                    >
                                      <Button
                                        variant="ghost"
                                        size="xs"
                                        disabled={deleteConceptMutation.isPending || hasDeps}
                                        onClick={() => deleteConceptMutation.mutate(c.id)}
                                      >
                                        <Trash2 className="size-3.5 text-danger" />
                                      </Button>
                                    </Tooltip>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3 text-xs text-fg-2">
                  <span>
                    Showing {(page - 1) * pageSize + 1}–
                    {Math.min(page * pageSize, totalConceptsCount)} of {totalConceptsCount} concepts
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={!conceptsQuery.data?.previous || page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="size-3.5" />
                      Previous
                    </Button>
                    <span className="font-mono tabular">
                      Page {page} / {totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={!conceptsQuery.data?.next || page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Surface>
        </div>
      )}

      {/* Concept Detail Modal */}
      <Dialog
        open={Boolean(inspectedConcept)}
        onOpenChange={(open) => {
          if (!open) setInspectedConcept(null);
        }}
      >
        <DialogContent
          title={inspectedConcept?.nom ?? "Concept details"}
          description={inspectedConcept ? `Code: ${inspectedConcept.code}` : undefined}
          className="max-w-lg p-6"
        >
          {inspectedConcept && (
            <div className="mt-3 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-line-subtle bg-canvas/60 p-3">
                <div>
                  <span className="text-fg-3">Questions linked</span>
                  <p className="mt-0.5 font-mono text-base font-semibold text-fg">
                    {inspectedConcept.question_count}
                  </p>
                </div>
                <div>
                  <span className="text-fg-3">Observations recorded</span>
                  <p className="mt-0.5 font-mono text-base font-semibold text-fg">
                    {inspectedConcept.observation_count ?? 0}
                  </p>
                </div>
              </div>

              <div>
                <p className="font-medium text-fg">Description</p>
                <p className="mt-1 text-fg-2">
                  {inspectedConcept.description || "No description provided."}
                </p>
              </div>

              <div>
                <p className="font-medium text-fg">Aliases</p>
                {inspectedConcept.aliases && inspectedConcept.aliases.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {inspectedConcept.aliases.map((a) => (
                      <Badge key={a} tone="neutral">
                        {a}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-fg-3">No aliases registered.</p>
                )}
              </div>

              <div className="flex justify-between text-fg-3 border-t border-line-subtle pt-3">
                <span>Created: {formatDate(inspectedConcept.created_at)}</span>
                <span>Updated: {formatDate(inspectedConcept.updated_at)}</span>
              </div>

              {isAdmin && (
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    variant="gold"
                    size="sm"
                    onClick={() => startEditConcept(inspectedConcept)}
                  >
                    <Edit3 className="size-3.5" />
                    Edit & Manage Aliases
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* TAB 2: PROPOSAL MODERATION (ADMIN) */}
      {isAdmin && activeTab === "proposals" && (
        <Surface className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-fg-2">
              Ambiguous proposals must be linked to an existing concept and cannot be auto-created as new concepts.
            </p>
            <Select value={proposalStatusFilter} onValueChange={setProposalStatusFilter}>
              <SelectTrigger className="h-8 w-[160px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="all">All statuses</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {proposalsQuery.isLoading ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : proposalsQuery.isError ? (
            <ErrorState
              title="Could not load concept proposals"
              description="Admin permissions required."
              onRetry={() => {
                void proposalsQuery.refetch();
              }}
            />
          ) : proposals.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No proposals in this view"
              description="All concept proposals matching this filter have been resolved."
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              {proposals.map((p: BackendConceptProposal) => {
                const chosenConceptId = selectedTargetConcept[p.id] ?? "";
                const isAmbiguous = p.reason_type === "ambiguous";
                return (
                  <div key={p.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-fg">{p.candidate_label}</span>
                        <Badge tone="neutral" className="font-mono text-[11px]">
                          {p.normalized_code}
                        </Badge>
                        <Badge tone={isAmbiguous ? "warning" : "info"}>{p.reason_type}</Badge>
                        <Badge tone={p.status === "pending" ? "gold" : p.status === "approved" ? "success" : "danger"}>
                          {p.status}
                        </Badge>
                      </div>
                      <span className="text-xs text-fg-3">{formatDate(p.created_at)}</span>
                    </div>

                    <p className="rounded-lg border border-line-subtle bg-canvas/60 px-3 py-2 text-xs text-fg-2">
                      <strong className="text-fg">Question #{p.question.id}: </strong>
                      {p.question.text}
                    </p>

                    {p.ambiguous_candidates.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-fg-3">Candidates:</span>
                        {p.ambiguous_candidates.map((code) => (
                          <Badge key={code} tone="neutral" className="font-mono text-[11px]">
                            {code}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {p.status === "pending" && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Select
                          value={chosenConceptId}
                          onValueChange={(val) =>
                            setSelectedTargetConcept((prev) => ({ ...prev, [p.id]: val }))
                          }
                        >
                          <SelectTrigger className="h-8 w-[240px] text-xs">
                            <SelectValue placeholder="Select existing concept..." />
                          </SelectTrigger>
                          <SelectContent>
                            {dropdownConcepts.map((c) => (
                              <SelectItem key={c.id} value={String(c.id)}>
                                {c.nom} ({c.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={!chosenConceptId || approveExistingMutation.isPending}
                          onClick={() =>
                            approveExistingMutation.mutate({
                              id: p.id,
                              conceptId: Number(chosenConceptId),
                            })
                          }
                        >
                          <Link2 className="size-3.5" />
                          Link Existing
                        </Button>

                        {!isAmbiguous && (
                          <Button
                            variant="gold"
                            size="xs"
                            disabled={createFromProposalMutation.isPending}
                            onClick={() => createFromProposalMutation.mutate(p.id)}
                          >
                            <Check className="size-3.5" />
                            Create Concept & Approve
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="xs"
                          disabled={rejectProposalMutation.isPending}
                          onClick={() => rejectProposalMutation.mutate(p.id)}
                        >
                          <X className="size-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Surface>
      )}

      {/* TAB 3: QUESTION-CONCEPT INSPECTOR (ADMIN) */}
      {isAdmin && activeTab === "mappings" && (
        <Surface className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Input
                type="search"
                value={mappingSearch}
                onChange={(e) => setMappingSearch(e.target.value)}
                placeholder="Search question or concept..."
                leading={<Search />}
                className="h-8 text-xs"
              />
            </div>
            <Select value={mappingConfidenceFilter} onValueChange={setMappingConfidenceFilter}>
              <SelectTrigger className="h-8 w-[150px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All confidences</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={mappingSourceFilter} onValueChange={setMappingSourceFilter}>
              <SelectTrigger className="h-8 w-[130px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sources</SelectItem>
                <SelectItem value="llm">LLM</SelectItem>
                <SelectItem value="manual">Manual</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {mappingsQuery.isLoading ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : mappingsQuery.isError ? (
            <ErrorState
              title="Could not load Question-Concept associations"
              description="Admin permissions required."
              onRetry={() => {
                void mappingsQuery.refetch();
              }}
            />
          ) : mappings.length === 0 ? (
            <EmptyState
              icon={Link2}
              title="No Question-Concept associations found"
              description="Generate a quiz or adjust your filters."
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              {mappings.map((m: BackendQuestionConcept) => {
                const isEditing = editingMappingId === m.id;
                return (
                  <div key={m.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-fg-3">Q#{m.question.id}</span>
                          <span className="text-sm font-semibold text-fg">{m.concept.nom}</span>
                          <Badge tone="neutral" className="font-mono text-[11px]">
                            {m.concept.code}
                          </Badge>
                          <Badge tone={m.source === "manual" ? "gold" : "neutral"}>{m.source}</Badge>
                          <Badge tone={confidenceTone(m.mapping_confidence)}>{m.mapping_confidence}</Badge>
                        </div>
                        <p className="text-xs text-fg-2">{m.question.text}</p>
                      </div>

                      {!isEditing && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => {
                            setEditingMappingId(m.id);
                            setEditMappingConceptId(String(m.concept.id));
                            setEditMappingConfidence(m.mapping_confidence);
                          }}
                        >
                          <Edit3 className="size-3.5" />
                          Correct
                        </Button>
                      )}
                    </div>

                    {isEditing && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Select value={editMappingConceptId} onValueChange={setEditMappingConceptId}>
                          <SelectTrigger className="h-8 w-[240px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {dropdownConcepts.map((c) => (
                              <SelectItem key={c.id} value={String(c.id)}>
                                {c.nom} ({c.code})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Select
                          value={editMappingConfidence}
                          onValueChange={(v) => setEditMappingConfidence(v as "high" | "medium" | "low")}
                        >
                          <SelectTrigger className="h-8 w-[130px] text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="low">Low</SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          variant="gold"
                          size="xs"
                          disabled={updateMappingMutation.isPending}
                          onClick={() =>
                            updateMappingMutation.mutate({
                              id: m.id,
                              concept_id: Number(editMappingConceptId),
                              mapping_confidence: editMappingConfidence,
                            })
                          }
                        >
                          Save
                        </Button>
                        <Button variant="ghost" size="xs" onClick={() => setEditingMappingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Surface>
      )}

      {/* TAB 4: REJECTED / EXCLUDED SIGNALS (ADMIN) */}
      {isAdmin && activeTab === "rejected" && (
        <Surface className="p-4 sm:p-5 space-y-4">
          {rejectedQuery.isLoading ? (
            <Skeleton className="h-48 rounded-xl" />
          ) : rejectedQuery.isError ? (
            <ErrorState
              title="Could not load rejected signals"
              description="Admin permissions required."
              onRetry={() => {
                void rejectedQuery.refetch();
              }}
            />
          ) : rejectedObservations.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No invalid or excluded observations"
              description="All recorded learning observations currently meet C2 confidence and validity rules."
            />
          ) : (
            <div className="divide-y divide-line-subtle">
              {rejectedObservations.map((obs) => (
                <div key={obs.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldAlert className="size-4 text-warning-ink" />
                      <span className="text-sm font-semibold text-fg">{obs.concept_code}</span>
                      <Badge tone={!obs.is_valid ? "danger" : "warning"}>
                        {obs.exclusion_reason || "excluded"}
                      </Badge>
                      <Badge tone="neutral">System {obs.source_system || "C"}</Badge>
                    </div>
                    <p className="text-xs text-fg-2">
                      Q#{obs.question_id}: {obs.question_text}
                    </p>
                  </div>
                  <div className="text-xs text-fg-3 sm:text-right">
                    <p>{formatDate(obs.completed_at)}</p>
                    <p className="font-mono text-[11px]">Attempt {obs.attempt_id.slice(0, 8)}…</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}
    </div>
  );
}
