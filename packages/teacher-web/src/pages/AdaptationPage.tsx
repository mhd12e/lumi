import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';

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

type FilterMode = 'all' | 'with_profile' | 'with_context' | 'missing_context';

export function AdaptationPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [lesson, setLesson] = useState<any>(null);
  const [students, setStudents] = useState<ClassStudentItem[]>([]);
  const [adaptations, setAdaptations] = useState<Adaptation[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTabStudentId, setActiveTabStudentId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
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
        // Default selection: all students with any context
        const defaults = new Set(
          studs
            .filter(
              (s) =>
                s.profiles.length > 0 ||
                (s.documentCount ?? 0) > 0 ||
                (s.notesLength ?? 0) > 0,
            )
            .map((s) => s.id),
        );
        setSelectedIds(defaults);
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
    return students.filter((s) => {
      const hasProfile = s.profiles.length > 0;
      const hasContext = (s.documentCount ?? 0) > 0 || (s.notesLength ?? 0) > 0 || hasProfile;
      switch (filterMode) {
        case 'with_profile':
          return hasProfile;
        case 'with_context':
          return hasContext;
        case 'missing_context':
          return !hasContext;
        default:
          return true;
      }
    });
  }, [students, filterMode]);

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
      <Link to={`/app/lessons/${lessonId}`} className="text-sm text-lumi-600 hover:underline">
        &larr; Back to Lesson
      </Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">
        {lesson?.title} — Personalized adaptations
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
          <div className="flex gap-2 text-xs">
            {([
              ['all', 'All'],
              ['with_profile', 'With profile'],
              ['with_context', 'With context'],
              ['missing_context', 'Missing context'],
            ] as [FilterMode, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilterMode(key)}
                className={`px-3 py-1.5 rounded-full border transition ${
                  filterMode === key
                    ? 'bg-lumi-500 text-white border-lumi-500'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {students.length === 0 ? (
          <p className="text-sm text-gray-500">No students enrolled in this class yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filtered.map((s) => {
              const checked = selectedIds.has(s.id);
              const profile = s.profiles[0]?.profile.type ?? null;
              const docs = s.documentCount ?? 0;
              const hasNotes = (s.notesLength ?? 0) > 0;
              const hasContext = !!profile || docs > 0 || hasNotes;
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
                      <div className="flex gap-2 mt-0.5 text-xs text-gray-500">
                        <span className={profile ? 'text-amber-700' : 'text-gray-400'}>
                          {profile ?? '— no profile'}
                        </span>
                        <span aria-label="Documents" title={`${docs} document${docs === 1 ? '' : 's'}`}>
                          📄 {docs}
                        </span>
                        {hasNotes && (
                          <span aria-label="Notes" title={`${s.notesLength} chars of notes`}>
                            ✍️ Notes
                          </span>
                        )}
                        {!profile && docs === 0 && !hasNotes && (
                          <span className="text-amber-600" title="This student has no profile, documents, or notes">
                            ⚠️ No context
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
                        className="text-xs text-lumi-600 hover:underline"
                      >
                        Add context →
                      </Link>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        {selectedWithoutContext.length > 0 && (
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
            ⚠️ {selectedWithoutContext.length} selected student
            {selectedWithoutContext.length === 1 ? ' has' : 's have'} no profile and no context.
            The adaptation will be generic. Consider adding notes or documents first.
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            onClick={handleAdapt}
            disabled={adapting || selectedIds.size === 0}
            className="bg-lumi-500 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-lumi-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {adapting
              ? 'Adapting (this can take a minute)…'
              : `Adapt for ${selectedIds.size} student${selectedIds.size === 1 ? '' : 's'} →`}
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
                className="text-sm text-lumi-600 hover:underline mb-3"
              >
                {showWhy ? '▾' : '▸'} Why this version for{' '}
                {activeAdaptation.student?.firstName ?? 'this student'}?
              </button>
              {showWhy && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 mb-4 text-sm text-amber-900 space-y-1">
                  <p>
                    Profile:{' '}
                    <strong>{activeAdaptation.profileType ?? 'No profile'}</strong>
                  </p>
                  <p>
                    Documents fed in:{' '}
                    {activeAdaptation.personalContext?.documents?.length ?? 0}
                    {activeAdaptation.personalContext?.documents?.length > 0 && ' —  '}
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
                  Regenerate with hint…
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

              {/* Side-by-side */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 p-4 bg-gray-50">
                  <p className="text-xs font-medium text-gray-500 mb-2">ORIGINAL</p>
                  <div className="text-sm text-gray-700 whitespace-pre-line max-h-[60vh] overflow-y-auto">
                    {renderOriginal(lesson?.extractedContent)}
                  </div>
                </div>
                <div className="rounded-xl border border-lumi-200 p-4 bg-lumi-50/40">
                  <p className="text-xs font-medium text-lumi-700 mb-2">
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
                    <AdaptedView content={activeAdaptation.adaptedContent} />
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function renderOriginal(extractedContent: any): string {
  if (!extractedContent) return '(no extracted content)';
  const parts: string[] = [];
  if (extractedContent.title) parts.push(extractedContent.title);
  for (const s of extractedContent.sections ?? []) {
    if (s.heading) parts.push(`\n## ${s.heading}`);
    for (const p of s.paragraphs ?? []) parts.push(p);
    for (const list of s.lists ?? []) for (const item of list) parts.push(`- ${item}`);
  }
  return parts.join('\n');
}

function AdaptedView({ content }: { content: any }) {
  if (!content) return <p className="text-sm text-gray-500">No content yet.</p>;
  return (
    <div className="space-y-4 max-h-[60vh] overflow-y-auto">
      {content.sections?.map((section: any, idx: number) => (
        <div key={idx} className="border-b pb-3 last:border-0">
          {section.heading && <h4 className="font-semibold text-gray-800 mb-2">{section.heading}</h4>}
          <div className="text-gray-700 text-sm whitespace-pre-line leading-relaxed">{section.content}</div>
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
                      <li key={oi} className={opt === cp.answer ? 'font-bold' : ''}>
                        {opt} {opt === cp.answer && '✓'}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {content.metadata && (
        <div className="bg-gray-50 rounded-xl p-2 text-[11px] text-gray-500">
          <p>Reading Level: {content.metadata.readingLevel}</p>
          <p>Est. Time: {content.metadata.estimatedReadingTime}</p>
        </div>
      )}
    </div>
  );
}
