import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, FileText, Layers, Sparkles, Pencil } from 'lucide-react';
import { api } from '../lib/api';

interface Section {
  heading: string;
  paragraphs: string[];
  images: string[];
  lists: string[][];
}

interface Extraction {
  id: string;
  title: string;
  status: string;
  classId?: string;
  extractedContent: { title: string; sections: Section[] } | null;
}

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  PROCESSING: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
};

export function LessonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [lesson, setLesson] = useState<Extraction | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadLesson = async () => {
    try {
      const data = await api.get(`/lessons/${id}/extraction`);
      setLesson(data);
      setEditTitle(data.title);
      setEditContent(JSON.stringify(data.extractedContent, null, 2));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLesson();
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      let parsedContent;
      try {
        parsedContent = JSON.parse(editContent);
      } catch {
        setError('Invalid JSON in extracted content');
        setSaving(false);
        return;
      }
      await api.patch(`/lessons/${id}/extraction`, {
        title: editTitle,
        extractedContent: parsedContent,
      });
      setEditing(false);
      await loadLesson();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const stats = useMemo(() => {
    const sections = lesson?.extractedContent?.sections ?? [];
    let paragraphs = 0;
    let listItems = 0;
    let words = 0;
    for (const s of sections) {
      paragraphs += s.paragraphs?.length ?? 0;
      for (const p of s.paragraphs ?? []) words += p.trim().split(/\s+/).filter(Boolean).length;
      for (const list of s.lists ?? []) {
        listItems += list.length;
        for (const item of list) words += item.trim().split(/\s+/).filter(Boolean).length;
      }
    }
    const minutes = Math.max(1, Math.round(words / 200));
    return { sections: sections.length, paragraphs, listItems, words, minutes };
  }, [lesson?.extractedContent]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!lesson) return <div className="text-center text-red-500 py-12" role="alert">Lesson not found</div>;

  const content = lesson.extractedContent;

  return (
    <div>
      {lesson.classId ? (
        <Link to={`/app/classes/${lesson.classId}/lessons`} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Lessons
        </Link>
      ) : (
        <button onClick={() => window.history.back()} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
        </button>
      )}

      {/* Header */}
      <div className="mt-3 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-semibold text-gray-900 truncate">{lesson.title}</h2>
            <div className="flex items-center gap-2 mt-1.5 text-sm text-gray-500">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLE[lesson.status] ?? 'bg-gray-100'}`}>
                {lesson.status}
              </span>
              {content && <span>{stats.sections} section{stats.sections === 1 ? '' : 's'} · {stats.words.toLocaleString()} words · ~{stats.minutes} min read</span>}
            </div>
          </div>
          <Link
            to={`/app/lessons/${id}/adapt`}
            className="inline-flex items-center gap-2 bg-lumi-500 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-lumi-600 transition shadow-sm"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Adapt for students
          </Link>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {editing ? (
        <div className="bg-white rounded-xl shadow-sm border p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 inline-flex items-center gap-2">
                <Pencil className="h-4 w-4" aria-hidden="true" /> Edit lesson content
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Power-user: edit the raw structured content. Adaptations regenerate from this.
              </p>
            </div>
            <button
              onClick={() => setEditing(false)}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Content (JSON)</label>
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none h-96 font-mono text-xs"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-lumi-500 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-lumi-600 disabled:opacity-50 transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      ) : content ? (
        <>
          {/* Stat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            <Stat icon={<Layers className="h-4 w-4" aria-hidden="true" />} label="Sections" value={stats.sections} />
            <Stat icon={<FileText className="h-4 w-4" aria-hidden="true" />} label="Paragraphs" value={stats.paragraphs} />
            <Stat label="List items" value={stats.listItems} />
            <Stat label="Reading time" value={`~${stats.minutes} min`} />
          </div>

          {/* Reading preview */}
          <article className="bg-white rounded-xl shadow-sm border divide-y">
            <header className="p-5">
              <p className="text-[11px] uppercase tracking-wide font-medium text-gray-400">Lesson preview</p>
              <h3 className="text-lg font-semibold text-gray-900 mt-0.5">{content.title || lesson.title}</h3>
            </header>
            {content.sections?.length ? (
              content.sections.map((section: Section, idx: number) => (
                <section key={idx} className="p-5">
                  {section.heading && (
                    <h4 className="text-base font-semibold text-gray-800 mb-3">{section.heading}</h4>
                  )}
                  {section.paragraphs?.map((p: string, pi: number) => (
                    <p key={pi} className="text-gray-700 mb-3 leading-relaxed last:mb-0">{p}</p>
                  ))}
                  {section.lists?.map((list: string[], li: number) => (
                    <ul key={li} className="list-disc list-inside text-gray-700 mb-3 ml-4 space-y-1 last:mb-0">
                      {list.map((item: string, ii: number) => (
                        <li key={ii}>{item}</li>
                      ))}
                    </ul>
                  ))}
                </section>
              ))
            ) : (
              <p className="p-5 text-sm text-gray-500 italic">This lesson has no sections yet.</p>
            )}
          </article>

          {/* Subtle power-user action */}
          <div className="mt-4 text-right">
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-lumi-600 transition"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" /> Edit raw content
            </button>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          No content extracted yet. Status: {lesson.status}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon?: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
        {icon}
        {label}
      </div>
      <p className="text-xl font-semibold text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}
