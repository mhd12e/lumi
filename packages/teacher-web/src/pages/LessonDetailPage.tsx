import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  FileText,
  FilePlus,
  Image as ImageIcon,
  Type as TypeIcon,
  Trash2,
  Download,
  Pencil,
  X,
  Plus,
} from 'lucide-react';
import { api } from '../lib/api';
import { AuthImage } from '../components/AuthImage';

interface LessonItem {
  id: string;
  kind: 'FILE' | 'TEXT';
  position: number;
  storageKey: string | null;
  originalFilename: string | null;
  mimeType: string | null;
  fileSize: number | null;
  textTitle: string | null;
  textContent: string | null;
  createdAt: string;
}

interface Lesson {
  id: string;
  classId?: string;
  title: string;
  description: string;
  status: string;
  items: LessonItem[];
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  ADAPTING: 'bg-purple-100 text-purple-700',
  ADAPTED: 'bg-indigo-100 text-indigo-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
};

const ACCEPTED_FILE_TYPES =
  '.pdf,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.html,.json,.xml,.jpg,.jpeg,.png,.gif,.webp';

export function LessonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingHeader, setEditingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({ title: '', description: '' });

  const [showTextForm, setShowTextForm] = useState(false);
  const [textForm, setTextForm] = useState({ title: '', content: '' });
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const data = await api.get(`/lessons/${id}`);
      setLesson(data);
      setHeaderForm({ title: data.title, description: data.description ?? '' });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const stats = useMemo(() => {
    const items = lesson?.items ?? [];
    const fileCount = items.filter((i) => i.kind === 'FILE').length;
    const textCount = items.filter((i) => i.kind === 'TEXT').length;
    const totalBytes = items.reduce((acc, i) => acc + (i.fileSize ?? 0), 0);
    return { fileCount, textCount, totalBytes };
  }, [lesson?.items]);

  const handleSaveHeader = async () => {
    if (!headerForm.title.trim()) return;
    try {
      await api.patch(`/lessons/${id}`, headerForm);
      setEditingHeader(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        const token = localStorage.getItem('accessToken');
        const res = await fetch(`/api/lessons/${id}/items/file`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          body: formData,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || `Upload failed (${res.status})`);
        }
      }
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textForm.content.trim()) return;
    setSavingItem(true);
    setError('');
    try {
      if (editingItemId) {
        await api.patch(`/lessons/${id}/items/${editingItemId}`, {
          title: textForm.title || null,
          content: textForm.content,
        });
      } else {
        await api.post(`/lessons/${id}/items/text`, {
          title: textForm.title || undefined,
          content: textForm.content,
        });
      }
      setTextForm({ title: '', content: '' });
      setEditingItemId(null);
      setShowTextForm(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSavingItem(false);
    }
  };

  const handleEditText = (item: LessonItem) => {
    setEditingItemId(item.id);
    setTextForm({ title: item.textTitle ?? '', content: item.textContent ?? '' });
    setShowTextForm(true);
  };

  const handleCancelText = () => {
    setEditingItemId(null);
    setTextForm({ title: '', content: '' });
    setShowTextForm(false);
  };

  const handleDeleteItem = async (itemId: string, label: string) => {
    if (!confirm(`Remove "${label}" from this lesson?`)) return;
    setDeletingItemId(itemId);
    try {
      await api.delete(`/lessons/${id}/items/${itemId}`);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingItemId(null);
    }
  };

  const handleDownload = async (item: LessonItem) => {
    if (item.kind !== 'FILE') return;
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`/api/lessons/${id}/items/${item.id}/file`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.originalFilename ?? 'download.bin';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!lesson) return <div className="text-center text-red-500 py-12" role="alert">Lesson not found</div>;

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
            {editingHeader ? (
              <div className="space-y-2">
                <input
                  value={headerForm.title}
                  onChange={(e) => setHeaderForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full text-2xl font-semibold text-gray-900 px-3 py-1.5 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                  maxLength={200}
                  autoFocus
                />
                <input
                  value={headerForm.description}
                  onChange={(e) => setHeaderForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Short description (optional)"
                  className="w-full text-sm text-gray-700 px-3 py-1.5 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                  maxLength={1000}
                />
                <div className="flex gap-2">
                  <button onClick={handleSaveHeader} className="text-sm bg-lumi-500 text-white px-3 py-1 rounded-xl hover:bg-lumi-600">
                    Save
                  </button>
                  <button onClick={() => { setEditingHeader(false); setHeaderForm({ title: lesson.title, description: lesson.description }); }} className="text-sm text-gray-500 hover:text-gray-700">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 group">
                  <h2 className="text-2xl font-semibold text-gray-900 truncate">{lesson.title}</h2>
                  <button
                    onClick={() => setEditingHeader(true)}
                    className="opacity-0 group-hover:opacity-100 transition text-gray-400 hover:text-lumi-600"
                    aria-label="Edit lesson title"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {lesson.description && (
                  <p className="text-sm text-gray-500 mt-0.5">{lesson.description}</p>
                )}
                <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLE[lesson.status] ?? 'bg-gray-100'}`}>
                    {lesson.status}
                  </span>
                  <span>
                    {stats.fileCount} file{stats.fileCount === 1 ? '' : 's'} · {stats.textCount} snippet{stats.textCount === 1 ? '' : 's'}
                    {stats.totalBytes > 0 && ` · ${formatBytes(stats.totalBytes)}`}
                  </span>
                </div>
              </>
            )}
          </div>
          <Link
            to={`/app/lessons/${id}/adapt`}
            aria-disabled={lesson.items.length === 0}
            onClick={(e) => {
              if (lesson.items.length === 0) e.preventDefault();
            }}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm ${
              lesson.items.length === 0
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                : 'bg-lumi-500 text-white hover:bg-lumi-600'
            }`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Adapt for students
          </Link>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {/* Add content panel */}
      <div className="grid sm:grid-cols-2 gap-3 mb-5">
        <DropZone
          uploading={uploading}
          onPick={() => fileInputRef.current?.click()}
          onFiles={handleFiles}
        />
        <button
          type="button"
          onClick={() => {
            setEditingItemId(null);
            setTextForm({ title: '', content: '' });
            setShowTextForm(true);
          }}
          className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 hover:border-lumi-300 hover:bg-lumi-50/40 p-6 transition group"
        >
          <TypeIcon className="h-6 w-6 text-gray-400 group-hover:text-lumi-500 transition" aria-hidden="true" />
          <span className="text-sm font-medium text-gray-700 mt-2">Add text snippet</span>
          <span className="text-xs text-gray-400 mt-0.5">Paste any text the lesson should include</span>
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        multiple
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      {/* Text editor modal */}
      {showTextForm && (
        <form onSubmit={handleAddText} className="bg-white rounded-xl shadow-sm border p-5 mb-5 space-y-3">
          <div className="flex items-start justify-between">
            <h3 className="font-semibold text-gray-900">
              {editingItemId ? 'Edit text snippet' : 'New text snippet'}
            </h3>
            <button type="button" onClick={handleCancelText} aria-label="Cancel" className="text-gray-400 hover:text-gray-600">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <input
            value={textForm.title}
            onChange={(e) => setTextForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title (optional, e.g. Section 1)"
            className="w-full px-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-lumi-500 outline-none"
            maxLength={200}
          />
          <textarea
            value={textForm.content}
            onChange={(e) => setTextForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Paste the lesson text..."
            className="w-full h-56 px-3 py-2 border rounded-xl text-sm font-mono focus:ring-2 focus:ring-lumi-500 outline-none"
            required
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={handleCancelText} className="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingItem || !textForm.content.trim()}
              className="inline-flex items-center gap-1 bg-lumi-500 text-white px-4 py-1.5 rounded-xl text-sm font-semibold hover:bg-lumi-600 disabled:opacity-50"
            >
              {savingItem ? 'Saving...' : (editingItemId ? 'Save changes' : <><Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add</>)}
            </button>
          </div>
        </form>
      )}

      {/* Item list */}
      {lesson.items.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          <FilePlus className="h-8 w-8 mx-auto text-gray-300" aria-hidden="true" />
          <p className="text-sm mt-2 font-medium">No content yet</p>
          <p className="text-xs mt-1 text-gray-400">Upload files or paste text. The AI reads everything you add.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {lesson.items.map((item) => (
            <ItemCard
              key={item.id}
              lessonId={lesson.id}
              item={item}
              onEdit={handleEditText}
              onDelete={(id, label) => handleDeleteItem(id, label)}
              onDownload={handleDownload}
              deleting={deletingItemId === item.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────

function DropZone({
  uploading,
  onPick,
  onFiles,
}: {
  uploading: boolean;
  onPick: () => void;
  onFiles: (files: FileList) => void;
}) {
  const [dragOver, setDragOver] = useState(false);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files.length > 0) onFiles(e.dataTransfer.files);
      }}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition cursor-pointer ${
        dragOver
          ? 'border-lumi-500 bg-lumi-50'
          : 'border-gray-200 hover:border-lumi-300 hover:bg-lumi-50/40'
      }`}
      onClick={onPick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPick(); }}
      aria-label="Upload files"
    >
      {uploading ? (
        <>
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-lumi-500" role="status" aria-label="Uploading" />
          <span className="text-sm text-gray-500 mt-2">Uploading...</span>
        </>
      ) : (
        <>
          <FilePlus className={`h-6 w-6 transition ${dragOver ? 'text-lumi-500' : 'text-gray-400'}`} aria-hidden="true" />
          <span className="text-sm font-medium text-gray-700 mt-2">Drop files or click</span>
          <span className="text-xs text-gray-400 mt-0.5">PDF, DOCX, PPTX, XLSX, images...</span>
        </>
      )}
    </div>
  );
}

function ItemCard({
  lessonId,
  item,
  onEdit,
  onDelete,
  onDownload,
  deleting,
}: {
  lessonId: string;
  item: LessonItem;
  onEdit: (item: LessonItem) => void;
  onDelete: (itemId: string, label: string) => void;
  onDownload: (item: LessonItem) => void;
  deleting: boolean;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);

  if (item.kind === 'TEXT') {
    const wordCount = (item.textContent ?? '').trim().split(/\s+/).filter(Boolean).length;
    return (
      <article className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <header className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b">
          <div className="flex items-center gap-2 min-w-0">
            <TypeIcon className="h-4 w-4 text-lumi-600 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{item.textTitle || 'Text snippet'}</p>
              <p className="text-xs text-gray-500">{wordCount} words</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => onEdit(item)} className="p-1.5 text-gray-500 hover:text-lumi-600 transition" aria-label="Edit">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              onClick={() => onDelete(item.id, item.textTitle || 'text snippet')}
              disabled={deleting}
              className="p-1.5 text-gray-400 hover:text-red-500 transition disabled:opacity-40"
              aria-label="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="px-5 py-3 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
          {item.textContent}
        </div>
      </article>
    );
  }

  // FILE
  const isImage = (item.mimeType ?? '').startsWith('image/');
  const isPdf = item.mimeType === 'application/pdf';
  const Icon = isImage ? ImageIcon : FileText;
  const fileUrl = `/api/lessons/${lessonId}/items/${item.id}/file`;

  return (
    <article className="bg-white rounded-xl shadow-sm border overflow-hidden">
      <header className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="h-4 w-4 text-lumi-600 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{item.originalFilename}</p>
            <p className="text-xs text-gray-500">
              {item.mimeType?.split('/').pop()} · {formatBytes(item.fileSize ?? 0)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {(isImage || isPdf) && (
            <button
              onClick={() => setPreviewOpen((v) => !v)}
              className="text-xs text-lumi-600 hover:underline px-2"
              aria-expanded={previewOpen}
            >
              {previewOpen ? 'Hide' : 'Preview'}
            </button>
          )}
          <button
            onClick={() => onDownload(item)}
            className="p-1.5 text-gray-500 hover:text-lumi-600 transition"
            aria-label="Download"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={() => onDelete(item.id, item.originalFilename ?? 'file')}
            disabled={deleting}
            className="p-1.5 text-gray-400 hover:text-red-500 transition disabled:opacity-40"
            aria-label="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>
      {previewOpen && isImage && (
        <div className="p-3 bg-gray-50">
          <AuthImage
            src={fileUrl}
            alt={item.originalFilename ?? ''}
            className="max-h-96 mx-auto rounded-lg shadow-sm"
          />
        </div>
      )}
      {previewOpen && isPdf && (
        <PdfPreview src={fileUrl} alt={item.originalFilename ?? 'PDF preview'} />
      )}
    </article>
  );
}

function PdfPreview({ src, alt }: { src: string; alt: string }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let revokedUrl: string | null = null;
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const res = await fetch(src, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`PDF fetch failed: ${res.status}`);
        const blob = await res.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        revokedUrl = url;
        setBlobUrl(url);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [src]);

  if (error) {
    return (
      <div className="p-6 text-center text-sm text-gray-500 bg-gray-50">
        PDF preview unavailable. Use Download instead.
      </div>
    );
  }
  if (!blobUrl) {
    return (
      <div className="p-6 text-center text-sm text-gray-400 bg-gray-50 animate-pulse">
        Loading PDF...
      </div>
    );
  }
  return (
    <div className="bg-gray-50 p-3">
      <iframe src={blobUrl} title={alt} className="w-full h-[500px] rounded-lg border" />
    </div>
  );
}

function formatBytes(n: number): string {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
