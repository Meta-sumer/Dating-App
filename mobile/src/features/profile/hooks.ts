import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as VideoThumbnails from 'expo-video-thumbnails';

import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query-client';
import type {
  Diet,
  EducationLevel,
  Frequency,
  Gender,
  Intent,
  Interest,
  KidsPreference,
  MyProfile,
  Preference,
  HasChildren,
  Pets,
  RelationshipIntent,
  Religion,
  Sexuality,
} from '@/types/api';

export function useMyProfile() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      const res = await api.get<{ profile: MyProfile | null }>('/profiles/me');
      return res.data.profile;
    },
  });
}

/**
 * Someone else's profile. The server only serves this for people you have
 * matched with or who are currently in your deck (`GET /profiles/:userId`), so
 * a 403/404 here is a real answer — not a bug — and must not be retried.
 */
export function usePublicProfile(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.publicProfile(userId ?? ''),
    queryFn: async () => {
      const res = await api.get<{ profile: MyProfile | null }>(`/profiles/${userId}`);
      return res.data.profile;
    },
    enabled: Boolean(userId),
  });
}

export function useInterestCatalogue() {
  return useQuery({
    queryKey: queryKeys.interests,
    queryFn: async () => {
      const res = await api.get<{ interests: Interest[] }>('/interests');
      return res.data.interests;
    },
    // The catalogue is seeded server-side and effectively static.
    staleTime: 60 * 60_000,
  });
}

export interface ProfileBasics {
  displayName: string;
  dateOfBirth: string;
  gender: Gender;
  bio?: string;
  jobTitle?: string;
  company?: string;
  school?: string;
  heightCm?: number;
  city?: string;
}

/** Shared cache write so every mutation below keeps /profiles/me authoritative. */
function useProfileWriter() {
  const qc = useQueryClient();
  return (profile: MyProfile | null) => {
    qc.setQueryData(queryKeys.me, profile);
    // Preferences and photos change who is eligible for the deck.
    void qc.invalidateQueries({ queryKey: queryKeys.deck });
  };
}

export function useSaveBasics() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: ProfileBasics) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useSavePreferences() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: Partial<Preference>) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/preferences', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

/**
 * Partial profile update. `useSaveBasics` is a PUT and its schema requires
 * displayName, dateOfBirth and gender together, so it cannot be used to change a
 * single field — this hits PATCH, which validates against the partial schema.
 */
export function usePatchProfile() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: Partial<ProfileBasics>) => {
      const res = await api.patch<{ profile: MyProfile }>('/profiles/me', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export interface LifestyleInput {
  pronouns?: string | null;
  educationLevel?: EducationLevel | null;
  drinking?: Frequency | null;
  smoking?: Frequency | null;
  workout?: Frequency | null;
  kids?: KidsPreference | null;
  diet?: Diet | null;
  relationshipIntent?: RelationshipIntent | null;
  religion?: Religion | null;
  sexuality?: Sexuality | null;
  hasChildren?: HasChildren | null;
  pets?: Pets | null;
}

export function useSaveLifestyle() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: LifestyleInput) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/lifestyle', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export interface BirthDetailsInput {
  birthTimeMinutes?: number | null;
  birthPlace?: string | null;
  birthLatitude?: number | null;
  birthLongitude?: number | null;
  birthTzOffsetMinutes?: number | null;
}

export function useSaveBirthDetails() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: BirthDetailsInput) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/birth', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useSaveIntent() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (intent: Intent) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/intent', { intent });
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useSavePrompts() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (answers: { promptSlug: string; answer: string }[]) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/prompts', { answers });
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useSaveInterests() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (slugs: string[]) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/interests', { slugs });
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useAddPhoto() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: { url: string; storageKey?: string; width?: number; height?: number }) => {
      const res = await api.post<{ profile: MyProfile }>('/profiles/me/photos', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export interface PhotoAsset {
  uri: string;
  width?: number;
  height?: number;
  mimeType?: string | null;
  fileName?: string | null;
}

/**
 * React Native's FormData accepts a `{ uri, name, type }` object where the web
 * would need a Blob — the native bridge streams the file itself. The cast is the
 * standard workaround for the DOM-shaped type definitions.
 */
export function useUploadPhoto() {
  const write = useProfileWriter();

  return useMutation({
    mutationFn: async (asset: PhotoAsset) => {
      const form = new FormData();

      form.append('file', {
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob);

      if (asset.width) form.append('width', String(asset.width));
      if (asset.height) form.append('height', String(asset.height));

      const res = await api.post<{ profile: MyProfile }>('/profiles/me/photos/upload', form, {
        // Letting axios set the multipart boundary itself is essential here.
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      });

      return res.data.profile;
    },
    onSuccess: write,
  });
}

/**
 * Submits a selfie for photo verification. A moderator decides, so this only
 * moves the profile to PENDING — nothing is verified by sending it.
 */
export function useSubmitVerification() {
  const write = useProfileWriter();

  return useMutation({
    mutationFn: async (asset: PhotoAsset) => {
      const form = new FormData();
      form.append('file', {
        uri: asset.uri,
        name: asset.fileName ?? `selfie-${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      } as unknown as Blob);

      const res = await api.post<{ profile: MyProfile }>('/profiles/me/verification', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60_000,
      });

      return res.data.profile;
    },
    onSuccess: write,
  });
}

export interface VideoAsset {
  uri: string;
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
}

/**
 * Uploads a clip together with a still generated from its first frame.
 *
 * Both parts go in one request because the server refuses a video row without a
 * thumbnail — sending them separately could only produce a media item no tile
 * can draw.
 */
export function useUploadVideo() {
  const write = useProfileWriter();

  return useMutation({
    mutationFn: async (asset: VideoAsset) => {
      const thumb = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 0 });

      const form = new FormData();
      form.append('file', {
        uri: asset.uri,
        name: asset.fileName ?? `video-${Date.now()}.mp4`,
        type: asset.mimeType ?? 'video/mp4',
      } as unknown as Blob);
      form.append('thumbnail', {
        uri: thumb.uri,
        name: `thumb-${Date.now()}.jpg`,
        type: 'image/jpeg',
      } as unknown as Blob);

      if (asset.width) form.append('width', String(asset.width));
      if (asset.height) form.append('height', String(asset.height));
      if (asset.durationMs) form.append('durationMs', String(Math.round(asset.durationMs)));

      const res = await api.post<{ profile: MyProfile }>(
        '/profiles/me/photos/upload-video',
        form,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          // A clip is far bigger than a still, and this runs on mobile data.
          timeout: 180_000,
        },
      );

      return res.data.profile;
    },
    onSuccess: write,
  });
}

/**
 * Reorders photos. The server requires the full current set — a partial list is
 * rejected — and index 0 becomes the primary photo.
 */
export function useReorderPhotos() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (photoIds: string[]) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/photos/order', { photoIds });
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useDeletePhoto() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (photoId: string) => {
      const res = await api.delete<{ profile: MyProfile }>(`/profiles/me/photos/${photoId}`);
      return res.data.profile;
    },
    onSuccess: write,
  });
}

export function useSetVisibility() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (isVisible: boolean) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/visibility', { isVisible });
      return res.data.profile;
    },
    onSuccess: write,
  });
}

/**
 * Soft-deletes the account and revokes every session server-side. Irreversible
 * from the app's side, so the caller is expected to gate it behind a typed
 * confirmation rather than a single tap.
 */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      await api.delete('/profiles/me');
    },
  });
}

export function useUpdateLocation() {
  const write = useProfileWriter();
  return useMutation({
    mutationFn: async (input: { latitude: number; longitude: number; city?: string }) => {
      const res = await api.put<{ profile: MyProfile }>('/profiles/me/location', input);
      return res.data.profile;
    },
    onSuccess: write,
  });
}
