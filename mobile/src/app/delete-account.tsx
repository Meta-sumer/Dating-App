import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { useAuth } from '@/features/auth/auth-context';
import { useDeleteAccount } from '@/features/profile/hooks';
import { toApiError } from '@/lib/api';
import { sampled } from '@/theme/tokens';

/** Typed confirmation — a destructive, irreversible action should not be one tap. */
const CONFIRM_WORD = 'DELETE';

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const deleteAccount = useDeleteAccount();

  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();

  const canDelete = typed.trim().toUpperCase() === CONFIRM_WORD;

  async function onDelete() {
    setError(undefined);
    try {
      await deleteAccount.mutateAsync();
      // The server has already revoked every session; this clears local tokens
      // and drops the user back to the login screen.
      await signOut();
      router.replace('/(auth)/phone');
    } catch (err) {
      setError(toApiError(err).message);
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom']} contentClassName="gap-6 pt-2">
      <View className="flex-row items-center justify-between">
        <Txt variant="title" className="text-2xl">
          Delete account
        </Txt>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Txt variant="label">Cancel</Txt>
        </Pressable>
      </View>

      <View className="gap-3 rounded-[24px] border border-ink-300/30 bg-ink-50 p-4">
        <Txt variant="heading" className="font-body-medium">
          This cannot be undone
        </Txt>
        <Txt variant="body">Deleting your account will:</Txt>
        <View className="gap-1.5 pl-1">
          <Txt variant="body">• Hide your profile from everyone immediately</Txt>
          <Txt variant="body">• End every match and conversation</Txt>
          <Txt variant="body">• Sign you out on all your devices</Txt>
        </View>
        {/* Honest about what is kept: the server soft-deletes rather than purging,
            because abuse reports need history. */}
        <Txt variant="caption">
          Reports made about you are kept for safety, as required to investigate abuse.
        </Txt>
      </View>

      <View className="gap-2">
        <Txt variant="label">Type {CONFIRM_WORD} to confirm</Txt>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={CONFIRM_WORD}
          placeholderTextColor={sampled.border}
          autoCapitalize="characters"
          autoCorrect={false}
          className="rounded-md border border-ink-300 px-5 py-3 font-sans text-sm text-ink-900"
        />
      </View>

      {error ? (
        <Txt variant="caption" className="text-danger">
          {error}
        </Txt>
      ) : null}

      <Button
        title="Delete my account"
        variant="danger"
        disabled={!canDelete}
        loading={deleteAccount.isPending}
        onPress={() => void onDelete()}
      />

      <Button title="Keep my account" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
