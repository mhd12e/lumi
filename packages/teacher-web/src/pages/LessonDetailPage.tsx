import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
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

  useEffect(() => { loadLesson(); }, [id]);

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

  if (loading) {
    return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" role="status" aria-label="Loading" /></div>;
  }

  if (!lesson) return <div className="text-center text-red-500 py-12" role="alert">Lesson not found</div>;

  const content = lesson.extractedContent;

  return (
    <div>
      {lesson.classId ? (
        <Link to={`/app/classes/${lesson.classId}/lessons`} className="text-sm text-blue-600 hover:underline">&larr; Back to Lessons</Link>
      ) : (
        <button onClick={() => window.history.back()} className="text-sm text-blue-600 hover:underline">&larr; Back</button>
      )}

      <div className="flex justify-between items-start mt-2 mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">{lesson.title}</h2>
          <p className="text-sm text-gray-500">Status: {lesson.status}</p>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/app/lessons/${id}/adapt`}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition"
          >
            Adapt
          </Link>
          <button
            onClick={() => setEditing(!editing)}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
          >
            {editing ? 'Cancel Edit' : 'Edit Extraction'}
          </button>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{error}</div>}

      {editing ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Extracted Content (JSON)</label>
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none h-96 font-mono text-sm"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      ) : content ? (
        <div className="bg-white rounded-xl shadow-sm border divide-y">
          <div className="p-5">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Original vs Extracted</h3>
            <p className="text-sm text-gray-500">{content.sections?.length || 0} sections extracted</p>
          </div>
          {content.sections?.map((section: Section, idx: number) => (
            <div key={idx} className="p-5">
              {section.heading && (
                <h4 className="text-md font-semibold text-gray-800 mb-2">{section.heading}</h4>
              )}
              {section.paragraphs?.map((p: string, pi: number) => (
                <p key={pi} className="text-gray-700 mb-2 leading-relaxed">{p}</p>
              ))}
              {section.lists?.map((list: string[], li: number) => (
                <ul key={li} className="list-disc list-inside text-gray-700 mb-2 ml-4">
                  {list.map((item: string, ii: number) => (
                    <li key={ii}>{item}</li>
                  ))}
                </ul>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          No extracted content yet. Status: {lesson.status}
        </div>
      )}
    </div>
  );
}
