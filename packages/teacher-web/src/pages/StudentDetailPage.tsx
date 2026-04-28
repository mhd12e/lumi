import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileText, PencilLine } from 'lucide-react';
import { api } from '../lib/api';

interface DocItem {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  category: string;
  extractionStatus: string;
  extractionError?: string | null;
  createdAt: string;
}

interface StudentDetail {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  l1Language: string | null;
  teacherNotes: string;
  classes: { class: { id: string; name: string; grade: string; subject: string } }[];
  profiles: { profile: { type: string } }[];
}

const CATEGORIES = [
  'ASSESSMENT',
  'IEP',
  'MEDICAL',
  'BEHAVIORAL',
  'WORK_SAMPLE',
  'OTHER',
];

const PROFILE_TYPES = ['DYSLEXIA', 'ADHD'];

const ACCESS_TOKEN_KEY = 'accessToken';

export function StudentDetailPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesSavedAt, setNotesSavedAt] = useState<Date | null>(null);
  const [notesStatus, setNotesStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | undefined>();

  const load = async () => {
    try {
      const [s, d] = await Promise.all([
        api.get(`/students/${studentId}`),
        api.get(`/students/${studentId}/documents`),
      ]);
      setStudent(s);
      setNotesDraft(s.teacherNotes ?? '');
      setDocs(d);
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, [studentId]);

  const saveNotes = useCallback(
    async (next: string) => {
      setNotesStatus('saving');
      try {
        await api.patch(`/students/${studentId}/notes`, { teacherNotes: next });
        setNotesStatus('saved');
        setNotesSavedAt(new Date());
      } catch (e: any) {
        setNotesStatus('error');
        setError(e.message);
      }
    },
    [studentId],
  );

  const handleNotesChange = (val: string) => {
    setNotesDraft(val);
    setNotesStatus('idle');
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => saveNotes(val), 1000);
  };

  const handleNotesBlur = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    saveNotes(notesDraft);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/students/${studentId}/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem(ACCESS_TOKEN_KEY)}` },
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Upload failed');
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCategoryChange = async (docId: string, category: string) => {
    try {
      await api.patch(`/students/${studentId}/documents/${docId}`, { category });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async (docId: string, filename: string) => {
    if (!confirm(`Delete "${filename}"? This removes the file too.`)) return;
    try {
      await api.delete(`/students/${studentId}/documents/${docId}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAssignProfile = async (type: string) => {
    try {
      await api.post(`/students/${studentId}/profiles`, { profileType: type });
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRemoveProfile = async (type: string) => {
    try {
      await api.delete(`/students/${studentId}/profiles/${type}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (!student) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  const profileType = student.profiles[0]?.profile.type ?? null;
  const className = student.classes[0]?.class.name;

  return (
    <div>
      <Link to="/app/students" className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to students
      </Link>

      <header className="mt-3 mb-6 flex items-center gap-4">
        <div className="size-14 rounded-2xl bg-lumi-100 text-lumi-700 flex items-center justify-center text-2xl font-bold">
          {student.firstName.charAt(0)}
        </div>
        <div className="flex-1">
          <h2 className="text-2xl font-semibold text-gray-900">
            {student.firstName} {student.lastName}
          </h2>
          <p className="text-sm text-gray-500">
            Code: {student.studentCode}
            {className && <> · Class: {className}</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">Profile:</span>
          {PROFILE_TYPES.map((type) => {
            const assigned = student.profiles.some((p) => p.profile.type === type);
            return (
              <button
                key={type}
                onClick={() => (assigned ? handleRemoveProfile(type) : handleAssignProfile(type))}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border transition ${
                  assigned
                    ? 'bg-amber-100 text-amber-700 border-amber-300'
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {assigned && <Check className="h-3 w-3" aria-hidden="true" />}
                {type}
              </button>
            );
          })}
        </div>
      </header>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      <div className="grid md:grid-cols-2 gap-5 mb-6">
        {/* Documents card */}
        <section className="bg-white rounded-xl shadow-sm border p-5">
          <h3 className="inline-flex items-center gap-2 font-semibold text-gray-900 mb-3">
            <FileText className="h-4 w-4" aria-hidden="true" /> Documents ({docs.length})
          </h3>
          <label
            className={`block rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition ${
              uploading ? 'bg-gray-50 border-gray-200' : 'border-lumi-200 hover:border-lumi-400 hover:bg-lumi-50/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.html,.json,.xml,.jpg,.jpeg,.png"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
            <span className="text-sm text-gray-600">
              {uploading ? 'Uploading...' : 'Click to upload assessment, IEP, or other context'}
            </span>
            <p className="text-xs text-gray-400 mt-1">PDF, DOC/DOCX/RTF/ODT, PPT/PPTX, XLS/XLSX, CSV/TSV, TXT/MD/HTML, JPG/PNG (max 10MB)</p>
          </label>

          {docs.length === 0 ? (
            <p className="text-sm text-gray-500 mt-4 text-center italic">
              Nothing yet - upload an assessment or IEP so the AI understands {student.firstName}.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {docs.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center gap-3 rounded-xl border border-gray-100 p-3 hover:bg-gray-50"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{d.filename}</p>
                    <p className="text-xs text-gray-500">
                      {(d.fileSize / 1024).toFixed(0)} KB ·{' '}
                      <span className={d.extractionStatus === 'COMPLETED' ? 'text-green-600' : d.extractionStatus === 'FAILED' ? 'text-red-600' : 'text-gray-500'}>
                        {d.extractionStatus.toLowerCase()}
                      </span>
                    </p>
                  </div>
                  <select
                    value={d.category}
                    onChange={(e) => handleCategoryChange(d.id, e.target.value)}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1 bg-white"
                    aria-label="Document category"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleDelete(d.id, d.filename)}
                    className="text-xs text-red-500 hover:text-red-700"
                    aria-label={`Delete ${d.filename}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Notes card */}
        <section className="bg-white rounded-xl shadow-sm border p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="inline-flex items-center gap-2 font-semibold text-gray-900">
              <PencilLine className="h-4 w-4" aria-hidden="true" /> Teacher notes
            </h3>
            <span className="text-xs text-gray-400">
              {notesStatus === 'saving' && 'Saving...'}
              {notesStatus === 'saved' && notesSavedAt && `Saved ${formatRelative(notesSavedAt)}`}
              {notesStatus === 'error' && 'Save failed'}
            </span>
          </div>
          <textarea
            value={notesDraft}
            onChange={(e) => handleNotesChange(e.target.value)}
            onBlur={handleNotesBlur}
            placeholder={`What works for ${student.firstName}? What should the AI know?\n\nExample: "${student.firstName} responds well to lessons broken into 3 mini-quests with small wins. They lose focus with abstract analogies - keep examples concrete."`}
            className="flex-1 min-h-[300px] px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-lumi-500 outline-none resize-none"
          />
          <p className="text-xs text-gray-400 mt-2">
            {notesDraft.length} / 10,000 characters
            {profileType ? <> · Profile baseline: <strong>{profileType}</strong></> : <> · No profile assigned</>}
          </p>
        </section>
      </div>
    </div>
  );
}

function formatRelative(d: Date): string {
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return d.toLocaleTimeString();
}
