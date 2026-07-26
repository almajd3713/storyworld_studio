import { Database, Home, Search, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';

const destinations = [
  { to: '/', label: 'Projects', icon: Home },
  { to: '/recovery', label: 'Recovery', icon: Database },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <button
        className="grid size-9 place-items-center rounded-full text-ink/55 transition hover:bg-ink/5 hover:text-ink"
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
        title="Command palette (Ctrl+K)"
      >
        <Search className="size-4" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Go to</DialogTitle>
          </DialogHeader>
          <nav className="space-y-1" aria-label="Command palette">
            {destinations.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition hover:bg-ink/5"
              >
                <Icon className="size-4 text-ink/45" />
                {label}
              </Link>
            ))}
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
