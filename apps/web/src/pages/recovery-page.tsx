import { useMutation, useQuery } from '@tanstack/react-query';
import { Activity, RotateCcw, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { api, type Job } from '../api/client';
import { AppNav } from '../components/app-nav';
import { Button } from '../components/ui/button';
import { Progress } from '../components/ui/progress';
import { Skeleton } from '../components/ui/skeleton';
import { useJob } from '../hooks/use-job';

export function RecoveryPage() {
  const projects = useQuery({ queryKey: ['projects'], queryFn: api.projects });
  const [selectedId, setSelectedId] = useState('');
  const projectId = selectedId || projects.data?.[0]?.id || '';
  const snapshots = useQuery({
    queryKey: ['snapshots', projectId],
    queryFn: () => api.snapshots(projectId),
    enabled: Boolean(projectId),
  });
  const [jobId, setJobId] = useState<string | null>(null);
  const job = useJob(jobId);
  const currentProject = useMemo(
    () => projects.data?.find((project) => project.id === projectId),
    [projectId, projects.data],
  );

  const integrity = useMutation({
    mutationFn: () => api.checkIntegrity(projectId),
    onSuccess: (created) => setJobId(created.id),
    onError: (error) => toast.error(error.message),
  });
  const restore = useMutation({
    mutationFn: (snapshotId: string) => api.restoreSnapshot(projectId, snapshotId),
    onSuccess: (created) => {
      setJobId(created.id);
      toast.message('Restore queued', {
        description: 'A safety snapshot is created before the selected state is restored.',
      });
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <main className="min-h-screen bg-paper text-ink">
      <AppNav workspace />
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-24">
        <Link to="/" className="text-sm text-ink/50 transition hover:text-ink">
          Back to projects
        </Link>
        <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-4 text-sm text-ink/45">Recovery and integrity</p>
            <h1 className="max-w-4xl text-5xl font-semibold leading-none tracking-[-0.055em] md:text-7xl">
              Inspect first. Restore deliberately.
            </h1>
          </div>
          <Button
            variant="secondary"
            disabled={!projectId || integrity.isPending}
            onClick={() => integrity.mutate()}
          >
            <Activity className="size-4" />
            Check integrity
          </Button>
        </div>

        {projects.isLoading ? (
          <Skeleton className="mt-14 h-80" />
        ) : !projects.data?.length ? (
          <div className="mt-14 rounded-[2rem] border border-ink/10 bg-white/45 p-8">
            <h2 className="text-2xl font-semibold">No projects to inspect</h2>
            <p className="mt-3 text-ink/55">Create or import a project from the launcher.</p>
          </div>
        ) : (
          <>
            <label className="mt-14 block max-w-xl space-y-2">
              <span className="text-sm font-medium">Project</span>
              <select
                className="h-12 w-full rounded-xl border border-ink/15 bg-paper px-4 outline-none transition focus:border-oxblood focus:ring-2 focus:ring-oxblood/15"
                value={projectId}
                onChange={(event) => {
                  setSelectedId(event.target.value);
                  setJobId(null);
                }}
              >
                {projects.data.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            {job.data && <JobResult job={job.data} />}

            <div className="mt-10 overflow-hidden rounded-[2rem] border border-ink/10">
              <div className="flex items-center justify-between bg-ink p-6 text-paper md:p-8">
                <div>
                  <p className="text-sm text-paper/45">Available states</p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                    {currentProject?.name}
                  </h2>
                </div>
                <ShieldCheck className="size-6 text-paper/60" />
              </div>
              {snapshots.isLoading ? (
                <Skeleton className="m-6 h-40" />
              ) : snapshots.data?.length ? (
                <ul className="divide-y divide-ink/10">
                  {snapshots.data.map((snapshot) => (
                    <li
                      key={snapshot.id}
                      className="flex flex-col gap-5 bg-white/35 p-6 md:flex-row md:items-center md:justify-between md:p-8"
                    >
                      <div>
                        <h3 className="font-semibold">{snapshot.label}</h3>
                        <p className="mt-1 text-sm text-ink/45">
                          {new Date(snapshot.createdAt).toLocaleString()} ·{' '}
                          {snapshot.checksum.slice(0, 12)}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        disabled={restore.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              'Restore this snapshot? A safety snapshot will be created first.',
                            )
                          ) {
                            restore.mutate(snapshot.id);
                          }
                        }}
                      >
                        <RotateCcw className="size-4" />
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="bg-white/35 p-8 text-ink/55">
                  No snapshots yet. Create one from the project workspace.
                </p>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

function JobResult({ job }: { job: Job }) {
  return (
    <section className="mt-8 rounded-2xl border border-ink/10 bg-white/45 p-5">
      <div className="mb-3 flex items-center justify-between text-sm">
        <span>{job.message ?? 'Operation in progress'}</span>
        <span>{job.progress}%</span>
      </div>
      <Progress value={job.progress} />
    </section>
  );
}
