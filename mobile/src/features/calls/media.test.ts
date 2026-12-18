import { describe, expect, it } from 'vitest';

import { callsSupported, loadCallStage, webRtcAvailable } from './media';

/**
 * Expo Go bundles the LiveKit JS but not its native half. The library reads
 * `NativeModules.WebRTCModule` by destructuring and never asserts it, so the
 * import *succeeds* there and yields an object whose methods do nothing.
 *
 * That is the trap this guards. Detecting support by catching a failed import
 * would report calling as available in Expo Go, and the failure would surface
 * later as a call that rings and never connects.
 */
describe('webRtcAvailable', () => {
  it('is false when the native module is missing (Expo Go)', () => {
    expect(webRtcAvailable({})).toBe(false);
  });

  it('is false when React Native itself could not be read', () => {
    expect(webRtcAvailable(undefined)).toBe(false);
  });

  it('is true only when the native module is actually registered', () => {
    expect(webRtcAvailable({ WebRTCModule: { senderGetCapabilities: () => ({}) } })).toBe(true);
  });
});

describe('under node, where no native module exists', () => {
  it('reports calling as unsupported', () => {
    expect(callsSupported()).toBe(false);
  });

  it('does not load the stage, so LiveKit is never evaluated', () => {
    expect(loadCallStage()).toBeNull();
  });
});
