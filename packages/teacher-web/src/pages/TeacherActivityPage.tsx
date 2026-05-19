import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, GraduationCap, BookOpen, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';

function StatTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <Card padded className="flex items-center gap-4">
      <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink-primary">{value}</p>
      </div>
    </Card>
  );
}

export function TeacherActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.get(`/admin/activity/teachers/${id}`).then(setData).catch(() => {}).finally(() => setLoading(false)); }, [id]);

  if (loading) return <CenteredSpinner />;
  if (!data) return <Banner tone="danger">Teacher not found.</Banner>;

  return (
    <div>
      <Link to="/app/admin/teachers" className="btn btn-sm btn-link px-0">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to teachers
      </Link>
      <h1 className="mb-1 mt-2 text-2xl font-semibold tracking-tight text-ink-primary">{data.teacher.name}</h1>
      <p className="mb-6 text-sm text-ink-muted">{data.teacher.email} · {data.teacher.role}</p>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <StatTile icon={GraduationCap} label="Classes" value={data.summary.totalClasses} />
        <StatTile icon={BookOpen} label="Lessons" value={data.summary.totalLessons} />
        <StatTile icon={Sparkles} label="Adaptations" value={data.summary.totalAdaptations} />
      </div>

      {data.classes.length > 0 && (
        <div className="card mb-6 overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-md font-semibold text-ink-primary">Classes</h2>
          </div>
          <ul className="divide-y divide-line">
            {data.classes.map((c: any) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3">
                <span className="text-sm text-ink-primary">{c.name} — Grade {c.grade}, {c.subject}</span>
                <span className="text-sm text-ink-muted">{c._count.students} students</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.lessons.length > 0 && (
        <div className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-md font-semibold text-ink-primary">Lessons</h2>
          </div>
          <ul className="divide-y divide-line">
            {data.lessons.map((l: any) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-primary">{l.title}</p>
                  <p className="text-xs text-ink-subtle">{new Date(l.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex flex-none items-center gap-2">
                  <Badge tone="neutral">{l.status}</Badge>
                  <span className="text-xs text-ink-subtle">{l._count.adaptations} adaptations</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
