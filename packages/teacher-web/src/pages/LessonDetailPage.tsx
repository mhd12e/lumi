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
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner, Spinner } from '../components/ui/Spinner';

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

const STATUS_TONE: Record<string, 'neutral' | 'warning' | 'info' | 'success'> = {
  DRAFT: 'neutral',
  ADAPTING: 'warning',
  ADAPTED: 'info',
  DISTRIBUTED: 'success',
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

  if (loading) return <CenteredSpinner />;

  if (!lesson) return <Banner tone="danger">Lesson not found.</Banner>;

  return (
    <div>
      {lesson.classId ? (
        <Link to={`/app/classes/${lesson.classId}/lessons`} className="btn btn-sm btn-link px-0">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to lessons
        </Link>
      ) : (
        <button onClick={() => window.history.back()} className="btn btn-sm btn-link px-0">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
        </button>
      )}

      <div className="mb-6 mt-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            {editingHeader ? (
              <div className="space-y-2">
                <Input
                  value={headerForm.title}
                  onChange={(e) => setHeaderForm((f) => ({ ...f, title: e.target.value }))}
                  className="text-2xl font-semibold"
                  maxLength={200}
                  autoFocus
                />
                <Input
                  value={headerForm.description}
                  onChange={(e) => setHeaderForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Short description (optional)"
                  maxLength={1000}
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleSaveHeader}>Save</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => { setEditingHeader(false); setHeaderForm({ title: lesson.title, description: lesson.description }); }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="group flex items-center gap-2">
                  <h1 className="truncate text-2xl font-semibold tracking-tight text-ink-primary">{lesson.title}</h1>
                  <button
                    onClick={() => setEditingHeader(true)}
                    className="rounded-md p-1 text-ink-subtle opacity-0 transition group-hover:opacity-100 hover:bg-lumi-50 hover:text-lumi-600"
                    aria-label="Edit lesson title"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {lesson.description && (
                  <p className="mt-0.5 text-sm text-ink-muted">{lesson.description}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  <Badge tone={STATUS_TONE[lesson.status] || 'neutral'}>{lesson.status}</Badge>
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
            className={`btn btn-md ${lesson.items.length === 0 ? 'btn-secondary opacity-50 cursor-not-allowed' : 'btn-primary'}`}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Adapt for students
          </Link>
        </div>
      </div>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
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
          className="group flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line p-6 text-center transition hover:border-lumi-300 hover:bg-lumi-50/40"
        >
          <TypeIcon className="h-6 w-6 text-ink-subtle transition group-hover:text-lumi-500" aria-hidden="true" />
          <span className="text-sm font-semibold text-ink-primary">Add text snippet</span>
          <span className="text-xs text-ink-subtle">Paste any text the lesson should include</span>
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        multiple
        onChange={(e) => handleFiles(e.target.files)}
        className="sr-only"
      />

      {showTextForm && (
        <form onSubmit={handleAddText} className="card-padded mb-5 space-y-3">
          <div className="flex items-start justify-between">
            <h2 className="text-md font-semibold text-ink-primary">
              {editingItemId ? 'Edit text snippet' : 'New text snippet'}
            </h2>
            <button
              type="button"
              onClick={handleCancelText}
              aria-label="Cancel"
              className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Input
            value={textForm.title}
            onChange={(e) => setTextForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Title (optional, e.g. Section 1)"
            maxLength={200}
          />
          <Textarea
            value={textForm.content}
            onChange={(e) => setTextForm((f) => ({ ...f, content: e.target.value }))}
            placeholder="Paste the lesson text..."
            className="h-56 font-mono"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleCancelText}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={savingItem}
              disabled={!textForm.content.trim()}
              leadingIcon={!editingItemId && !savingItem ? <Plus className="h-3.5 w-3.5" /> : undefined}
            >
              {editingItemId ? 'Save changes' : 'Add'}
            </Button>
          </div>
        </form>
      )}

      {lesson.items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
          <FilePlus className="h-8 w-8 text-ink-subtle" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink-primary">No content yet</p>
          <p className="text-xs text-ink-muted">Upload files or paste text. The AI reads everything you add.</p>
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
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 transition ${
        dragOver
          ? 'border-lumi-500 bg-lumi-50'
          : 'border-line hover:border-lumi-300 hover:bg-lumi-50/40'
      }`}
      onClick={onPick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPick(); }}
      aria-label="Upload files"
    >
      {uploading ? (
        <>
          <Spinner size="md" />
          <span className="text-sm text-ink-muted">Uploading…</span>
        </>
      ) : (
        <>
          <FilePlus className={`h-6 w-6 transition ${dragOver ? 'text-lumi-500' : 'text-ink-subtle'}`} aria-hidden="true" />
          <span className="text-sm font-semibold text-ink-primary">Drop files or click</span>
          <span className="text-xs text-ink-subtle">PDF, DOCX, PPTX, XLSX, images…</span>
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
      <article className="card overflow-hidden">
        <header className="flex items-center justify-between border-b border-line bg-surface-subtle px-5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <TypeIcon className="h-4 w-4 flex-none text-lumi-600" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-primary">{item.textTitle || 'Text snippet'}</p>
              <p className="text-xs text-ink-muted">{wordCount} words</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => onEdit(item)} className="rounded-md p-1.5 text-ink-secondary transition hover:bg-lumi-50 hover:text-lumi-600" aria-label="Edit">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              onClick={() => onDelete(item.id, item.textTitle || 'text snippet')}
              disabled={deleting}
              className="rounded-md p-1.5 text-ink-subtle transition hover:bg-danger-50 hover:text-danger-600 disabled:opacity-40"
              aria-label="Delete"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="max-h-60 overflow-y-auto whitespace-pre-wrap px-5 py-3 text-sm leading-relaxed text-ink-secondary">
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
    <article className="card overflow-hidden">
      <header className="flex items-center justify-between border-b border-line bg-surface-subtle px-5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 flex-none text-lumi-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-primary">{item.originalFilename}</p>
            <p className="text-xs text-ink-muted">
              {item.mimeType?.split('/').pop()} · {formatBytes(item.fileSize ?? 0)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {(isImage || isPdf) && (
            <button
              onClick={() => setPreviewOpen((v) => !v)}
              className="px-2 text-xs font-semibold text-lumi-600 hover:underline"
              aria-expanded={previewOpen}
            >
              {previewOpen ? 'Hide' : 'Preview'}
            </button>
          )}
          <button
            onClick={() => onDownload(item)}
            className="rounded-md p-1.5 text-ink-secondary transition hover:bg-lumi-50 hover:text-lumi-600"
            aria-label="Download"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={() => onDelete(item.id, item.originalFilename ?? 'file')}
            disabled={deleting}
            className="rounded-md p-1.5 text-ink-subtle transition hover:bg-danger-50 hover:text-danger-600 disabled:opacity-40"
            aria-label="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>
      {previewOpen && isImage && (
        <div className="bg-surface-subtle p-3">
          <AuthImage
            src={fileUrl}
            alt={item.originalFilename ?? ''}
            className="mx-auto max-h-96 rounded-lg shadow-card"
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
      <div className="bg-surface-subtle p-6 text-center text-sm text-ink-muted">
        PDF preview unavailable. Use Download instead.
      </div>
    );
  }
  if (!blobUrl) {
    return (
      <div className="animate-pulse bg-surface-subtle p-6 text-center text-sm text-ink-subtle">
        Loading PDF…
      </div>
    );
  }
  return (
    <div className="bg-surface-subtle p-3">
      <iframe src={blobUrl} title={alt} className="h-[500px] w-full rounded-lg border border-line" />
    </div>
  );
}

function formatBytes(n: number): string {
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
