import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { useReport } from '@/features/safety/hooks';
import { sampled } from '@/theme/tokens';

/**
 * The five choices the design offers, mapped onto the `ReportReason` enum the
 * API accepts (`server/src/routes/safety.routes.ts`). "Inappropriate behavior"
 * is the design's wording for `INAPPROPRIATE_PHOTOS`; `UNDERAGE` has no row in
 * the design, so it is reachable only by describing it under "Other".
 */
const REASONS = [
  { value: 'FAKE_PROFILE', label: 'Fake profile' },
  { value: 'INAPPROPRIATE_PHOTOS', label: 'Inappropriate behavior' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'OTHER', label: 'Other' },
] as const;

type Reason = (typeof REASONS)[number]['value'];

export interface ReportSheetProps {
  visible: boolean;
  reportedUserId: string;
  onClose: () => void;
  /** Fired after the report is accepted, so the caller can confirm to the user. */
  onSubmitted: () => void;
}

export function ReportSheet({
  visible,
  reportedUserId,
  onClose,
  onSubmitted,
}: ReportSheetProps) {
  const report = useReport();
  const [reason, setReason] = useState<Reason>('FAKE_PROFILE');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);

  function close() {
    setError(null);
    onClose();
  }

  async function submit() {
    setError(null);
    try {
      await report.mutateAsync({
        reportedUserId,
        reason,
        // Only "Other" is meaningless without words, but a note is welcome on
        // any reason — send whatever was typed.
        details: details.trim() || undefined,
      });
      setDetails('');
      setReason('FAKE_PROFILE');
      onSubmitted();
    } catch {
      setError('Could not send that report. Please try again.');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={close}
        className="flex-1 justify-end bg-primary-900/40"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="rounded-t-[24px] bg-ink-50 px-5 pb-8 pt-5"
        >
          <View className="flex-row items-center justify-between">
            <Text className="font-body-semibold text-lg text-ink-900">Report Profile</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              hitSlop={8}
            >
              <X size={20} color={sampled.textPrimary} />
            </Pressable>
          </View>

          <Text className="mt-4 font-sans text-sm text-ink-500">What happened?</Text>

          <View className="mt-3">
            {REASONS.map((r) => {
              const selected = r.value === reason;
              return (
                <Pressable
                  key={r.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setReason(r.value)}
                  className="flex-row items-center gap-3 py-3 active:opacity-60"
                >
                  <View
                    className={`h-5 w-5 items-center justify-center rounded-full border ${
                      selected ? 'border-primary-600 bg-primary-600' : 'border-ink-300'
                    }`}
                  >
                    {selected ? <View className="h-1.5 w-1.5 rounded-full bg-ink-50" /> : null}
                  </View>
                  <Text className="font-sans text-sm text-ink-900">{r.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Add details (optional)"
            placeholderTextColor={sampled.textMuted}
            multiline
            maxLength={1000}
            className="mt-1 min-h-[72px] rounded-xl bg-ink-100 px-4 py-3 font-sans text-sm text-ink-900"
          />

          {error ? (
            <Text className="mt-3 font-sans text-xs" style={{ color: sampled.error }}>
              {error}
            </Text>
          ) : null}

          <Button
            title="Submit report"
            className="mt-5"
            loading={report.isPending}
            onPress={() => void submit()}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
