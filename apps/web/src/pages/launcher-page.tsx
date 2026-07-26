import { useGSAP } from '@gsap/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api } from '../api/client';
import { AppNav } from '../components/app-nav';
import { CreateProjectDialog, ImportProjectButton } from '../components/project-dialogs';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function LauncherPage() {
  const root = useRef<HTMLElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(0);
  const projects = useQuery({ queryKey: ['projects'], queryFn: api.projects });
  const projectList = projects.data ?? [];
  const current = projectList[selectedProject % Math.max(projectList.length, 1)];

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.fromTo(
        '.hero-art',
        { scale: 0.82, opacity: 0.45 },
        {
          scale: 1,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.hero-art',
            start: 'top 85%',
            end: 'bottom 20%',
            scrub: true,
          },
        },
      );
      gsap.from('.stack-card', {
        y: 110,
        opacity: 0.4,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '.bento-grid',
          start: 'top 78%',
          end: 'center 55%',
          scrub: 0.7,
        },
      });
    },
    { scope: root },
  );

  return (
    <main ref={root} className="w-full max-w-full overflow-x-hidden bg-paper text-ink">
      <AppNav />

      <section className="relative mx-auto min-h-[96vh] max-w-[96rem] px-6 pb-28 pt-40 md:px-10 md:pb-48">
        <div className="pointer-events-none absolute -left-40 top-10 size-[34rem] rounded-full bg-oxblood/8 blur-[110px]" />
        <div className="relative z-10 max-w-6xl">
          <p className="mb-8 max-w-md text-sm leading-6 text-ink/60">
            A private, local workspace for the manuscript and everything that makes its world
            coherent.
          </p>
          <h1 className="max-w-6xl text-[clamp(3.5rem,8vw,8.8rem)] font-semibold leading-[0.88] tracking-[-0.065em]">
            Keep the story{' '}
            <span
              className="mx-[0.08em] inline-block h-[0.52em] w-[1.35em] rounded-full bg-cover bg-center align-[0.04em]"
              style={{ backgroundImage: "url('/assets/launcher-inline.png')" }}
              aria-hidden="true"
            />{' '}
            connected.
          </h1>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              Create project
            </Button>
            <ImportProjectButton />
          </div>
        </div>
        <div className="hero-art relative z-0 ml-auto mt-16 w-[min(82vw,58rem)] overflow-hidden rounded-[3rem] border border-ink/10 bg-ink shadow-[0_35px_100px_rgba(38,32,26,.2)] md:-mt-28">
          <img
            src="/assets/launcher-hero.png"
            alt=""
            className="aspect-[16/10] w-full object-cover opacity-95 contrast-110 transition-transform duration-700 ease-out hover:scale-105"
          />
        </div>
      </section>

      <div className="marquee border-y border-ink/10 py-5 text-sm font-medium uppercase tracking-[0.22em] text-ink/45">
        <div className="marquee-track">
          {Array.from({ length: 4 }).map((_, index) => (
            <span
              key={index}
              className="flex shrink-0 items-center gap-10 pr-10"
              aria-hidden={index > 0}
            >
              <span>Human-authored</span>
              <span>Local by default</span>
              <span>Portable archives</span>
              <span>One source of truth</span>
            </span>
          ))}
        </div>
      </div>

      <section className="mx-auto max-w-[90rem] px-6 py-32 md:px-10 md:py-48">
        <div className="mb-14 flex max-w-4xl items-end justify-between gap-8">
          <h2 className="text-[clamp(2.6rem,6vw,6rem)] font-semibold leading-[0.95] tracking-[-0.055em]">
            Return without losing the thread.
          </h2>
          <p className="hidden max-w-xs text-sm leading-6 text-ink/55 md:block">
            Every acknowledged change belongs to a recoverable local project. Names may move;
            identity does not.
          </p>
        </div>

        <div className="bento-grid grid grid-flow-dense grid-cols-1 gap-0 overflow-hidden rounded-[2.5rem] border border-ink/10 md:grid-cols-12 md:grid-rows-2">
          <article className="stack-card group relative min-h-[34rem] overflow-hidden bg-ink p-8 text-paper md:col-span-7 md:row-span-2 md:p-12">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(130,52,46,.32),transparent_42%)]" />
            <div className="relative flex h-full flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-sm text-paper/55">Recent project</span>
                <div className="flex gap-2">
                  <button
                    className="grid size-10 place-items-center rounded-full border border-paper/20 transition hover:bg-paper hover:text-ink"
                    onClick={() =>
                      setSelectedProject((value) =>
                        projectList.length
                          ? (value - 1 + projectList.length) % projectList.length
                          : 0,
                      )
                    }
                    aria-label="Previous project"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <button
                    className="grid size-10 place-items-center rounded-full border border-paper/20 transition hover:bg-paper hover:text-ink"
                    onClick={() =>
                      setSelectedProject((value) =>
                        projectList.length ? (value + 1) % projectList.length : 0,
                      )
                    }
                    aria-label="Next project"
                  >
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </div>
              {projects.isLoading ? (
                <Skeleton className="h-44 bg-paper/10" />
              ) : current ? (
                <div>
                  <p className="mb-4 text-sm text-paper/50">
                    Last opened {new Date(current.lastOpenedAt).toLocaleDateString()}
                  </p>
                  <h3 className="max-w-2xl text-5xl font-semibold leading-none tracking-[-0.045em] md:text-7xl">
                    {current.name}
                  </h3>
                  <Button asChild className="mt-8 bg-paper text-ink hover:bg-paper/85">
                    <Link to={`/projects/${current.id}`}>
                      Open project <ArrowUpRight className="size-4" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <div>
                  <h3 className="text-5xl font-semibold tracking-[-0.045em]">A clean beginning.</h3>
                  <p className="mt-4 max-w-md text-paper/55">
                    Create the first project when you are ready. No template stands between you and
                    the work.
                  </p>
                </div>
              )}
            </div>
          </article>

          <article className="stack-card group min-h-[17rem] border-b border-ink/10 bg-bone p-8 md:col-span-5 md:row-span-1 md:border-l md:p-10">
            <ShieldCheck className="mb-12 size-6 text-oxblood transition-transform duration-700 group-hover:scale-110" />
            <h3 className="text-3xl font-semibold tracking-[-0.04em]">Private on this machine.</h3>
            <p className="mt-3 max-w-sm text-sm leading-6 text-ink/55">
              The browser talks only to the loopback Nest service. The backend owns every file
              operation.
            </p>
          </article>

          <article className="stack-card group min-h-[17rem] bg-oxblood p-8 text-paper md:col-span-5 md:row-span-1 md:border-l md:p-10">
            <div className="mb-10 h-px w-full origin-left bg-paper/25 transition-transform duration-700 group-hover:scale-x-75" />
            <h3 className="text-3xl font-semibold tracking-[-0.04em]">Leave with everything.</h3>
            <p className="mt-3 max-w-sm text-sm leading-6 text-paper/65">
              Checksummed archives preserve stable IDs, settings, documents, and ordinary assets.
            </p>
          </article>
        </div>
      </section>

      <section className="bg-ink px-6 py-32 text-paper md:py-48">
        <div className="mx-auto max-w-[88rem]">
          <h2 className="max-w-5xl text-[clamp(3rem,7vw,7rem)] font-semibold leading-[0.92] tracking-[-0.06em]">
            Start with prose. Add structure when it earns its place.
          </h2>
          <div className="mt-12 flex flex-wrap gap-3">
            <Button
              size="lg"
              className="bg-paper text-ink hover:bg-paper/85"
              onClick={() => setCreateOpen(true)}
            >
              Create project
            </Button>
            <ImportProjectButton variant="default" />
          </div>
          <footer className="mt-32 flex flex-col gap-4 border-t border-paper/15 pt-7 text-sm text-paper/45 md:flex-row md:items-center md:justify-between">
            <span>Storyworld Studio 0.1.0</span>
            <span>Local-first. Human-authored. Portable.</span>
          </footer>
        </div>
      </section>
      <CreateProjectDialog open={createOpen} onOpenChange={setCreateOpen} />
    </main>
  );
}
