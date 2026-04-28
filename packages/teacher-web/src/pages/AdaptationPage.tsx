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
} from 'lucide-react';
import { api } from '../lib/api';
import { AuthImage } from '../components/AuthImage';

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

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  PROCESSING: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
  APPROVED: 'bg-blue-100 text-blue-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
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
      // Load class students
      if (lessonData?.classId) {
        const cls = await api.get(`/classes/${lessonData.classId}`);
        // Pull document & note metadata per student (cheap N requests for the demo)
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
        // Default selection: empty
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
      // Auto-select first completed adaptation as the active tab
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

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  const adaptationByStudent = new Map(adaptations.map((a) => [a.studentId, a]));

  return (
    <div>
      <Link to={`/app/lessons/${lessonId}`} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Lesson
      </Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">
        {lesson?.title} - Personalized adaptations
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        Pick which students get a version. Each adaptation is built from that student's profile,
        uploaded documents, and your notes.
      </p>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {/* Step 1: student picker */}
      <section className="bg-white rounded-xl shadow-sm border p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900">Choose students</h3>
          <div className="relative w-64">
            <input
              type="text"
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 text-sm rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-lumi-500/20 focus:border-lumi-500 transition"
            />
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>
        </div>

        {students.length === 0 ? (
          <p className="text-sm text-gray-500">No students enrolled in this class yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filtered.map((s) => {
              const checked = selectedIds.has(s.id);
              const profileTags = (s.profiles ?? []).map((p) => p.profile?.type).filter(Boolean) as string[];
              const profileLabel = profileTags.length > 0 ? profileTags.join(' + ') : null;
              const docs = s.documentCount ?? 0;
              const hasNotes = (s.notesLength ?? 0) > 0;
              const hasContext = profileTags.length > 0 || docs > 0 || hasNotes;
              const existing = adaptationByStudent.get(s.id);
              return (
                <li key={s.id} className="flex items-center justify-between py-3">
                  <label className="flex items-center gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(s.id)}
                      className="h-4 w-4 rounded text-lumi-500 focus:ring-lumi-500"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">
                        {s.firstName} {s.lastName}{' '}
                        <span className="text-xs text-gray-400">{s.studentCode}</span>
                      </p>
                      <div className="flex gap-2 mt-0.5 text-xs text-gray-500 items-center">
                        <span className={profileLabel ? 'text-amber-700' : 'text-gray-400'}>
                          {profileLabel ?? '- no profile'}
                        </span>
                        <span className="inline-flex items-center gap-1" aria-label={`${docs} document${docs === 1 ? '' : 's'}`} title={`${docs} document${docs === 1 ? '' : 's'}`}>
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" /> {docs}
                        </span>
                        {hasNotes && (
                          <span className="inline-flex items-center gap-1" aria-label="Has teacher notes" title={`${s.notesLength} chars of notes`}>
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" /> Notes
                          </span>
                        )}
                        {profileTags.length === 0 && docs === 0 && !hasNotes && (
                          <span className="inline-flex items-center gap-1 text-amber-600" title="This student has no profile, documents, or notes">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> No context
                          </span>
                        )}
                        {existing && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] ${
                              STATUS_COLORS[existing.status] ?? 'bg-gray-100'
                            }`}
                          >
                            {existing.status}
                          </span>
                        )}
                      </div>
                    </div>
                    {!hasContext && (
                      <Link
                        to={`/app/students/${s.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs text-lumi-600 hover:underline"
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
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {selectedWithoutContext.length} selected student
              {selectedWithoutContext.length === 1 ? ' has' : 's have'} no profile and no context.
              The adaptation will be generic. Consider adding notes or documents first.
            </span>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            onClick={handleAdapt}
            disabled={adapting || selectedIds.size === 0}
            className="inline-flex items-center gap-2 bg-lumi-500 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-lumi-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {adapting ? (
              <>Adapting (this can take a minute)...</>
            ) : (
              <>
                Adapt for {selectedIds.size} student{selectedIds.size === 1 ? '' : 's'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </section>

      {/* Step 2/3: review tabs */}
      {adaptations.length > 0 && (
        <section className="bg-white rounded-xl shadow-sm border p-5">
          <h3 className="font-semibold text-gray-900 mb-3">Review per student</h3>

          <div className="flex flex-wrap gap-2 border-b pb-3 mb-4">
            {adaptations.map((a) => {
              const dotColor =
                a.status === 'APPROVED' || a.status === 'DISTRIBUTED'
                  ? 'bg-green-500'
                  : a.status === 'COMPLETED'
                  ? 'bg-gray-400'
                  : a.status === 'FAILED'
                  ? 'bg-red-500'
                  : 'bg-yellow-400';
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
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium border transition ${
                    isActive
                      ? 'bg-lumi-500 text-white border-lumi-500'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <span className={`inline-block w-2 h-2 rounded-full ${dotColor}`} />
                  {name}
                </button>
              );
            })}
          </div>

          {!activeAdaptation ? (
            <p className="text-sm text-gray-500">Select a student tab above to review their adaptation.</p>
          ) : (
            <div>
              {/* Why this version? */}
              <button
                onClick={() => setShowWhy((v) => !v)}
                className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline mb-3"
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
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 mb-4 text-sm text-amber-900 space-y-1">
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
                    {activeAdaptation.personalContext?.documents?.length > 0 && ' -  '}
                    {activeAdaptation.personalContext?.documents
                      ?.map((d: any) => `${d.filename} (${d.category})`)
                      .join(', ')}
                  </p>
                  <p>
                    Teacher notes (snapshot at generation time,{' '}
                    {activeAdaptation.personalContext?.teacherNotes?.length ?? 0} chars):
                  </p>
                  <pre className="whitespace-pre-wrap text-xs bg-white rounded p-2 border border-amber-100">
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
                      {(activeAdaptation as any).generatedImageCount === 1 ? '' : 's'} for this lesson · ${' '}
                      {Number((activeAdaptation as any).imageGenerationCostUsd ?? 0).toFixed(4)}
                    </p>
                  )}
                </div>
              )}

              {/* Action bar */}
              <div className="flex flex-wrap gap-2 mb-4">
                {activeAdaptation.status === 'COMPLETED' && (
                  <button
                    onClick={() => handleApprove(activeAdaptation.id)}
                    className="text-sm bg-green-600 text-white px-3 py-1.5 rounded-xl hover:bg-green-700"
                  >
                    Approve
                  </button>
                )}
                {activeAdaptation.status === 'APPROVED' && (
                  <button
                    onClick={() => handleDistribute(activeAdaptation.id)}
                    className="text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-xl hover:bg-lumi-600"
                  >
                    Distribute
                  </button>
                )}
                <button
                  onClick={() => {
                    setEditing(!editing);
                    setEditContent(JSON.stringify(activeAdaptation.adaptedContent, null, 2));
                  }}
                  className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-xl hover:bg-gray-50"
                >
                  {editing ? 'Cancel edit' : 'Edit'}
                </button>
                <button
                  onClick={() => setShowHintBox((v) => !v)}
                  className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-xl hover:bg-gray-50"
                >
                  Regenerate with hint...
                </button>
              </div>

              {showHintBox && (
                <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 p-3">
                  <input
                    type="text"
                    value={hintInput}
                    onChange={(e) => setHintInput(e.target.value)}
                    placeholder="e.g. Make examples about football, she loves football"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-lumi-500 outline-none text-sm"
                  />
                  <div className="mt-2 flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setHintInput('');
                        setShowHintBox(false);
                      }}
                      className="text-sm text-gray-500"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRegenerate}
                      disabled={adapting || !hintInput.trim()}
                      className="text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-xl hover:bg-lumi-600 disabled:opacity-50"
                    >
                      Regenerate
                    </button>
                  </div>
                </div>
              )}

              {/* Personalized adaptation - full width for clear review */}
              <div className="rounded-xl border border-lumi-200 p-5 bg-lumi-50/40">
                <p className="text-xs font-medium text-lumi-700 mb-3">
                  PERSONALIZED FOR {activeAdaptation.student?.firstName?.toUpperCase()}
                </p>
                {editing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full h-72 px-3 py-2 border rounded-xl font-mono text-xs focus:ring-2 focus:ring-lumi-500 outline-none"
                    />
                    <button
                      onClick={handleSaveEdit}
                      className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm hover:bg-lumi-600"
                    >
                      Save Changes
                    </button>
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
  if (!content) return <p className="text-sm text-gray-500">No content yet.</p>;
  return (
    <div className="space-y-4 max-h-[60vh] overflow-y-auto">
      {content.sections?.map((section: any, idx: number) => {
        const sectionImages = Array.isArray(section.images) ? section.images : [];
        return (
          <div key={idx} className="border-b pb-3 last:border-0">
            {section.heading && <h4 className="font-semibold text-gray-800 mb-2">{section.heading}</h4>}
            {sectionImages
              .filter((im: any) => im.placement === 'section_top')
              .map((im: any) => (
                <GeneratedImageReview key={im.id} image={im} adaptationId={adaptationId} onRefresh={onRefresh} />
              ))}
            <div className="text-gray-700 text-sm whitespace-pre-line leading-relaxed">{section.content}</div>
            {sectionImages
              .filter((im: any) => !im.placement || im.placement === 'inline')
              .map((im: any) => (
                <GeneratedImageReview key={im.id} image={im} adaptationId={adaptationId} onRefresh={onRefresh} />
              ))}
            {section.glossary?.length > 0 && (
              <div className="mt-2 bg-amber-50 rounded-xl p-2">
                <p className="text-[11px] font-medium text-amber-700 mb-1">Glossary</p>
                {section.glossary.map((g: any, gi: number) => (
                  <p key={gi} className="text-xs text-amber-800">
                    <strong>{g.term}:</strong> {g.definition}
                  </p>
                ))}
              </div>
            )}
            {section.checkpoints?.length > 0 && (
              <div className="mt-2 bg-lumi-50 rounded-xl p-2">
                <p className="text-[11px] font-medium text-lumi-700 mb-1">Checkpoint</p>
                {section.checkpoints.map((cp: any, ci: number) => (
                  <div key={ci} className="text-xs text-lumi-800">
                    <p className="font-medium">{cp.question}</p>
                    <ul className="ml-4 mt-1">
                      {cp.options?.map((opt: string, oi: number) => (
                        <li key={oi} className={opt === cp.answer ? 'font-bold inline-flex items-center gap-1' : ''}>
                          {opt} {opt === cp.answer && <Check className="h-3.5 w-3.5 text-green-600" aria-label="correct answer" />}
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
        <div className="bg-gray-50 rounded-xl p-2 text-[11px] text-gray-500">
          <p>Reading Level: {content.metadata.readingLevel}</p>
          <p>Est. Time: {content.metadata.estimatedReadingTime}</p>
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
    <figure className="my-3 rounded-xl border border-gray-200 overflow-hidden bg-white">
      <AuthImage
        src={image.url}
        alt={image.alt}
        className="w-full"
        style={{ aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }}
      />
      {image.caption && (
        <figcaption className="text-xs text-gray-600 px-3 pt-2">{image.caption}</figcaption>
      )}
      <div className="flex items-center justify-between px-3 py-2 bg-amber-50 text-[11px] text-amber-900">
        <button
          type="button"
          onClick={() => setShowPrompt((v) => !v)}
          className="inline-flex items-center gap-1 font-medium hover:underline"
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
            className="text-amber-800 hover:underline"
            disabled={busy}
          >
            Edit prompt
          </button>
          <button
            type="button"
            onClick={() => handleRegenerate()}
            className="text-amber-800 hover:underline disabled:opacity-50"
            disabled={busy}
          >
            {busy ? '...' : 'Regenerate'}
          </button>
          <button
            type="button"
            onClick={handleRemove}
            className="text-red-600 hover:underline disabled:opacity-50"
            disabled={busy}
          >
            Remove
          </button>
        </div>
      </div>
      {showPrompt && (
        <pre className="text-[11px] text-gray-700 whitespace-pre-wrap p-3 border-t border-amber-100 bg-white">
          {image.generationPrompt ?? '(no prompt stored)'}
        </pre>
      )}
      {editing && (
        <div className="p-3 border-t border-amber-100 bg-white">
          <textarea
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            className="w-full h-32 px-2 py-1 border border-gray-300 rounded text-xs font-mono"
            placeholder="Describe the image (60-150 words)"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setDraftPrompt(image.generationPrompt ?? '');
              }}
              className="text-xs text-gray-500"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleRegenerate(draftPrompt)}
              disabled={busy || draftPrompt.trim().length < 20}
              className="text-xs bg-lumi-500 text-white px-3 py-1 rounded hover:bg-lumi-600 disabled:opacity-50"
            >
              Regenerate with new prompt
            </button>
          </div>
        </div>
      )}
      {err && <p className="text-[11px] text-red-600 px-3 pb-2">{err}</p>}
    </figure>
  );
}
