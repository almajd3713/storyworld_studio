import { BookOpenText, Database, Settings } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '../lib/utils';
import { CommandPalette } from './command-palette';

export function AppNav({ workspace = false }: { workspace?: boolean }) {
  return (
    <nav
      className={cn(
        'z-40 flex items-center justify-between border-ink/10 bg-paper/90 px-5 py-4 backdrop-blur-xl',
        workspace
          ? 'sticky top-0 border-b'
          : 'fixed left-1/2 top-5 w-[min(94vw,88rem)] -translate-x-1/2 rounded-full border shadow-[0_12px_45px_rgba(38,32,26,.08)]',
      )}
      aria-label="Primary navigation"
    >
      <Link to="/" className="flex items-center gap-3 font-semibold tracking-tight">
        <span className="grid size-9 place-items-center rounded-full bg-ink text-paper">
          <BookOpenText className="size-4" />
        </span>
        <span>Storyworld Studio</span>
      </Link>
      <div className="flex items-center gap-1">
        <CommandPalette />
        {workspace && (
          <NavLink
            to="/recovery"
            className={({ isActive }) =>
              cn(
                'rounded-full p-2.5 text-ink/55 transition hover:bg-ink/5 hover:text-ink',
                isActive && 'bg-ink/5 text-ink',
              )
            }
            aria-label="Recovery"
          >
            <Database className="size-4" />
          </NavLink>
        )}
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              'rounded-full p-2.5 text-ink/55 transition hover:bg-ink/5 hover:text-ink',
              isActive && 'bg-ink/5 text-ink',
            )
          }
          aria-label="Settings"
        >
          <Settings className="size-4" />
        </NavLink>
      </div>
    </nav>
  );
}
