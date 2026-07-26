import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Database, FolderArchive, MonitorCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { api } from '../api/client';
import { AppNav } from '../components/app-nav';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [textScale, setTextScale] = useState(1);

  useEffect(() => {
    if (!settings.data) return;
    setTheme(settings.data.theme);
    setTextScale(settings.data.textScale);
  }, [settings.data]);

  const update = useMutation({
    mutationFn: () => api.updateSettings({ theme, textScale }),
    onSuccess: async (next) => {
      applyAppearance(next.theme, next.textScale);
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Settings saved');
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
        <div className="mt-10 max-w-3xl">
          <p className="mb-4 text-sm text-ink/45">Application settings</p>
          <h1 className="text-5xl font-semibold leading-none tracking-[-0.055em] md:text-7xl">
            Your workspace, kept close.
          </h1>
          <p className="mt-6 max-w-2xl leading-7 text-ink/55">
            Appearance preferences live in the local catalog. Project files and backups remain under
            backend-owned folders on this machine.
          </p>
        </div>

        {settings.isLoading ? (
          <Skeleton className="mt-14 h-80" />
        ) : settings.isError || !settings.data ? (
          <p className="mt-14 rounded-2xl border border-oxblood/20 bg-oxblood/5 p-5">
            {settings.error?.message ?? 'Settings are unavailable.'}
          </p>
        ) : (
          <form
            className="mt-14 grid gap-4 lg:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault();
              update.mutate();
            }}
          >
            <section className="rounded-[2rem] border border-ink/10 bg-white/45 p-7 md:p-9">
              <MonitorCog className="size-6 text-oxblood" />
              <h2 className="mt-10 text-3xl font-semibold tracking-[-0.04em]">Appearance</h2>
              <label className="mt-7 block space-y-2">
                <span className="text-sm font-medium">Theme</span>
                <select
                  className="h-11 w-full rounded-xl border border-ink/15 bg-paper px-3 text-sm outline-none transition focus:border-oxblood focus:ring-2 focus:ring-oxblood/15"
                  value={theme}
                  onChange={(event) => setTheme(event.target.value as 'system' | 'light' | 'dark')}
                >
                  <option value="system">Follow system</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <label className="mt-6 block space-y-3">
                <span className="flex justify-between text-sm font-medium">
                  Text scale <span>{Math.round(textScale * 100)}%</span>
                </span>
                <input
                  type="range"
                  min="0.8"
                  max="1.5"
                  step="0.05"
                  value={textScale}
                  onChange={(event) => setTextScale(Number(event.target.value))}
                  className="w-full accent-oxblood"
                />
              </label>
              <Button className="mt-8" disabled={update.isPending}>
                {update.isPending ? 'Saving' : 'Save appearance'}
              </Button>
            </section>

            <section className="rounded-[2rem] bg-ink p-7 text-paper md:p-9">
              <Database className="size-6 text-paper/65" />
              <h2 className="mt-10 text-3xl font-semibold tracking-[-0.04em]">Local storage</h2>
              <Location
                label="Project data"
                value={
                  settings.data.dataLocation === 'custom'
                    ? 'Custom backend directory'
                    : 'Operating system application data'
                }
              />
              <Location
                label="Backups"
                value={
                  settings.data.backupLocation === 'custom'
                    ? 'Custom backend directory'
                    : 'Operating system application data'
                }
                icon
              />
              <p className="mt-7 text-sm leading-6 text-paper/50">
                Exact native paths stay inside the backend boundary. Override storage locations
                through the documented backend environment variables.
              </p>
            </section>
          </form>
        )}
      </section>
    </main>
  );
}

function Location({
  label,
  value,
  icon = false,
}: {
  label: string;
  value: string;
  icon?: boolean;
}) {
  return (
    <div className="mt-7">
      <p className="mb-2 flex items-center gap-2 text-sm text-paper/50">
        {icon && <FolderArchive className="size-4" />}
        {label}
      </p>
      <span className="block rounded-xl bg-paper/8 p-3 text-sm leading-5 text-paper/80">
        {value}
      </span>
    </div>
  );
}

export function applyAppearance(theme: 'system' | 'light' | 'dark', scale: number) {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle(
    'dark',
    theme === 'dark' || (theme === 'system' && prefersDark),
  );
  document.documentElement.style.fontSize = `${Math.round(scale * 100)}%`;
}
