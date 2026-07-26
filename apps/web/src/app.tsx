import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { api } from './api/client';
import { Button } from './components/ui/button';
import { LauncherPage } from './pages/launcher-page';
import { ProjectPage } from './pages/project-page';
import { RecoveryPage } from './pages/recovery-page';
import { applyAppearance, SettingsPage } from './pages/settings-page';

export function App() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: api.ready,
    retry: 2,
    refetchInterval: (query) => (query.state.status === 'error' ? 3_000 : false),
  });
  const appearance = useQuery({
    queryKey: ['settings'],
    queryFn: api.settings,
    enabled: health.isSuccess,
  });

  useEffect(() => {
    if (appearance.data) {
      applyAppearance(appearance.data.theme, appearance.data.textScale);
    }
  }, [appearance.data]);

  return (
    <>
      {health.isError && (
        <div
          className="fixed inset-x-0 bottom-4 z-[100] mx-auto flex w-[min(92vw,44rem)] items-center justify-between gap-4 rounded-2xl border border-oxblood/25 bg-paper/95 p-4 shadow-2xl backdrop-blur"
          role="alert"
        >
          <p className="text-sm">
            The local backend is unavailable. Your project files have not been changed.
          </p>
          <Button size="sm" variant="secondary" onClick={() => void health.refetch()}>
            Retry
          </Button>
        </div>
      )}
      <Routes>
        <Route path="/" element={<LauncherPage />} />
        <Route path="/projects/:projectId" element={<ProjectPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/recovery" element={<RecoveryPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper p-6 text-center text-ink">
      <div>
        <p className="text-sm text-ink/45">404</p>
        <h1 className="mt-3 text-5xl font-semibold tracking-[-0.05em]">Page not found</h1>
        <Button asChild className="mt-7">
          <a href="/">Return to projects</a>
        </Button>
      </div>
    </main>
  );
}
