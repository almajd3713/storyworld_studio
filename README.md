# Storyworld Studio

> Working title for a local-first web workspace for worldbuilding and long-form writing.
> Replace the name once the product identity is finalized.

Storyworld Studio is a human-authored creative workspace where writers can build fictional worlds, write stories inside them, and keep manuscripts, lore, chronology, characters, and canon connected.

The product is intentionally **non-generative**:

- No generated prose
- No generated lore
- No hidden model calls
- No training on user manuscripts
- No unsolicited rewriting
- No dependence on cloud-hosted AI services

The platform should still be structurally intelligent through deterministic features such as backlinks, full-text search, timeline arithmetic, relationship validation, configurable continuity rules, statistics, and consistency checks.

## Core product thesis

**The world is the database; the manuscript is one view into it.**

A character, place, event, fact, relationship, scene, and document should be represented once and surfaced through multiple connected views. Users should never maintain separate copies of the same information for a timeline, wiki page, character sheet, and manuscript outline.

## Primary audience

The first target audience is:

- Novelists
- Serial-fiction writers
- Authors managing complex worlds
- Writers working across multiple books in one continuity

Future expansion may support tabletop campaigns, comics, narrative games, screenwriting, and collaborative franchises, but those workflows must not distort the first product.

## Documentation map

Read these files in order:

1. [`docs/00-product-context.md`](docs/00-product-context.md)
2. [`docs/01-product-principles.md`](docs/01-product-principles.md)
3. [`docs/02-scope-and-requirements.md`](docs/02-scope-and-requirements.md)
4. [`docs/03-domain-model.md`](docs/03-domain-model.md)
5. [`docs/04-system-architecture.md`](docs/04-system-architecture.md)
6. [`docs/05-data-and-storage.md`](docs/05-data-and-storage.md)
7. [`docs/06-editor-and-workflows.md`](docs/06-editor-and-workflows.md)
8. [`docs/07-continuity-and-canon.md`](docs/07-continuity-and-canon.md)
9. [`docs/08-security-privacy-portability.md`](docs/08-security-privacy-portability.md)
10. [`docs/09-quality-strategy.md`](docs/09-quality-strategy.md)
11. [`docs/10-agent-delivery-protocol.md`](docs/10-agent-delivery-protocol.md)
12. [`docs/ROADMAP.md`](docs/ROADMAP.md)

Supporting references:

- [`AGENTS.md`](AGENTS.md)
- [`docs/DECISIONS.md`](docs/DECISIONS.md)
- [`docs/BACKLOG.md`](docs/BACKLOG.md)
- [`docs/GLOSSARY.md`](docs/GLOSSARY.md)

## Proposed baseline stack

This is a recommended starting point, not an irreversible commitment:

- Web frontend: React + TypeScript
- Backend: NestJS + TypeScript, organized as a modular monolith
- Client-server contract: versioned HTTP JSON API with shared schema definitions
- Editor: ProseMirror-based editor, such as Tiptap
- Initial database: SQLite, accessed only by the NestJS backend
- Full-text search: SQLite FTS behind backend query services
- Persisted remote state: TanStack Query
- Ephemeral interface state: a small local store such as Zustand
- Unit and integration tests: Vitest or the established NestJS test runner
- End-to-end tests: Playwright

The initial supported deployment runs the React application and NestJS backend on a user-controlled machine. It remains usable without internet access and requires no external account. The browser never accesses project databases or backend filesystem paths directly.

Do not pin versions in documentation. Implementation agents must select current stable versions, record them in the repository, and add an architecture decision when a material choice changes.

## Product promise

Anything the writer creates can be connected, visualized, queried, and reused, but nothing has to be formally structured before the writer is ready.

## Development

The implemented Stage 0 foundation is a pnpm TypeScript workspace:

```text
apps/web              React + Vite interface
apps/api              NestJS modular monolith and local file owner
packages/contracts    Nest-generated OpenAPI document and Orval client
```

Use the Node release selected by `.nvmrc`, then install and start both applications:

```bash
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5173` during development. A production build is served by NestJS from
`http://127.0.0.1:3333`:

```bash
pnpm build
pnpm start
```

The backend uses the operating system application-data location by default. Development and test
instances can use isolated roots without exposing arbitrary paths to the browser:

```bash
STORYWORLD_DATA_DIR=./.local/storyworld-data \
STORYWORLD_BACKUP_DIR=./.local/storyworld-backups \
pnpm dev
```

Before opening a pull request, run:

```bash
pnpm contracts:generate
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The generated contract under `packages/contracts` is committed. Do not edit its generated client
by hand.
