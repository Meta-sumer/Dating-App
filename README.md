# Meta

A dating app: Expo (React Native) client + Express/Prisma/Postgres API with realtime chat.

> **Name note:** "Meta" is a registered trademark of Meta Platforms. Fine as a local
> folder name; pick a different public name before shipping to the App Store or
> Play Store. Renaming means `mobile/app.json` (`name`, `slug`, `scheme`) and this file.

## Layout

```
meta/
├── mobile/     Expo SDK 57 app — expo-router, NativeWind, TanStack Query
└── server/     Express 5 + Prisma 7 + Postgres + Socket.IO
```

Two independent installs, deliberately not an npm workspace — hoisting is the most
common source of Metro "duplicate React" breakage, and the two halves deploy separately.

## Stack

| | |
|---|---|
| Mobile | Expo SDK 57, React Native 0.86, React 19.2, expo-router, NativeWind 4.2 (Tailwind 3.4), TanStack Query 5, axios, lucide-react-native |
| Server | Node 20+, Express 5, Prisma 7 (pg driver adapter), PostgreSQL 17, Socket.IO 4, zod 4, JWT, pino |

**Tailwind is pinned to 3.4.x on purpose.** NativeWind 4's peer range (`>3.3.0`)
accepts Tailwind 4, but NativeWind 4 does not support Tailwind 4's engine. Do not
run `npm i tailwindcss@latest` here — wait for NativeWind 5.

## Getting started

### 1. Database + API

```bash
cd server
cp .env.example .env          # secrets are pre-generated if you ran the setup once
docker compose up -d          # Postgres 17 on :5432
npm install
npm run prisma:generate
npm run prisma:migrate        # creates the first migration
npm run seed                  # interests, prompts, starter audit + 8 demo profiles
npm run dev                   # http://localhost:4000
```

Check it: `curl http://localhost:4000/api/health`

### 2. Mobile app

**Expo Go does not work with this project.** It crashes on launch with a SIGSEGV
inside Expo Go's own `libworklets.so` — reproduced with a *blank* Expo app that has
nothing but Reanimated, so it is not this codebase. Expo Go 57.0.2 (the current
release for SDK 57) ships a native worklets library that does not match the
`react-native-worklets` version SDK 57.0.9 installs, and the Play Store build is
older still and refuses the project outright.

Use a development build instead:

```bash
cd mobile
npm install
npx expo run:android      # builds, installs and launches; ~40s after the first build
```

The first build downloads the NDK and takes ~40 minutes. Subsequent builds are fast
because `android/gradle.properties` pins `reactNativeArchitectures=arm64-v8a` —
building all four ABIs quadruples the native compile for no benefit on a phone.
Drop that line for x86 emulators or a Play Store upload.

If Gradle fails with *"unable to find valid certification path"*, that is the JVM
not using the Windows certificate store while an antivirus does SSL inspection.
`gradle.properties` already sets `systemProp.javax.net.ssl.trustStoreType=WINDOWS-ROOT`
to fix it.

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` when the API is not on `:4000` — the
default derives `http://<metro-host>:4000/api` from the dev-server host.

To run without a USB cable, set the bundle host once in the app's dev menu
(shake → Settings → **Debug server host & port for device** → `<your-lan-ip>:8081`).
Expo's own reachability check still probes `localhost` and warns even when this
works, which is why that one warning is suppressed in `app/_layout.tsx`.

### 3. Logging in

`SMS_PROVIDER=console` (the default) means **no SMS gateway is needed**: the OTP is
printed in the server console *and* returned in the API response as `devCode`, which
the verify screen pre-fills. Set `SMS_PROVIDER=msg91` plus the `MSG91_*` vars for real SMS.

## API

All routes are under `/api`. Auth is `Authorization: Bearer <accessToken>`.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/health` | liveness + DB ping |
| `GET` | `/interests` | interest catalogue for onboarding |
| `POST` | `/auth/otp/request` | rate limited per phone number |
| `POST` | `/auth/otp/verify` | returns tokens + `needsOnboarding` |
| `POST` | `/auth/refresh` | rotating refresh tokens |
| `POST` | `/auth/logout` · `/auth/logout-all` | |
| `GET`/`PUT`/`PATCH` | `/profiles/me` | |
| `PUT` | `/profiles/me/location` · `/preferences` · `/interests` · `/visibility` | |
| `POST` | `/profiles/me/photos` · `/photos/upload` | JSON url, or multipart `file` |
| `PUT` | `/profiles/me/photos/order` | index 0 becomes the primary photo |
| `DELETE` | `/profiles/me/photos/:photoId` · `/profiles/me` | |
| `GET` | `/profiles/:userId` | only matches, or people who liked you |
| `GET` | `/discovery/deck` | filtered + scored; carries `matchScore` and `mode` |
| `POST` | `/discovery/swipe` | returns `{ matched, match? }` |
| `GET` | `/discovery/likes` | people who liked you, not yet swiped |
| `GET` | `/discovery/daily` | "Your Daily 10" — fixed for the day, locked slots carry no identity |
| `POST` | `/discovery/daily/:position/unlock` | spends Karma to reveal one slot; **by position, not user id** |
| `GET` | `/matches` | with last message + unread count |
| `GET`/`POST` | `/matches/:matchId/messages` | cursor paginated |
| `POST` | `/matches/:matchId/read` | |
| `DELETE` | `/matches/:matchId` | unmatch |
| `POST` | `/safety/block` · `/safety/report` | blocking also unmatches |
| `GET` | `/safety/blocks` | |
| `DELETE` | `/safety/block/:targetUserId` | |
| `GET` | `/prompts` | prompt catalogue |
| `PUT` | `/profiles/me/lifestyle` · `/birth` · `/intent` · `/prompts` | all partial |
| `GET`/`POST` | `/audit` | questions + answers; weights never sent |
| `GET` | `/karma` | balance + ledger + pack prices + unlock costs |
| `POST` | `/karma/unlock` · `/karma/packs` | spend, and credit a pack |
| `GET`/`POST`/`DELETE` | `/subscription` | entitlements; takes no payment |
| `GET`/`POST` | `/couple` · `/couple/invite` · `/couple/accept` | `DELETE` ends the link |
| `GET` | `/notifications` | + `POST /read`, `POST /:id/read` |
| `GET` | `/insights/:matchId` | plan-gated compatibility breakdown |

Errors are always `{ error: { code, message, details? } }`. `code` is stable and the
client switches on it — don't reword codes without updating `mobile/src/lib/api.ts`.

### Realtime (Socket.IO)

Connect with `auth: { token: accessToken }`, websocket transport only.

| Direction | Event | Payload |
|---|---|---|
| → server | `match:join` / `match:leave` | `matchId` (membership is verified server-side) |
| → server | `typing` | `{ matchId, isTyping }` |
| ← client | `message:new` · `message:read` · `typing` | |
| ← client | `match:new` · `match:updated` · `match:ended` · `like:received` | |

`message:new` is a room broadcast, so its `message` carries **no `isMine` flag** — the
sender's own other devices are in that room too, and no single value would be right for
every recipient. Derive it client-side (`message.senderId === myUserId`) and dedupe on
`message.id`, since the sender also gets the POST response for the same message. Only
the `POST /matches/:matchId/messages` reply, which has exactly one recipient, sets `isMine`.

## Design tokens

`mobile/src/theme/tokens.js` is the **single source of truth**, read by both
`tailwind.config.js` and the TypeScript app code. Values come from the **NÉHO UI UX
Design** Figma file (`VpxA0XvvVTVHOdwNCbAiKs`).

That file defines **no Figma variables** — `get_variable_defs` returns `{}` — so the
values were read off the fills and text styles of the frames themselves. The `sampled`
export at the top of `tokens.js` lists the raw hexes with the node id each came from;
everything else is either one of those or a ramp step between them. Check against that
list first when something looks off.

NÉHO is monochrome and editorial: off-white canvas, near-black actions, two greys.
There is no chromatic brand hue — `primary.600` is `#0F0F15`, not a colour.

| Token | Value | Figma node |
|---|---|---|
| `primary-600` | `#0F0F15` | 1052:3059 |
| `ink-50` | `#FDFDFD` | 1052:3029 |
| `ink-900` | `#111111` | 1052:3036 |
| `ink-500` | `#5D5D5D` | 1052:3037 |
| `ink-300` | `#C8C8C8` | 1052:3039 |
| `danger` | `#D14747` | 1052:3422 |

Still **placeholder**, and marked as such in the file: `accent.*`, `success`,
`warning`, `info`, `like`, `pass`, `superlike`. No frame read so far uses them.

Two type families, loaded in `app/_layout.tsx`: **Unbounded** for display/headings,
**Poppins** for everything else. Weight is carried by the font family, not a
`fontWeight` utility — React Native has no synthetic weights. The family keys are
`font-display`, `font-sans`, `font-body-medium`, `font-body-semibold`; they are
deliberately *not* named `medium`/`semibold`, which would collide with Tailwind's own
fontWeight utilities.

Import fonts from their **per-weight subpath** (`@expo-google-fonts/poppins/500Medium`).
Importing from the package root pulls in the index, which references every weight, and
Metro then bundles all 27 of them — about 6.7 MB of dead `.ttf`.

### Reconnecting Figma

```bash
claude mcp add --transport http --scope user figma https://mcp.figma.com/mcp
```

The remote server works on Figma's free plan. The *desktop* MCP server needs a paid
Dev/Full seat, so it isn't an option on a free account. A new MCP server is only picked
up when a **new session** starts, not on window reload — and authorising the same server
in VS Code does **not** authorise it for Claude Code; each keeps its own token store.

## Notable design decisions

- **Match rows store their pair sorted** (`userAId < userBId`) so `@@unique` catches
  duplicates no matter who swiped second, and simultaneous swipes can't double-match.
- **Refresh tokens rotate, and reuse revokes every session** — treated as theft. The
  mobile axios interceptor shares one in-flight refresh promise so parallel queries
  can't trigger a false positive.
- **Discovery uses a bounding box in SQL, then exact haversine in memory.** Good to
  a few thousand candidates; move to PostGIS + a GiST index when that stops holding.
- **Photo order is `position` with a `@@unique([profileId, position])`** rather than
  an `isPrimary` flag that can drift. Reordering parks rows on negative positions
  first to dodge mid-transaction collisions.
- **Soft deletes everywhere** (`deletedAt`, `unmatchedAt`) — abuse reports need history.
- **`GET /profiles/:userId` is gated** to matches and people who liked you, so the app
  can't be scraped profile-by-profile.

## Verified / not verified

Verified against a real Postgres 17 container:

- **Migration** — `prisma migrate dev` applied `20260730054812_init`; `prisma/migrations/`
  is no longer empty.
- **Seed** — 20 interests, 8 profiles, 16 photos, 8 preferences, 24 profile-interests.
- **REST, 49 checks** — OTP request/verify (including wrong code, non-E.164, replay),
  refresh rotation *and* reuse revocation, onboarding validation (under-18,
  `minAge > maxAge`), discovery deck with real haversine distances, swipe → reciprocal
  match, messaging, read receipts, and every `assertMember` path.
- **Realtime, 19 checks** — handshake rejects missing/invalid tokens; `match:join` is
  authorised server-side (an outsider is refused and receives no `message:new` or
  `typing`); `match:new`, `message:new`, `message:read`, `match:ended` all deliver.
- **Invariants** — every `Match` row satisfies `userAId < userBId`; photo reorder
  (reverse, rotate, partial-list rejection, delete) always lands on a clean `0..n-1`
  with nothing stranded on a negative position.
- **UI contract, 38 checks** — every field the rebuilt NÉHO screens read is asserted
  present and correctly typed against the live API: the onboarding writes, the deck
  fields behind `HeroCard`/`ProfileChips`/`PhotoMosaic`, the new-connections split in
  the chat list, and `readAt` flipping after `POST /read` (the double-tick).
- **NÉHO backend, 65 checks** — lifestyle/birth/prompt/intent writes and their
  validation, the audit (including cross-question option rejection and the fact weights
  never leave the server), karma idempotency and balance-equals-ledger, entitlements per
  tier, COSMIC silently downgrading to TERRA for an unentitled user, insight facet
  weights summing to 1, insight paywalled for FREE and refused for outsiders,
  notification ownership, couple invite/accept/reuse/self-invite, advanced filters, and
  the free daily like cap.
- **Karma as currency, 23 checks** — costs, packs, and that a spend and the thing it
  bought are one transaction: a parallel double-unlock charges once.
- **Facets, 20 checks** — the four facets and their sub-facets, the resilience map, and
  that a dimension nobody answered is absent rather than zero.
- **Filters, 19 checks** — diet and relationship intentions round-trip, actually cut the
  deck on Beyond, are ignored on the free plan, and an empty array means "no filter"
  rather than "match nobody".
- **Your Daily 10, 40 checks** — the batch is identical on a second read and survives a
  swipe; exactly three slots are free; a locked slot carries no card, no name and no
  photos; unlocking by position charges once and is free the second time; a position
  outside the batch is a 404; Beyond reveals all ten and spends nothing.
- **Cosmic charts, 22 checks** — sun/moon/rising/nakshatra are real values, the moon sign
  agrees with the nakshatra once the ayanamsa is added back, `rising` is null exactly when
  there is no birth time, and six birth times across a day give four or more different
  rising signs (a constant would mean the ascendant was fake). The underlying maths is
  separately checked against Meeus examples 12.a, 25.b and 47.a.
- **Typecheck** — `server`: `tsc --noEmit` ✔ (exit 0).
- `mobile`: `tsc --noEmit` ✔ (exit 0), `expo export --platform android` ✔
  (confirms NativeWind + Tailwind 3 + React Compiler on RN 0.86)
- **Tailwind utilities** — the new token classes were generated and inspected, not
  assumed: NativeWind silently drops unknown classes, so `font-body-medium`
  (→ `Poppins_500Medium`), `text-2xs` (→ 10px/14px) and `bg-primary-600`
  (→ `rgb(15 15 21)`) were each confirmed in compiled CSS.

Still not verified:

- No automated test suite — the above (312 checks across ten scripts) was driven by
  throwaway scripts, not committed tests. Everything is a manual re-run today.
- Nothing has run against the app UI end-to-end; the mobile client was only bundled,
  not driven against this API.
- `STORAGE_DRIVER=s3` and `SMS_PROVIDER=msg91` are still untested (both 501/unwired).

Start Docker Desktop, then `cd server && docker compose up -d && npm run prisma:migrate && npm run seed && npm run dev`.

## NÉHO features

The Figma file is for **NÉHO** — 49 top-level sections. The data model was extended to
back them, so the screens render real data rather than mocks.

### Compatibility ("72% Match")

`services/compatibility.service.ts` produces a deterministic 0–100 score from four or
five facets — shared interests, audit traits, lifestyle, proximity, and (in COSMIC mode)
sun-sign affinity. Facets that cannot be computed because one side has not answered are
**dropped and the remaining weights renormalised**, so a sparse profile scores on what it
has instead of being pushed to the floor. Results are cached per `(viewer, target, mode)`
and invalidated by an `inputsHash` covering both profiles' `updatedAt`, traits and
interests.

`GET /insights/:matchId` returns the same score broken into facets — the Match Insight
screen — and is gated on the plan.

### Terra vs Cosmic

Two discovery lenses. TERRA ranks on stated preferences and shared interests; COSMIC adds
birth-chart affinity and carries the largest single weight, so switching lens visibly
moves the number.

`lib/zodiac.ts` stays sun-sign only, because that is all a date can honestly give you.
`lib/chart.ts` does the rest: a truncated Meeus lunar series for the Moon (checked against
Meeus example 47.a to 0.015°), the standard ascendant formula from local sidereal time, and
the Lahiri ayanamsa for the Vedic nakshatra and its pada. No ephemeris dependency, and
nothing is invented — `rising` is **null** without a birth time, `precision` says
`approximate` when the Moon had to be placed at local noon, and the chips simply do not
render a placement that could not be computed.

The ascendant moves a whole sign every two hours, so the birth place's UTC offset genuinely
matters: `Profile.birthTzOffsetMinutes` stores it (the onboarding step sends the device's
offset), and without one the chart falls back to mean solar time from the longitude.

Cosmic mode also inverts the canvas. `colors.cosmic` in `theme/tokens.js` is the dark
palette; it is flagged in the file as read off screenshots rather than sampled from Figma
nodes like everything else. `Screen`, `ModeToggle`, `ProfileChips`, `ZodiacChips` and
`Wordmark` all take a `tone` prop rather than the app switching to a global dark scheme —
only the cosmic surfaces go dark.

### Your Daily 10

`GET /discovery/daily` returns a batch that is **chosen once and then held still**: it is
persisted (`DailyPick`) rather than recomputed, so unlocking slot 7 and reopening the app
finds the same person there. The day turns over at midnight IST, not UTC — a UTC boundary
would refresh at 5:30 in the morning for the launch market.

Free accounts see the first three; the rest arrive locked. A locked slot carries **no name
and no photos** — the server withholds them rather than sending them for the client to
blur, which would only hide them from the user and not from the network. For the same
reason the unlock endpoint takes a *position*, not a user id: `GET /profiles/:userId` lets
you read anyone currently in your deck, so handing the client an id would be the whole
profile for free. The reveal costs one `PROFILE_REVEAL` unlock, which is the same record
the rest of the app uses — paying here reveals them everywhere. NÉHO Beyond reveals all
ten and spends nothing.

### Karma

An append-only ledger (`KarmaEvent`). The balance is `SUM(delta)`, never a stored counter,
so the number and the history screen cannot drift apart. One-time awards carry an
`idempotencyKey` — completing your profile pays once even though completeness is
recomputed on every write.

### Subscription

Entitlements, **not payments**. `POST /subscription` records a tier so the paywalled
surfaces gate for real; nothing charges anyone and `externalRef` is where a store receipt
will go. An expired row degrades to FREE *on read*, so no scheduled job is needed.

| | FREE | PLUS | PREMIUM |
|---|---|---|---|
| Daily likes | 20 | 100 | unlimited |
| See who liked you | — | ✓ | ✓ |
| Match Insight | — | ✓ | ✓ |
| Cosmic lens | — | ✓ | ✓ |
| Advanced filters | — | — | ✓ |

Entitlements are re-checked **server-side on every deck build**, so a stale `mode: COSMIC`
preference left over from an expired plan is silently served as TERRA rather than
continuing to grant a paid lens.

### Starter audit

Six questions, each owning a `trait`; option weights run −2..2 and the per-trait mean is
what compatibility compares. Option weights are **never sent to the client** — showing
which answer scores higher would turn the audit into a test to game. An option submitted
against a question it does not belong to is rejected, so a client cannot skew a trait.

### Couple mode

`CoupleLink` with a short, hand-typeable invite code (no 0/O/1/I). At most one live link
per user — enforced in the service, because "at most one row in either of two states" is
not expressible as a unique constraint.

## Where the design and the API disagreed

Resolved in favour of the API, and commented at the point of departure:

- Onboarding is **eight** numbered steps (name, gender, preference, birth, location,
  photos, lifestyle, prompts) plus intent before them and the starter audit after.
  The location step is not in the design at all, but without coordinates the deck
  cannot filter by distance and compatibility silently drops its proximity facet.
- A pair with nothing comparable scores **null**, not 0. "0% Match" reads as "you are
  incompatible" when the truth is "we do not know yet"; the card falls back to distance.
- The OTP screen draws **four** boxes; the server issues **six**-digit codes
  (`randomOtp()`, `^\d{6}$`). `OtpInput` takes a `length` and is called with 6.
- Discovery is a **vertical-scroll profile**, not a swipeable card deck. The head of the
  deck renders as a full page. The design has no superlike control, so `SUPERLIKE` is
  unreachable from that screen.
- The design spreads lifestyle across **eleven** frames. They are one screen here: eleven
  consecutive screens of optional questions is a drop-off funnel, not a flow.
- `Frequency` deliberately has no `SOCIALLY` member — it backs drinking, smoking *and*
  working out, and "socially" is nonsense for a gym session. The enum stays neutral and
  each field supplies its own labels (`features/profile/labels.ts`).
- Selected states for onboarding option rows are **inferred**: the design only draws the
  unselected state, so they reuse the one active treatment the system defines — the Terra
  pill (`#0F0F15` fill, `#FDFDFD` label).
- "Replies fast" has no backing signal; that slot shows "Liked you", which is real.
  "Strong match • Online" becomes the real `lastActiveAt`.

## Realtime in the app

The app holds one Socket.IO connection (`lib/socket.ts`, mounted by `features/realtime/`).
Server pushes become React Query cache updates, so screens stay live without polling:
new messages append to the open thread, matches and likes invalidate, notifications
prepend to the feed, and the chat screen joins the match room for typing.

It is deliberately **additive**. Every screen still has its query and still works if the
socket never connects — the socket makes them live, it is not a dependency. Incoming
messages dedupe on `message.id` because the sender already appended the POST response,
and the typing indicator self-clears on a timer since a "stopped typing" event can be
lost to a dropped connection.

The handshake carries the access token and is verified once on connect, so an expired
token cannot be refreshed in place — a rejected handshake tears the socket down and
rebuilds it with whatever axios has since refreshed.

## Still not built

Everything below is genuinely absent, not stubbed:

- **Email / Google / Apple sign-in** — the auth screen offers them; only phone OTP works.
- **Video, voice notes, attachments, calls** — there is no media model beyond `Photo`, so
  the design's video tile and voice-note bubble are not rendered.
- **Push notifications** — the in-app feed and socket push are wired; there is no
  APNs/FCM delivery, so a backgrounded app sees nothing until it reopens.
- **Payments** — see the Subscription section. Tiers grant instantly and charge nothing.
- **The standalone Top profiles paywall screen** — the facet data exists
  (`GET /insights/:matchId`); that presentation does not.
- **Swipe gestures** — the deck is buttons. Note the design is a vertical-scroll
  profile, not a swipeable card stack, so this may no longer be wanted at all.
- **A true drag gesture for photos.** Reordering works (tap one photo, then another,
  to swap — any order is reachable and it calls the same endpoint drag would), but the
  design's drag-and-drop is not implemented.

#   D a t i n g - A p p  
 