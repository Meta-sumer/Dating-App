import type { ComponentType } from 'react';

import type { CallStageProps } from './call-stage';

/**
 * The seam between the app and LiveKit's native transport.
 *
 * `@livekit/react-native` pulls in WebRTC native code, which Expo Go does not
 * bundle. Importing it at module scope would take the whole app down there, so
 * both it and `call-stage.tsx` are reached only through a lazy `require`, and
 * only once the native module is confirmed present. Everything else — ringing,
 * accepting, history — is plain REST and works everywhere.
 *
 * In Expo Go this reports unsupported, the same state the server reports when
 * `CALL_PROVIDER=none`, so the UI has one "calls are off" path rather than two.
 */

/**
 * Whether the WebRTC native code is actually in this binary.
 *
 * Checked through `NativeModules` rather than by catching a failed import:
 * Metro bundles the JS regardless, and the library destructures
 * `NativeModules.WebRTCModule` without asserting it — so in Expo Go the import
 * *succeeds* and leaves an object whose methods are all undefined. A try/catch
 * would report calling as available and then fail at connect time.
 */
export function webRtcAvailable(nativeModules: Record<string, unknown> | undefined): boolean {
  return Boolean(nativeModules?.WebRTCModule);
}

let supported: boolean | null = null;

/** Whether this build can actually carry call media. */
export function callsSupported(): boolean {
  if (supported !== null) return supported;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { NativeModules } = require('react-native') as typeof import('react-native');
    supported = webRtcAvailable(NativeModules as unknown as Record<string, unknown>);
  } catch {
    supported = false;
  }

  return supported;
}

let stage: ComponentType<CallStageProps> | null = null;

/**
 * The in-call media UI, or null where it cannot run.
 *
 * Loading it is what pulls LiveKit into memory, so this is called from the call
 * screen after `callsSupported()` — never at import time.
 */
export function loadCallStage(): ComponentType<CallStageProps> | null {
  if (stage) return stage;
  if (!callsSupported()) return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('./call-stage') as typeof import('./call-stage');
    stage = mod.CallStage;
  } catch {
    stage = null;
  }

  return stage;
}
