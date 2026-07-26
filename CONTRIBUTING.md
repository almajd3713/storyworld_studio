# Contributing

Storyworld Studio protects long-lived creative work. Keep changes narrow, preserve stable IDs, and
never introduce a network dependency or content-generating behavior into core workflows.

## Local workflow

1. Use the runtime selected by `.nvmrc` and the package manager declared in `package.json`.
2. Run `pnpm install`.
3. Run `pnpm dev` for the React and NestJS development processes.
4. Add the narrowest useful test for changed behavior.
5. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build`.

When API DTOs or routes change, run `pnpm contracts:generate` and commit both the OpenAPI document
and generated client.

## Data-safety rules

- React components never access SQLite or project files.
- Migrations are immutable once released.
- Existing project databases are backed up before a pending migration.
- Archive imports are staged and validated before materialization.
- Logs and errors must not include manuscripts, lore, request bodies, SQL, or local filesystem
  details.
- Tests that touch storage use isolated temporary data and backup roots.

See `AGENTS.md` and the documentation map in `README.md` for the durable product and architecture
rules.
