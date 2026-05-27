# Review cockpit

Reviewer-first SaaS prototype for GitHub pull requests. The app uses Next.js App Router, shadcn/ui, Tailwind, Ory OIDC for product auth, GitHub OAuth for repository access, `@pierre/diffs` for readable diffs, `@pierre/trees` for the codebase tree, and `react-force-graph-3d` for touched-file/dependency graphs.

## Run locally

Create `.env.local` from `.env.example`, then fill the providers you want to test:

```env
AUTH_SECRET=...
ORY_CLIENT_ID=...
ORY_CLIENT_SECRET=...
ORY_ISSUER=https://...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_COOKIE_SECRET=...
```

Ory redirect URI:

```text
http://localhost:3000/api/auth/callback/ory
```

GitHub OAuth callback:

```text
http://localhost:3000/api/github/oauth/callback
```

Start the app:

```bash
npm run dev
```

## Checks

```bash
npm run test
npm run lint
npm run build
```

Without provider env vars, the cockpit stays usable in demo mode so the diff, tree, graph, i18n, and draft workflow can be inspected immediately.

## Frontend Architecture

The front is organized by feature:

```text
src/components/ui        # shadcn primitives only
src/features/reviews     # review inbox, recap, focused review workspace
src/features/reviews/data
src/features/reviews/components
src/lib                  # shared server/client helpers
```

Keep product-specific UI inside `src/features/<feature>`. Promote code to `src/components/ui` only when it becomes a reusable design-system primitive.
