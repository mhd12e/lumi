import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
  PencilLine,
  AlertTriangle,
  Image as ImageIcon,
  Check,
  Search,
} from 'lucide-react';
import { api } from '../lib/api';
import { AuthImage } from '../components/AuthImage';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';

interface ClassStudentItem {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  classes: { classId: string; class: { id: string; name: string } }[];
  profiles: { profile: { type: string } }[];
  documentCount?: number;
  notesLength?: number;
}

interface Adaptation {
  id: string;
  studentId: string;
  profileType: string | null;
  status: string;
  adaptedContent: any;
  audioUrl?: string;
  approvedAt: string | null;
  createdAt: string;
  personalContext?: any;
  student?: { id: string; firstName: string; lastName: string; studentCode: string };
}

const STATUS_TONE: Record<string, 'neutral' | 'warning' | 'success' | 'danger' | 'info'> = {
  PENDING: 'neutral',
  PROCESSING: 'warning',
  COMPLETED: 'success',
  FAILED: 'danger',
  APPROVED: 'info',
  DISTRIBUTED: 'success',
};

export function AdaptationPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [lesson, setLesson] = useState<any>(null);
  const [students, setStudents] = useState<ClassStudentItem[]>([]);
  const [adaptations, setAdaptations] = useState<Adaptation[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTabStudentId, setActiveTabStudentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [adapting, setAdapting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [showWhy, setShowWhy] = useState(false);
  const [hintInput, setHintInput] = useState('');
  const [showHintBox, setShowHintBox] = useState(false);

  const loadAll = async () => {
    try {
      const lessonData = await api.get(`/lessons/${lessonId}`);
      setLesson(lessonData);
      const adaptData: Adaptation[] = await api.get(`/lessons/${lessonId}/adaptations`);
      setAdaptations(adaptData);
      if (lessonData?.classId) {
        const cls = await api.get(`/classes/${lessonData.classId}`);
        const studs: ClassStudentItem[] = await Promise.all(
          (cls.students || []).map(async (cs: any) => {
            const s = cs.student;
            try {
              const [docs, full] = await Promise.all([
                api.get(`/students/${s.id}/documents`).catch(() => []),
                api.get(`/students/${s.id}`).catch(() => null),
              ]);
              return {
                id: s.id,
                firstName: s.firstName,
                lastName: s.lastName,
                studentCode: s.studentCode,
                classes: s.classes ?? [],
                profiles: s.profiles ?? [],
                documentCount: Array.isArray(docs) ? docs.length : 0,
                notesLength: full?.teacherNotes?.length ?? 0,
              };
            } catch {
              return {
                id: s.id,
                firstName: s.firstName,
                lastName: s.lastName,
                studentCode: s.studentCode,
                classes: s.classes ?? [],
                profiles: s.profiles ?? [],
                documentCount: 0,
                notesLength: 0,
              };
            }
          }),
        );
        setStudents(studs);
        setSelectedIds(new Set());
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [lessonId]);

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return students.filter((s) => {
      if (!q) return true;
      return (
        s.firstName.toLowerCase().includes(q) ||
        s.lastName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery]);

  const selectedWithoutContext = useMemo(() => {
    return students.filter(
      (s) =>
        selectedIds.has(s.id) &&
        s.profiles.length === 0 &&
        (s.documentCount ?? 0) === 0 &&
        (s.notesLength ?? 0) === 0,
    );
  }, [students, selectedIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdapt = async () => {
    if (selectedIds.size === 0) return;
    setAdapting(true);
    setError('');
    try {
      await api.post(`/lessons/${lessonId}/adapt`, {
        studentIds: Array.from(selectedIds),
      });
      await loadAll();
      const adaptData: Adaptation[] = await api.get(`/lessons/${lessonId}/adaptations`);
      setAdaptations(adaptData);
      const first = adaptData.find((a) => a.status === 'COMPLETED');
      if (first) setActiveTabStudentId(first.studentId);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAdapting(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await api.post(`/adaptations/${id}/approve`);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDistribute = async (id: string) => {
    try {
      await api.post(`/adaptations/${id}/distribute`);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRegenerate = async () => {
    if (!activeAdaptation || !hintInput.trim()) return;
    setAdapting(true);
    setError('');
    try {
      await api.post(`/adaptations/${activeAdaptation.id}/regenerate`, {
        hint: hintInput.trim(),
      });
      setHintInput('');
      setShowHintBox(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAdapting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!activeAdaptation) return;
    try {
      const parsed = JSON.parse(editContent);
      await api.patch(`/adaptations/${activeAdaptation.id}`, { adaptedContent: parsed });
      setEditing(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message || 'Invalid JSON');
    }
  };

  const activeAdaptation = useMemo(
    () => adaptations.find((a) => a.studentId === activeTabStudentId) ?? null,
    [adaptations, activeTabStudentId],
  );

  if (loading) return <CenteredSpinner />;

  const adaptationByStudent = new Map(adaptations.map((a) => [a.studentId, a]));

  return (
    <div>
      <Link to={`/app/lessons/${lessonId}`} className="btn btn-sm btn-link px-0">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to lesson
      </Link>
      <h1 className="mb-1 mt-2 text-2xl font-semibold tracking-tight text-ink-primary">
        {lesson?.title} — Personalized adaptations
      </h1>
      <p className="mb-6 text-sm text-ink-muted">
        Pick which students get a version. Each adaptation is built from that student's profile,
        uploaded documents, and your notes.
      </p>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      <section className="card-padded mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-md font-semibold text-ink-primary">Choose students</h2>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <Input
              type="text"
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              aria-label="Search students"
            />
          </div>
        </div>

        {students.length === 0 ? (
          <p className="text-sm text-ink-muted">No students enrolled in this class yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((s) => {
              const checked = selectedIds.has(s.id);
              const profileTags = (s.profiles ?? []).map((p) => p.profile?.type).filter(Boolean) as string[];
              const profileLabel = profileTags.length > 0 ? profileTags.join(' + ') : null;
              const docs = s.documentCount ?? 0;
              const hasNotes = (s.notesLength ?? 0) > 0;
              const hasContext = profileTags.length > 0 || docs > 0 || hasNotes;
              const existing = adaptationByStudent.get(s.id);
              return (
                <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <label className="flex flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(s.id)}
                      className="h-4 w-4 rounded border-line text-lumi-500 focus:ring-lumi-500"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink-primary">
                        {s.firstName} {s.lastName}{' '}
                        <span className="font-mono text-xs text-ink-subtle">{s.studentCode}</span>
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span className={profileLabel ? 'font-semibold text-warning-700' : 'text-ink-subtle'}>
                          {profileLabel ?? '— no profile'}
                        </span>
                        <span className="inline-flex items-center gap-1" title={`${docs} document${docs === 1 ? '' : 's'}`}>
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {docs}
                        </span>
                        {hasNotes && (
                          <span className="inline-flex items-center gap-1" title={`${s.notesLength} chars of notes`}>
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Notes
                          </span>
                        )}
                        {profileTags.length === 0 && docs === 0 && !hasNotes && (
                          <span className="inline-flex items-center gap-1 text-warning-700" title="This student has no profile, documents, or notes">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> No context
                          </span>
                        )}
                        {existing && (
                          <Badge tone={STATUS_TONE[existing.status] || 'neutral'}>{existing.status}</Badge>
                        )}
                      </div>
                    </div>
                    {!hasContext && (
                      <Link
                        to={`/app/students/${s.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-lumi-600 hover:underline"
                      >
                        Add context <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        {selectedWithoutContext.length > 0 && (
          <Banner tone="warning" className="mt-4">
            {selectedWithoutContext.length} selected student
            {selectedWithoutContext.length === 1 ? ' has' : 's have'} no profile and no context.
            The adaptation will be generic. Consider adding notes or documents first.
          </Banner>
        )}

        <div className="mt-5 flex justify-end">
          <Button
            onClick={handleAdapt}
            loading={adapting}
            disabled={selectedIds.size === 0}
            size="lg"
            trailingIcon={!adapting ? <ArrowRight className="h-4 w-4" /> : undefined}
          >
            {adapting ? 'Adapting (this can take a minute)…' : `Adapt for ${selectedIds.size} student${selectedIds.size === 1 ? '' : 's'}`}
          </Button>
        </div>
      </section>

      {adaptations.length > 0 && (
        <section className="card-padded">
          <h2 className="mb-3 text-md font-semibold text-ink-primary">Review per student</h2>

          <div className="mb-4 flex flex-wrap gap-2 border-b border-line pb-3">
            {adaptations.map((a) => {
              const dotColor =
                a.status === 'APPROVED' || a.status === 'DISTRIBUTED'
                  ? 'bg-success-500'
                  : a.status === 'COMPLETED'
                  ? 'bg-ink-subtle/60'
                  : a.status === 'FAILED'
                  ? 'bg-danger-500'
                  : 'bg-warning-500';
              const isActive = a.studentId === activeTabStudentId;
              const name = a.student
                ? `${a.student.firstName} ${a.student.lastName.charAt(0)}.`
                : a.studentId.slice(0, 6);
              return (
                <button
                  key={a.id}
                  onClick={() => {
                    setActiveTabStudentId(a.studentId);
                    setEditing(false);
                    setShowWhy(false);
                  }}
                  className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold transition ${
                    isActive
                      ? 'border-lumi-500 bg-lumi-500 text-white'
                      : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle'
                  }`}
                  aria-pressed={isActive}
                >
                  <span className={`inline-block h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                  {name}
                </button>
              );
            })}
          </div>

          {!activeAdaptation ? (
            <p className="text-sm text-ink-muted">Select a student tab above to review their adaptation.</p>
          ) : (
            <div>
              <button
                onClick={() => setShowWhy((v) => !v)}
                className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-lumi-600 hover:underline"
                aria-expanded={showWhy}
              >
                {showWhy ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                )}
                Why this version for {activeAdaptation.student?.firstName ?? 'this student'}?
              </button>
              {showWhy && (
                <div className="mb-4 space-y-1 rounded-md border border-warning-200 bg-warning-50 p-3 text-sm text-warning-700">
                  <p>
                    Profile:{' '}
                    <strong>
                      {(() => {
                        const tags = (activeAdaptation.personalContext?.profileTags ?? []) as string[];
                        if (tags.length > 0) return tags.join(' + ');
                        return activeAdaptation.profileType ?? 'No profile';
                      })()}
                    </strong>
                  </p>
                  <p>
                    Documents fed in:{' '}
                    {activeAdaptation.personalContext?.documents?.length ?? 0}
                    {activeAdaptation.personalContext?.documents?.length > 0 && ' — '}
                    {activeAdaptation.personalContext?.documents
                      ?.map((d: any) => `${d.filename} (${d.category})`)
                      .join(', ')}
                  </p>
                  <p>
                    Teacher notes (snapshot at generation time,{' '}
                    {activeAdaptation.personalContext?.teacherNotes?.length ?? 0} chars):
                  </p>
                  <pre className="whitespace-pre-wrap rounded border border-warning-200 bg-surface p-2 text-xs">
                    {activeAdaptation.personalContext?.teacherNotes || '(none)'}
                  </pre>
                  {activeAdaptation.personalContext?.hint && (
                    <p>
                      One-time hint applied: <em>{activeAdaptation.personalContext.hint}</em>
                    </p>
                  )}
                  {((activeAdaptation as any).generatedImageCount ?? 0) > 0 && (
                    <p className="inline-flex items-center gap-1">
                      <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      Generated {(activeAdaptation as any).generatedImageCount} AI image
                      {(activeAdaptation as any).generatedImageCount === 1 ? '' : 's'} for this lesson · $
                      {Number((activeAdaptation as any).imageGenerationCostUsd ?? 0).toFixed(4)}
                    </p>
                  )}
                </div>
              )}

              <div className="mb-4 flex flex-wrap gap-2">
                {activeAdaptation.status === 'COMPLETED' && (
                  <Button size="sm" onClick={() => handleApprove(activeAdaptation.id)} leadingIcon={<Check className="h-4 w-4" />}>
                    Approve
                  </Button>
                )}
                {activeAdaptation.status === 'APPROVED' && (
                  <Button size="sm" onClick={() => handleDistribute(activeAdaptation.id)}>
                    Distribute
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditing(!editing);
                    setEditContent(JSON.stringify(activeAdaptation.adaptedContent, null, 2));
                  }}
                >
                  {editing ? 'Cancel edit' : 'Edit'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowHintBox((v) => !v)}
                >
                  Regenerate with hint…
                </Button>
              </div>

              {showHintBox && (
                <div className="mb-4 rounded-md border border-line bg-surface-subtle p-3">
                  <Input
                    type="text"
                    value={hintInput}
                    onChange={(e) => setHintInput(e.target.value)}
                    placeholder="e.g. Make examples about football, she loves football"
                    aria-label="Regeneration hint"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setHintInput('');
                        setShowHintBox(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleRegenerate}
                      loading={adapting}
                      disabled={!hintInput.trim()}
                    >
                      Regenerate
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-lumi-200 bg-lumi-50/40 p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-lumi-700">
                  Personalized for {activeAdaptation.student?.firstName ?? '—'}
                </p>
                {editing ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="h-72 font-mono text-xs"
                    />
                    <Button onClick={handleSaveEdit}>Save changes</Button>
                  </div>
                ) : (
                  <AdaptedView
                    content={activeAdaptation.adaptedContent}
                    adaptationId={activeAdaptation.id}
                    generatedImageCount={(activeAdaptation as any).generatedImageCount ?? 0}
                    imageCostUsd={Number((activeAdaptation as any).imageGenerationCostUsd ?? 0)}
                    onRefresh={loadAll}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function AdaptedView({
  content,
  adaptationId,
  generatedImageCount,
  imageCostUsd,
  onRefresh,
}: {
  content: any;
  adaptationId: string;
  generatedImageCount: number;
  imageCostUsd: number;
  onRefresh: () => Promise<void>;
}) {
  if (!content) return <p className="text-sm text-ink-muted">No content yet.</p>;
  return (
    <div className="max-h-[60vh] space-y-4 overflow-y-auto">
      {content.sections?.map((section: any, idx: number) => {
        const sectionImages = Array.isArray(section.images) ? section.images : [];
        return (
          <div key={idx} className="border-b border-line pb-3 last:border-0">
            {section.heading && <h3 className="mb-2 font-semibold text-ink-primary">{section.heading}</h3>}
            {sectionImages
              .filter((im: any) => im.placement === 'section_top')
              .map((im: any) => (
                <GeneratedImageReview key={im.id} image={im} adaptationId={adaptationId} onRefresh={onRefresh} />
              ))}
            <div className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{section.content}</div>
            {sectionImages
              .filter((im: any) => !im.placement || im.placement === 'inline')
              .map((im: any) => (
                <GeneratedImageReview key={im.id} image={im} adaptationId={adaptationId} onRefresh={onRefresh} />
              ))}
            {section.glossary?.length > 0 && (
              <div className="mt-2 rounded-md bg-warning-50 p-2">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-warning-700">Glossary</p>
                {section.glossary.map((g: any, gi: number) => (
                  <p key={gi} className="text-xs text-warning-700">
                    <strong>{g.term}:</strong> {g.definition}
                  </p>
                ))}
              </div>
            )}
            {section.checkpoints?.length > 0 && (
              <div className="mt-2 rounded-md bg-lumi-50 p-2">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-lumi-700">Checkpoint</p>
                {section.checkpoints.map((cp: any, ci: number) => (
                  <div key={ci} className="text-xs text-lumi-700">
                    <p className="font-semibold">{cp.question}</p>
                    <ul className="ml-4 mt-1">
                      {cp.options?.map((opt: string, oi: number) => (
                        <li key={oi} className={opt === cp.answer ? 'inline-flex items-center gap-1 font-bold' : ''}>
                          {opt} {opt === cp.answer && <Check className="h-3.5 w-3.5 text-success-600" aria-label="correct answer" />}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {sectionImages
              .filter((im: any) => im.placement === 'section_bottom')
              .map((im: any) => (
                <GeneratedImageReview key={im.id} image={im} adaptationId={adaptationId} onRefresh={onRefresh} />
              ))}
          </div>
        );
      })}
      {content.metadata && (
        <div className="rounded-md bg-surface-subtle p-2 text-[11px] text-ink-muted">
          <p>Reading level: {content.metadata.readingLevel}</p>
          <p>Est. time: {content.metadata.estimatedReadingTime}</p>
          {generatedImageCount > 0 && (
            <p className="inline-flex items-center gap-1">
              <ImageIcon className="h-3 w-3" aria-hidden="true" />
              {generatedImageCount} AI image{generatedImageCount === 1 ? '' : 's'} · ${imageCostUsd.toFixed(4)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function GeneratedImageReview({
  image,
  adaptationId,
  onRefresh,
}: {
  image: any;
  adaptationId: string;
  onRefresh: () => Promise<void>;
}) {
  const [showPrompt, setShowPrompt] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState<string>(image.generationPrompt ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleRegenerate = async (promptOverride?: string) => {
    setBusy(true);
    setErr('');
    try {
      await api.post(`/adaptations/${adaptationId}/generated-images/${image.id}/regenerate`, promptOverride ? { prompt: promptOverride } : {});
      setEditing(false);
      await onRefresh();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm('Remove this image from the lesson?')) return;
    setBusy(true);
    try {
      await api.delete(`/adaptations/${adaptationId}/generated-images/${image.id}`);
      await onRefresh();
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <figure className="my-3 overflow-hidden rounded-lg border border-line bg-surface">
      <AuthImage
        src={image.url}
        alt={image.alt}
        className="w-full"
        style={{ aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }}
      />
      {image.caption && (
        <figcaption className="px-3 pt-2 text-xs text-ink-muted">{image.caption}</figcaption>
      )}
      <div className="flex items-center justify-between bg-warning-50 px-3 py-2 text-[11px] text-warning-700">
        <button
          type="button"
          onClick={() => setShowPrompt((v) => !v)}
          className="inline-flex items-center gap-1 font-semibold hover:underline"
          aria-expanded={showPrompt}
        >
          <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Generated for this student
          {showPrompt ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="font-semibold hover:underline disabled:opacity-50"
            disabled={busy}
          >
            Edit prompt
          </button>
          <button
            type="button"
            onClick={() => handleRegenerate()}
            className="font-semibold hover:underline disabled:opacity-50"
            disabled={busy}
          >
            {busy ? '…' : 'Regenerate'}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            className="font-semibold text-danger-600 hover:underline disabled:opacity-50"
            disabled={busy}
          >
            Remove
          </button>
        </div>
      </div>
      {showPrompt && (
        <pre className="whitespace-pre-wrap border-t border-warning-200 bg-surface p-3 text-[11px] text-ink-secondary">
          {image.generationPrompt ?? '(no prompt stored)'}
        </pre>
      )}
      {editing && (
        <div className="border-t border-warning-200 bg-surface p-3">
          <Textarea
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            className="h-32 font-mono text-xs"
            placeholder="Describe the image (60–150 words)"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setDraftPrompt(image.generationPrompt ?? '');
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => handleRegenerate(draftPrompt)}
              disabled={busy || draftPrompt.trim().length < 20}
            >
              Regenerate with new prompt
            </Button>
          </div>
        </div>
      )}
      {err && <p className="px-3 pb-2 text-[11px] text-danger-600">{err}</p>}
    </figure>
  );
}
