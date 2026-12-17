# TASK

**Status:** Done — waiting for your review
**Goal:** Set up tests, formatting, and CI for the project.
**Branch:** `chore/test-and-ci-setup` (not `main`)

## Scope

Only setup and tooling. No app behavior changes. The 4 critical fixes come in a later task.

## Steps

### 1. Install dev tools
- [x] Added `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `msw`, `prettier`, `@vitest/coverage-v8`.

### 2. Configure tools
- [x] Kept ESLint (`eslint.config.mjs`). Added `coverage/**` to ignores.
- [x] Added Prettier config (`.prettierrc`) and `.prettierignore`.
- [x] Added `vitest.config.mts`: jsdom, setup file, `@/` alias, coverage thresholds (80/65/80/80).
- [x] Added `src/test/setup.ts` (jest-dom matchers).
- [x] All tests live in `tests/` at the project root. `src/` holds only app code. MSW server is `tests/mocks/server.ts`.

### 3. Add scripts in `package.json`
- [x] `typecheck`, `format`, `format:check`, `test`, `test:watch`, `test:coverage`.

### 4. Write tests
- [x] Unit: `money.ts`, `safe-next.ts`, `staff-capabilities.ts`, `enums.ts`.
- [x] Unit: Zod schemas and transformers (campaign, donation, project, user, impact-update).
- [x] API: `client.ts` and all modules in `src/lib/api/` with MSW.
- [x] Components: donate flow and donate-return status logic.
- [x] Auth context: profile load, 401 onboarding, sign out.
- [x] Coverage report. Result: 86.8% statements, 88.4% lines, 92.4% functions, 73.2% branches.
- [x] 153 tests pass, 6 `it.todo` tests mark known bugs (fixed in the critical task).

### 5. Add CI
- [x] Created `.github/workflows/ci.yml`.
- [x] Runs on push and on pull request to `main`.
- [x] Uses Node from `.nvmrc`, runs `npm ci`.
- [x] Runs: lint, format check, type-check, tests with coverage, build.

### 6. Branch protection (manual, in GitHub)
- [ ] Require pull requests to `main`.
- [ ] Require CI checks to pass.
- [ ] Block direct pushes.

## Notes
- Prettier reformatted existing source files once. Formatting only, no behavior change.
- New bug found while writing tests: the guest-details check in `donate-flow.tsx` compares the amount in ETB with the threshold in smallest units. It triggers at 500,000 ETB instead of 5,000 ETB. Marked with an `it.todo` test. Add it to the critical fixes.

## Done when
- All checks pass locally. (lint, format check, type-check, test, build: all pass)
- CI passes on a pull request. (not pushed yet)
- No app behavior changed.
