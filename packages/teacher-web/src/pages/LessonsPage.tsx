import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

interface Lesson {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  _count: { adaptations: number };
}

const STATUS_COLORS: Record<string, string> = {
  UPLOADED: 'bg-yellow-100 text-yellow-700',
  EXTRACTING: 'bg-lumi-100 text-lumi-700',
  EXTRACTED: 'bg-green-100 text-green-700',
  ADAPTING: 'bg-purple-100 text-purple-700',
  ADAPTED: 'bg-indigo-100 text-indigo-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
};

export function LessonsPage() {
  const { classId } = useParams<{ classId: string }>();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'upload' | 'paste'>('upload');
  const [showForm, setShowForm] = useState(false);
  const [pasteForm, setPasteForm] = useState({ title: '', text: '' });
  const fileRef = useRef<HTMLInputElement>(null);

  const loadLessons = async () => {
    try {
      const data = await api.get(`/classes/${classId}/lessons`);
      setLessons(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLessons(); }, [classId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('classId', classId!);
      const res = await fetch('/api/lessons/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Upload failed');
      setShowForm(false);
      await loadLessons();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePaste = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setError('');
    try {
      await api.post('/lessons/text', { classId, ...pasteForm });
      setPasteForm({ title: '', text: '' });
      setShowForm(false);
      await loadLessons();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete lesson "${title}"?`)) return;
    try {
      await api.delete(`/lessons/${id}`);
      await loadLessons();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <Link to={`/app/classes/${classId}`} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Class
          </Link>
          <h2 className="text-2xl font-semibold text-gray-900 mt-1">Lessons</h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition"
        >
          {showForm ? 'Cancel' : '+ New Lesson'}
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <div className="flex gap-2 mb-4">
            <button onClick={() => setTab('upload')} className={`px-3 py-1.5 rounded-xl text-sm font-medium ${tab === 'upload' ? 'bg-lumi-100 text-lumi-700' : 'text-gray-600 hover:bg-gray-100'}`}>
              Upload File
            </button>
            <button onClick={() => setTab('paste')} className={`px-3 py-1.5 rounded-xl text-sm font-medium ${tab === 'paste' ? 'bg-lumi-100 text-lumi-700' : 'text-gray-600 hover:bg-gray-100'}`}>
              Paste Text
            </button>
          </div>

          {tab === 'upload' ? (
            <div>
              <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.html,.json,.xml,.jpg,.jpeg,.png" onChange={handleFileUpload} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full border-2 border-dashed border-gray-300 rounded-xl p-12 text-center cursor-pointer hover:border-lumi-400 hover:bg-lumi-50 transition"
                aria-label="Upload a lesson file - PDF, DOCX, PPTX, XLSX, image, or other"
              >
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
                    <p className="text-gray-600">Uploading and extracting...</p>
                  </div>
                ) : (
                  <>
                    <p className="text-gray-600 text-lg font-medium">Drop a file here or click to upload</p>
                    <p className="text-gray-400 text-sm mt-1">Supports PDF, DOCX, TXT</p>
                  </>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handlePaste} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lesson Title</label>
                <input
                  value={pasteForm.title}
                  onChange={(e) => setPasteForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                  placeholder="e.g. Photosynthesis"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lesson Content</label>
                <textarea
                  value={pasteForm.text}
                  onChange={(e) => setPasteForm((f) => ({ ...f, text: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none h-48 font-mono text-sm"
                  placeholder="Paste your lesson text here..."
                  required
                />
              </div>
              <button type="submit" disabled={uploading} className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 disabled:opacity-50 transition">
                {uploading ? 'Creating...' : 'Create Lesson'}
              </button>
            </form>
          )}
        </div>
      )}

      {lessons.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          <p className="text-lg">No lessons yet</p>
          <p className="mt-1 text-sm">Upload a PDF, DOCX, or paste text to create your first lesson.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson) => (
            <div key={lesson.id} className="bg-white rounded-xl shadow-sm border p-5 flex justify-between items-center hover:shadow-md transition">
              <div>
                <Link to={`/app/lessons/${lesson.id}`} className="text-lg font-medium text-gray-900 hover:text-lumi-600 transition">
                  {lesson.title}
                </Link>
                <div className="flex items-center gap-3 mt-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[lesson.status] || 'bg-gray-100'}`}>
                    {lesson.status}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(lesson.createdAt).toLocaleDateString()}
                  </span>
                  <span className="text-xs text-gray-400">
                    {lesson._count.adaptations} adaptations
                  </span>
                </div>
              </div>
              <button onClick={() => handleDelete(lesson.id, lesson.title)} className="text-gray-400 hover:text-red-500 text-sm">
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
