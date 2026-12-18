import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { Copy, Plus, Share2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Share, Text, TextInput, View } from 'react-native';

import { BirthFields } from '@/components/onboarding/birth-fields';
import { OnboardingStep } from '@/components/onboarding/step';
import { Button } from '@/components/ui/button';
import { Txt } from '@/components/ui/text';
import { useCoupleInvite, useCoupleLink, useSetPartnerDetails } from '@/features/engagement/hooks';
import { toIso, toMinutes } from '@/features/onboarding/birth-input';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/**
 * The link an invited partner opens.
 *
 * Built from the invite code the server issues rather than a fixed URL: the code
 * is what `POST /couple/accept` actually validates, so a link without it would
 * be decorative. There is no associated-domain set up yet, so this opens the web
 * page rather than deep-linking into the app.
 */
function inviteUrl(code: string): string {
  return `https://nehoapp.com/invite-partner?code=${encodeURIComponent(code)}`;
}

/**
 * Couple onboarding, step 3: your partner's details — or an invite so they fill
 * them in themselves.
 *
 * Typed details are stored on the couple link, not as a user, and are only read
 * while the partner has no account of their own.
 */
export default function CouplePartnerScreen() {
  const router = useRouter();
  const { data: link } = useCoupleLink();
  const invite = useCoupleInvite();
  const savePartner = useSetPartnerDetails();

  const [name, setName] = useState('');
  const [dateDigits, setDateDigits] = useState('');
  const [timeDigits, setTimeDigits] = useState('');
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [place, setPlace] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();

  const iso = toIso(dateDigits);
  const code = link?.inviteCode ?? null;

  async function onOpenInvite() {
    setError(undefined);
    try {
      // The link may not exist yet — the invite creates it and its code.
      if (!code) await invite.mutateAsync();
      setSheetOpen(true);
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  async function onContinue() {
    setError(undefined);
    if (!iso) {
      setError("Please enter your partner's date of birth.");
      return;
    }

    try {
      await savePartner.mutateAsync({
        partnerName: name.trim() || null,
        partnerDateOfBirth: iso,
        partnerBirthTimeMinutes: timeUnknown ? null : toMinutes(timeDigits),
        partnerBirthPlace: place.trim() || null,
      });
      router.replace('/couple');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <>
      <OnboardingStep
        step={3}
        totalSteps={3}
        title="Your partner's details"
        subtitle="Add their details to see your compatibility"
        ctaLabel="View compatibility"
        canContinue={dateDigits.length === 8}
        loading={savePartner.isPending}
        error={error}
        onContinue={() => void onContinue()}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => void onOpenInvite()}
          className="flex-row items-center justify-center gap-2 pb-5"
        >
          <Plus size={16} color={sampled.textPrimary} />
          <Text className="font-body-medium text-sm text-ink-900 underline">
            Invite your partner instead
          </Text>
        </Pressable>

        <View className="w-full gap-3">
          <View className="w-full flex-row items-center rounded-md border border-ink-300 px-4 py-3.5">
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name (optional)"
              placeholderTextColor={sampled.textMuted}
              maxLength={50}
              autoCapitalize="words"
              className="flex-1 font-sans text-sm text-ink-900"
            />
          </View>

          <BirthFields
            dateDigits={dateDigits}
            onDateChange={setDateDigits}
            timeDigits={timeDigits}
            onTimeChange={setTimeDigits}
            timeUnknown={timeUnknown}
            onTimeUnknownChange={setTimeUnknown}
            place={place}
            onPlaceChange={setPlace}
          />
        </View>
      </OnboardingStep>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          onPress={() => setSheetOpen(false)}
          className="flex-1 justify-end bg-primary-900/40"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="gap-4 rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
          >
            <View className="flex-row items-center justify-between">
              <Text className="font-body-semibold text-lg text-ink-900">Invite your partner</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setSheetOpen(false)}
                hitSlop={8}
              >
                <X size={20} color={sampled.textPrimary} />
              </Pressable>
            </View>

            <View className="flex-row items-center gap-2 rounded-full bg-ink-100 py-2 pl-4 pr-2">
              <Text className="flex-1 font-sans text-xs text-ink-500" numberOfLines={1}>
                {code ? inviteUrl(code) : 'Creating your link…'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy invite link"
                disabled={!code}
                onPress={async () => {
                  if (!code) return;
                  await Clipboard.setStringAsync(inviteUrl(code));
                  setCopied(true);
                }}
                className="h-9 w-9 items-center justify-center rounded-full bg-primary-600"
              >
                <Copy size={15} color={sampled.canvas} />
              </Pressable>
            </View>

            {copied ? <Txt variant="caption">Link copied.</Txt> : null}

            {/* One system share sheet rather than per-app buttons: the design
                draws WhatsApp, Instagram, X and the rest, but hard-coding those
                means a row of icons that silently fail wherever an app is not
                installed. The OS already knows what is installed. */}
            <Button
              title="Share link"
              onPress={() => {
                if (!code) return;
                void Share.share({ message: inviteUrl(code) });
              }}
            />

            <Txt variant="caption" className="text-center">
              They can also enter the code {code ?? '…'} in the app.
            </Txt>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
