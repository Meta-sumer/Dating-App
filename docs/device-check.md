# Device verification checklist

Everything below is written, typechecked and bundles, but **has never run on real
hardware**. The emulator will not stay alive on the current dev machine, so this
is the outstanding gap — not a list of known bugs, a list of unknowns.

Work top to bottom: each section depends on the ones above it.

## 0. Build

Expo Go is no longer enough. Calling and push both need native code Expo Go does
not ship, so this needs a development build on a physical phone.

```bash
cd mobile
npx expo run:android          # USB-connected phone, or:
eas build --profile development --platform android
```

The `development` profile in `eas.json` already sets `developmentClient: true`,
and `app.json` carries the EAS `projectId` that push tokens are issued against.

In Expo Go the app still runs — calls report unavailable and push registration
returns null. That is the designed fallback, not a failure.

## 1. Things that never needed a device but were never seen

- [ ] Photos load on the deck, match tiles and chat headers
- [ ] Location capture on onboarding completes (it has a 15s timeout and a
      last-known-position fallback; confirm neither path hangs)
- [ ] Cosmic mode inverts only the cosmic surfaces, and no text goes invisible
- [ ] Filters apply and the deck reflects them

## 2. Media

- [ ] Chat photo send and receive
- [ ] Chat voice note: record, send, play back, duration is right
- [ ] Profile **video** upload from the picker, thumbnail generated
- [ ] Video tile shows the still with a play badge; tapping plays; nothing
      autoplays
- [ ] Position 0 stays a photo — try to reorder a video to the front, and to
      delete the only photo. Both must be refused.

## 3. Verification

- [ ] Settings → Photo verification opens the **front** camera
- [ ] Submitting moves the row to "Under review"
- [ ] Approving in the admin console puts a tick on the profile
- [ ] Rejecting drops the selfie from storage

## 4. Presence

Needs two devices, or one device and one browser session.

- [ ] Green dot appears in the chat list when the other person opens the app
- [ ] Chat header reads "Online", and falls back to last-seen on background
- [ ] Dot does **not** flicker off when the same user has two sessions and one
      closes (this is the refcounting; it is unit-tested but not device-tested)

## 5. Push

Server needs `PUSH_PROVIDER=expo`.

- [ ] Permission prompt appears on first sign-in
- [ ] New message while the app is **backgrounded** produces a notification
- [ ] Tapping it opens that conversation
- [ ] Sign out, sign in as someone else on the same handset — the first account
      must stop receiving notifications (the token moves; verified server-side,
      unverified on device)

## 6. Calling

Server needs `CALL_PROVIDER=livekit` plus `LIVEKIT_URL`, `LIVEKIT_API_KEY`,
`LIVEKIT_API_SECRET`. Two devices required.

- [ ] Voice call connects, both sides hear each other
- [ ] Video call connects, **both sides see a picture** and the self-view
      appears (this is the newest code and the least proven)
- [ ] Incoming call rings *and* vibrates
- [ ] Decline, cancel-while-ringing, and let-it-ring-out each produce the right
      row in the chat timeline ("Call declined" / "Missed" / "No answer")
- [ ] Mute and camera toggles affect what the other side actually receives
- [ ] Call reaches a phone with the app closed (this needs §5 working)

## Known-unbuilt, so do not raise these as bugs

- Payments: `POST /subscription` grants BEYOND without taking money
- S3: uploads are local disk only
- Mail: `MAIL_PROVIDER=smtp` throws
- Ringtone is a synthesised placeholder (`scripts/make-ringtone.mjs`)
