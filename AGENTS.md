# Leftovers: agent guide

Read `docs/v1-spec.md` first. It is the contract for stack, design tokens, data model, domain functions, routes and story ownership. If your change must break it, edit the spec in the same pull request and say so at the top.

This is an Expo SDK 58 app (expo-router, React 19, TypeScript strict) backed by Supabase.

## Run it

Node is managed by nvm and is not on the default PATH in agent shells. Start every command with:

```bash
export PATH=$HOME/.nvm/versions/node/v24.13.1/bin:$PATH
```

Then:

```bash
npm install
npm run db:start              # npx supabase start (Docker must be running)
npx supabase status -o env    # copy API_URL and ANON_KEY into .env (see .env.example)
npm run db:reset              # re-apply migrations and seed
npm run web                   # dev server; open http://localhost:8081
npm run lint && npm run typecheck && npm test
npm run db:types              # regenerate src/data/database.types.ts after a migration
```

- Local Supabase runs on the 553xx ports (API 55321, DB 55322). Email confirmation is off locally, so sign-up signs you straight in.
- `.env` holds `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. It is git-ignored. Never commit keys or secrets; the repo is public.
- No iOS simulators on this machine. Verify in the web build only.

## Browser checks: headless only

Never open a visible browser window and never use a browser extension. Export and load headlessly:

```bash
npx expo export --platform web    # writes dist/ (a single-page app; serve with an index.html fallback)
```

Then load `dist/` with headless Chrome (for example a CDP script or `--headless=new --screenshot`). Check light and dark mode at phone width (390 x 844).

## Path ownership

After L0, each story touches only the paths it owns (table in the spec). Shared code is `src/domain/`, `src/data/`, `src/components/ui/`, `src/constants/theme.ts` and `supabase/migrations/`. A change there is called out at the top of the pull request. Prefer building feature components in `src/features/<story>/` over changing a shared primitive.

## Conventions

- Routes live in `src/app/` and stay thin: they compose components from `src/features/<feature>/`. Non-route code never goes in `src/app/` (every file there becomes a route, tests included).
- Styling: `StyleSheet` or inline style objects built from `useTheme()` (`src/hooks/use-theme.tsx`). No colour literals outside `src/constants/theme.ts`. No NativeWind. Spacing scale 4, 8, 12, 16, 24, 32; radius 4; hairlines, no shadows.
- Urgency is always a word plus a colour: `urgencyLabel()` with `UrgencyBadge` or `MenuRow`'s `urgencyWord`.
- UI primitives come from `@/components/ui`: `Screen`, `ScreenTitle`, `SectionLabel`, `MenuRow`, `Button`, `TextField`, `Select`, `Chip`, `UrgencyBadge`, `EmptyState`, `ErrorState`, `Loading`, `AppText`.
- Server state: the React Query hooks in `@/data`. Do not call `supabase` directly from screens; add a hook in `src/data/` (shared path, call it out). Mutations invalidate by key prefix (`queryKeys`).
- Domain logic: pure functions in `@/domain`, `today` always passed in (never `new Date()` inside). Unit tests with no mocks.
- Screens get `today` from `useToday()` (`src/hooks/use-today.ts`), which follows the calendar day and the app returning to the foreground. Do not hold `new Date()` in state or a memo.
- Typed quantities go through `parseQuantityText()` in `@/domain` (or the feature wrappers built on it), so "1,5" and "1,000" mean the same thing everywhere.
- Forms: react-hook-form with zod (`src/features/auth/AuthForm.tsx` is the pattern). Every input has a label; touch targets are at least 44pt.
- Every screen has empty, loading and error states and at least one render test.

## Tests

- `npm test` runs jest-expo once (CI-safe). Test files are `*.test.ts(x)`; put screen tests under `src/features/<feature>/__tests__/` or `src/test/`, never in `src/app/`.
- Render components with `renderWithProviders` from `@/test/render` (theme, QueryClient, mock auth, safe area). Pass `scheme: 'dark'` to test dark mode and `auth: {...}` to fake a session.
- For screens that use data hooks, mock `@/data` hooks in the test (`jest.mock('@/data', ...)`) or seed the returned `queryClient` with `setQueryData`.
- Route-level tests use `renderRouter` from `expo-router/testing-library`; see `src/test/routes.test.tsx`.

## Expo has changed: do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native API, read the installed package's types in `node_modules`, or fetch the versioned docs at `https://docs.expo.dev/versions/v58.0.0/` (index with LLM corrections: https://docs.expo.dev/llms.txt).

- Use `npx expo install <package>` for anything Expo-versioned; it resolves SDK-compatible versions.
- `npx expo-doctor` diagnoses dependency and config issues.
- `ios/` and `android/` are generated (Continuous Native Generation). Never create or edit them; configure native behaviour in `app.json` and config plugins.
- Adding a library with native code needs a development build (`eas build --profile development`), not Expo Go.
- Builds and TestFlight go through EAS: `npx eas-cli@latest <command>`.
