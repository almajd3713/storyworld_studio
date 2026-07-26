# AGENTS.md

## Product

Storyworld Studio is a **local-first, non-generative web workspace** for long-form writing and structured worldbuilding. A React frontend communicates with a NestJS backend running on infrastructure controlled by the user. Manuscripts, entities, events, relationships, facts, and continuities are shared domain objects shown through multiple connected views.

Writers must be able to start with prose, add structure gradually, work without internet access when using the local deployment, and retain ownership of portable project exports. The writing experience takes priority over dashboards and mandatory forms.

## Non-negotiable constraints

- Never generate prose or lore, call hidden models, or send project content externally by default.
- Core editing, search, backup, and export work through the local web deployment without internet access, an external account, or a subscription.
- Each domain object has one source of truth; timelines, graphs, matrices, and backlinks are derived views.
- Persisted changes must be transactional or recoverable.
- Schema changes use immutable migrations and protect existing projects.
- Stable IDs—not names, paths, or positions—identify objects.
- Continuity checks are deterministic warnings and never alter prose or canon automatically.

## Architecture guardrails

- React components do not access SQL, backend files, or storage adapters directly.
- Domain rules must not exist only in UI validation.
- NestJS controllers expose narrow, validated operations and never arbitrary filesystem access.
- Editor content is structured and versioned; scene metadata is stored separately.
- The NestJS backend is the only persistence authority; SQLite is the initial database. Preserve unknown imported data where practical.

## Working mode

- Start from the task, nearby code, and relevant tests. Read the current stage document when it affects scope. Load other documentation only to resolve a real uncertainty.
- Follow existing patterns and implement the smallest coherent change. Do not add deferred features, speculative abstractions, or unrelated refactors.
- Do not create task briefs, checklists, plans, status reports, or decision records unless requested or genuinely needed for a cross-cutting/risky change.
- Verification is proportional to risk: run the narrowest useful checks. Migration, recovery, security, and data-integrity tests are required only when those areas are affected.
- Update documentation only when behavior, data format, architecture, or a durable project rule changes.
- Prefer a simple reversible choice when minor details are unspecified. Ask only when guessing could cause data loss, privacy exposure, incompatible storage, or major rework.

A task is complete when the requested behavior works, relevant checks pass, and no affected data-safety or architectural invariant is broken. Keep the final report brief: what changed, verification performed, and any material limitation.
