import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BookOpen, Download, FileText, MoreHorizontal, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../api/client';
import { AppNav } from '../components/app-nav';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { Skeleton } from '../components/ui/skeleton';
import { useJob } from '../hooks/use-job';

export function ProjectPage() {
  const { projectId = '' } = useParams();
  const queryClient = useQueryClient();
  const project = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.openProject(projectId),
  });
  const snapshots = useQuery({
    queryKey: ['snapshots', projectId],
    queryFn: () => api.snapshots(projectId),
  });
  const [jobId, setJobId] = useState<string | null>(null);
  const job = useJob(jobId);

  const snapshotMutation = useMutation({
    mutationFn: () => api.createSnapshot(projectId),
    onSuccess: async () => {
      toast.success('Snapshot created');
      await queryClient.invalidateQueries({ queryKey: ['snapshots', projectId] });
    },
    onError: (error) => toast.error(error.message),
  });
  const exportMutation = useMutation({
    mutationFn: () => api.exportProject(projectId),
    onSuccess: (createdJob) => setJobId(createdJob.id),
    onError: (error) => toast.error(error.message),
  });

  if (project.isLoading) {
    return <Skeleton className="m-10 h-96" />;
  }
  if (project.isError || !project.data) {
    return <CenteredError message={project.error?.message ?? 'Project could not be opened.'} />;
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <AppNav workspace />
      <div className="grid min-h-[calc(100vh-73px)] lg:grid-cols-[18rem_1fr]">
        <aside className="border-r border-ink/10 bg-bone/60 p-5">
          <Link to="/" className="mb-8 block text-sm text-ink/50 hover:text-ink">
            All projects
          </Link>
          <h1 className="mb-8 text-2xl font-semibold tracking-[-0.035em]">{project.data.name}</h1>
          <nav className="space-y-1" aria-label="Project sections">
            <ProjectNavItem icon={BookOpen} label="Manuscript" active />
            <ProjectNavItem icon={FileText} label="Documents" />
            <ProjectNavItem icon={Archive} label="World" />
            <ProjectNavItem icon={MoreHorizontal} label="More" />
          </nav>
        </aside>

        <section className="p-6 md:p-10 lg:p-14">
          <div className="mx-auto max-w-6xl">
            <div className="mb-16 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="mb-3 text-sm text-ink/45">Writing workspace</p>
                <h2 className="max-w-3xl text-5xl font-semibold leading-none tracking-[-0.055em] md:text-7xl">
                  The page is ready when you are.
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => snapshotMutation.mutate()}
                  disabled={snapshotMutation.isPending}
                >
                  <ShieldCheck className="size-4" />
                  Snapshot
                </Button>
                <Button onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
                  <Download className="size-4" />
                  Export
                </Button>
              </div>
            </div>

            {job.data && (
              <div className="mb-8 rounded-2xl border border-ink/10 bg-white/45 p-5">
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span>{job.data.message ?? 'Preparing portable archive'}</span>
                  <span>{job.data.progress}%</span>
                </div>
                <Progress value={job.data.progress} />
                {job.data.status === 'succeeded' && job.data.downloadUrl && (
                  <a
                    className="mt-4 inline-flex text-sm font-medium text-oxblood underline underline-offset-4"
                    href={job.data.downloadUrl}
                  >
                    Download archive
                  </a>
                )}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <article className="rounded-[2rem] border border-ink/10 bg-white/45 p-7">
                <p className="text-sm text-ink/45">Project identity</p>
                <p className="mt-4 break-all font-mono text-sm">{project.data.id}</p>
                <p className="mt-8 text-sm text-ink/45">
                  Last opened {new Date(project.data.lastOpenedAt).toLocaleString()}
                </p>
              </article>
              <article className="rounded-[2rem] border border-ink/10 bg-ink p-7 text-paper">
                <p className="text-sm text-paper/45">Recoverable states</p>
                <p className="mt-4 text-5xl font-semibold">{snapshots.data?.length ?? 0}</p>
                <Link
                  to="/recovery"
                  className="mt-8 inline-flex text-sm underline decoration-paper/40 underline-offset-4"
                >
                  Open recovery
                </Link>
              </article>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function ProjectNavItem({
  icon: Icon,
  label,
  active = false,
}: {
  icon: typeof BookOpen;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
        active ? 'bg-ink text-paper' : 'text-ink/55 hover:bg-ink/5 hover:text-ink'
      }`}
    >
      <Icon className="size-4" />
      {label}
    </button>
  );
}

function CenteredError({ message }: { message: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
      <div className="max-w-md text-center">
        <h1 className="text-3xl font-semibold">Project unavailable</h1>
        <p className="mt-3 text-ink/55">{message}</p>
        <Button asChild className="mt-6">
          <Link to="/">Return to projects</Link>
        </Button>
      </div>
    </main>
  );
}
