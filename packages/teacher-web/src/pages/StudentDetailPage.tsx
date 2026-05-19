import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileText, PencilLine, Upload, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Textarea } from '../components/ui/Input';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';

interface DocItem {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  category: string;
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

  if (!student) return <CenteredSpinner />;

  const profileType = student.profiles[0]?.profile.type ?? null;
  const className = student.classes[0]?.class.name;

  return (
    <div>
      <Link to="/app/students" className="btn btn-sm btn-link px-0">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to students
      </Link>

      <header className="mb-6 mt-3 flex flex-wrap items-center gap-4">
        <div className="flex h-14 w-14 flex-none items-center justify-center rounded-xl bg-lumi-100 text-2xl font-bold text-lumi-700" aria-hidden="true">
          {student.firstName.charAt(0)}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight text-ink-primary">
            {student.firstName} {student.lastName}
          </h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            <span className="font-mono">{student.studentCode}</span>
            {className && <> · Class: {className}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink-secondary">Profile:</span>
          {PROFILE_TYPES.map((type) => {
            const assigned = student.profiles.some((p) => p.profile.type === type);
            return (
              <button
                key={type}
                onClick={() => (assigned ? handleRemoveProfile(type) : handleAssignProfile(type))}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  assigned
                    ? 'border-warning-300 bg-warning-50 text-warning-700'
                    : 'border-line bg-surface text-ink-muted hover:bg-surface-subtle'
                }`}
              >
                {assigned && <Check className="h-3 w-3" aria-hidden="true" />}
                {type}
              </button>
            );
          })}
        </div>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card-padded">
          <h2 className="mb-3 inline-flex items-center gap-2 text-md font-semibold text-ink-primary">
            <FileText className="h-4 w-4" aria-hidden="true" /> Documents
            <span className="text-xs font-medium text-ink-subtle">({docs.length})</span>
          </h2>
          <label
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center transition ${
              uploading ? 'border-line bg-surface-subtle' : 'border-lumi-200 hover:border-lumi-400 hover:bg-lumi-50/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.html,.json,.xml,.jpg,.jpeg,.png"
              onChange={handleUpload}
              className="sr-only"
              disabled={uploading}
            />
            <Upload className="h-5 w-5 text-lumi-600" aria-hidden="true" />
            <span className="text-sm font-semibold text-ink-primary">
              {uploading ? 'Uploading…' : 'Click to upload assessment, IEP, or other context'}
            </span>
            <p className="text-xs text-ink-subtle">PDF, DOC/DOCX/RTF, PPT, XLS, CSV, TXT, MD, JPG/PNG · max 10 MB</p>
          </label>

          {docs.length === 0 ? (
            <p className="mt-4 text-center text-sm italic text-ink-muted">
              Nothing yet — upload an assessment or IEP so the AI understands {student.firstName}.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {docs.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center gap-3 rounded-md border border-line p-3 transition hover:bg-surface-subtle"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-primary">{d.filename}</p>
                    <p className="text-xs text-ink-muted">
                      {(d.fileSize / 1024).toFixed(0)} KB · {d.mimeType}
                    </p>
                  </div>
                  <select
                    value={d.category}
                    onChange={(e) => handleCategoryChange(d.id, e.target.value)}
                    className="select h-8 text-xs"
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
                    className="rounded-md p-1.5 text-ink-subtle transition hover:bg-danger-50 hover:text-danger-600"
                    aria-label={`Delete ${d.filename}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-padded flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-md font-semibold text-ink-primary">
              <PencilLine className="h-4 w-4" aria-hidden="true" /> Teacher notes
            </h2>
            <span
              className="text-xs text-ink-subtle"
              aria-live="polite"
            >
              {notesStatus === 'saving' && 'Saving…'}
              {notesStatus === 'saved' && notesSavedAt && `Saved ${formatRelative(notesSavedAt)}`}
              {notesStatus === 'error' && <span className="text-danger-600">Save failed</span>}
            </span>
          </div>
          <Textarea
            value={notesDraft}
            onChange={(e) => handleNotesChange(e.target.value)}
            onBlur={handleNotesBlur}
            placeholder={`What works for ${student.firstName}? What should the AI know?\n\nExample: "${student.firstName} responds well to lessons broken into 3 mini-quests with small wins. They lose focus with abstract analogies — keep examples concrete."`}
            className="min-h-[300px] flex-1 resize-none"
          />
          <p className="mt-2 text-xs text-ink-subtle">
            {notesDraft.length} / 10,000 characters
            {profileType ? <> · Profile baseline: <strong className="text-ink-secondary">{profileType}</strong></> : <> · No profile assigned</>}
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
