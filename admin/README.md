# Meta — admin

Internal moderation and operations console. A **third independent install**,
alongside `mobile/` and `server/`: its own `package.json`, its own
`node_modules`, no root workspace (see the note in `../CLAUDE.md` — hoisting
breaks Metro).

## Running it

```bash
npm install          # this folder, separately from mobile/ and server/
npm run dev          # http://localhost:5175, proxies /api to localhost:4010
```

The server must be up. Create an operator with:

```bash
cd ../server
npx tsx prisma/create-admin.ts you@example.com 'a good password' 'Your Name' ADMIN
```

Re-running it resets that admin's password, which is how a locked-out operator
recovers.

## Built

- Sign-in, moderation queue, report detail with claim + resolve, user search,
  user detail with suspend / unsuspend / ban / restore / force sign-out, and the
  counts dashboard.

## Not built

- Catalogue editing (`Prompt`, `Interest`, `AuditQuestion`) — see the warning
  below about scoring weights before starting it.
- Reading a reported conversation. The endpoint does not exist yet; see the rule
  in "What it must never do".
- TOTP. Sessions are 30 minutes with no refresh, which is the cheap half of it.

## The flow

### 1. Sign in

Admin auth is deliberately **not** the app's phone + OTP flow. An admin session
can read any user's reports and end their account, so it should not be
obtainable by whoever currently holds a phone number.

The shape, once the decision below is made:

```
POST /api/admin/auth/login   { email, password }  -> short-lived access + refresh
POST /api/admin/auth/refresh
POST /api/admin/auth/logout
```

Every `/api/admin/*` route sits behind a `requireAdmin` middleware, separate from
`requireAuth`. It must reject a normal user token outright rather than checking a
claim inside one — two token audiences, not one token with a role field, so a
stolen app token can never be replayed against the console.

### 2. Moderation queue — the reason this exists

The default screen. Reports oldest-first, filtered by status.

```
GET   /api/admin/reports?status=PENDING&cursor=
GET   /api/admin/reports/:id          full context: both profiles, the reported
                                      user's recent messages in shared matches,
                                      their photos, prior reports against them
POST  /api/admin/reports/:id/claim    PENDING -> REVIEWING, records the admin
POST  /api/admin/reports/:id/resolve  { outcome: ACTIONED | DISMISSED, action?, note }
```

Resolving is the only place that should ever award those two karma reasons, and
it must do the whole thing in **one transaction**: set `status` and `reviewedAt`,
apply the action, and write both karma rows. A half-applied moderation decision
is the worst possible state — a banned user whose reporter was never credited, or
a payout with no ban.

Actions available on `ACTIONED`:

| Action | Effect |
| --- | --- |
| `WARN` | Notification to the reported user, nothing else |
| `HIDE_PHOTO` | Removes the offending `Photo` row |
| `SUSPEND` | `Profile.isVisible = false`; existing matches keep working |
| `BAN` | `User.deletedAt` set; sessions revoked |

`SUSPEND` and `BAN` need a **reason string that is stored**, because the next
moderator to open that user needs to know why.

### 3. Users

Search by phone, email or display name. One user page showing profile, photos,
subscription, karma ledger, matches count, reports for and against, blocks.

Actions: suspend, unsuspend, ban, restore, force sign-out.

Read-only for everything else. The console should not be able to edit someone's
bio or swap their photos — that is impersonation, not moderation.

### 4. Catalogues

The only genuinely *editable* content, and the reason an admin beats a SQL
console: `Prompt`, `Interest`, `AuditQuestion` + `AuditOption`.

One caution, and it is not a small one: **audit options carry scoring weights**
(−2..2) and each question owns a `trait`. Those feed `traitAgreement()` in
`facets.ts`, so editing them silently changes every compatibility score in the
app. Any edit screen here needs to say that out loud, and changing a live
question's weights should probably create a new question rather than mutate the
old one.

### 5. Operations dashboard

Counts only, no personal data: signups per day, matches per day, messages per
day, reports open vs resolved, subscription mix, karma spent by kind.

## What it must never do

- **No message content outside a report.** Reading a conversation should require
  an open report that names one of its participants. `assertMember()` guards this
  for users; the console needs an equivalent, not an exemption.
- **No admin-initiated messages.** There is no "message as support" here. It
  would be indistinguishable from the other person's real messages.
- **Every mutation is attributed and logged.** An `AdminAction` audit row per
  write — who, what, which subject, when, why. Without it there is no way to
  answer "who banned this account".

## Decisions taken

1. **Separate `AdminUser` table**, not a role on `User` — app auth and console
   auth never share a code path.
2. **bcryptjs at cost 12**, not argon2. The README first said argon2; argon2 is a
   native module and the server already depends on bcryptjs, so adding a
   compiled dependency for one password field was not worth it. Cost 12 rather
   than the OTP's 10.
3. **Two token audiences, one secret.** An app token carries `type: 'access'` and
   an admin token `type: 'admin'`; each verifier rejects the other. Verified:
   an admin token returns 401 on `/api/profiles/me`.
4. **30-minute sessions, no refresh token.** Expiry means signing in again.
5. **Vite + React + TypeScript**, its own install. No root workspace — see
   `../CLAUDE.md`.
