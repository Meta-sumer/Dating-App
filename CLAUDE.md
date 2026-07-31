# Meta — working notes

Read `README.md` first for setup and the API surface. This file is the stuff that is
easy to get wrong.

## Two installs, not a workspace

`mobile/` and `server/` each have their own `package.json` and `node_modules`. Run
`npm install` inside whichever one you are working on. Do **not** add a root
`package.json` with workspaces — hoisting breaks Metro.

## Mobile

- Expo SDK 57 / RN 0.86 / React 19.2. Check the versioned docs at
  <https://docs.expo.dev/versions/v57.0.0/> — the APIs move between SDKs.
- Routes live in `src/app` (expo-router, file-based). `src/app/index.tsx` is the auth
  gate; every cold start redirects from there.
- **Tailwind must stay on 3.4.x.** NativeWind 4's peer range accepts Tailwind 4 but
  NativeWind 4 does not support it. `npm i tailwindcss@latest` will silently break styling.
- `src/theme/tokens.js` is plain CommonJS on purpose: `tailwind.config.js` and the TS
  app code both read it. Types live in `tokens.d.ts` next to it.
- Design token values are placeholders pending Figma. Replace values, keep key names.
- Verify changes with `npx tsc --noEmit` **and** `npx expo export --platform android`.
  Typecheck alone will not catch a broken Metro/babel/NativeWind config.

## Server

- Prisma 7, which changed things: no `url` in `schema.prisma` (it lives in
  `prisma.config.ts`), the generator is `prisma-client` with a required `output`, and
  `PrismaClient` needs the `@prisma/adapter-pg` driver adapter. Generated client is at
  `src/generated/prisma` and is gitignored — run `npm run prisma:generate` after cloning.
- TypeScript 6 deprecated `moduleResolution: node10` and `baseUrl`; the tsconfig uses
  `"module": "node18"` and relative imports only. Don't add path aliases here.
- Express 5 forwards async handler rejections to the error middleware automatically —
  no `asyncHandler` wrapper needed.
- Every client-visible failure goes through `ApiError` with a stable `code`. The mobile
  app switches on those codes; changing one is a breaking API change.
- `requireAuth` populates `req.userId`; handlers read it via `currentUserId(req)`.

## Invariants worth not breaking

- A `Match` always stores `userAId < userBId`. Use `orderPair()` from
  `services/swipe.service.ts` anywhere you touch match rows.
- `Photo.position` is unique per profile and position 0 is the primary photo. Any
  reorder must park rows on negative positions first, inside one transaction.
- Refresh-token reuse revokes **all** of a user's sessions. If you add a second place
  that refreshes, share the in-flight promise like `mobile/src/lib/api.ts` does.
- `assertMember()` in `services/match.service.ts` is the only thing standing between a
  user and someone else's conversation. Every message/unmatch path must call it,
  including the Socket.IO `match:join` handler.
