import { describe, expect, it } from 'vitest';

import { terminalStatus } from './call.service';

const CALLER = 'caller-id';
const CALLEE = 'callee-id';

const ringing = { status: 'RINGING', callerId: CALLER };
const ongoing = { status: 'ONGOING', callerId: CALLER };

/**
 * "Missed call" and "Call declined" read very differently to the person who was
 * rung, and only the server knows which happened — the client sees the same tap
 * either way. This is the only place that decides.
 */
describe('terminalStatus', () => {
  it('is ENDED once the call actually connected, whoever hangs up', () => {
    expect(terminalStatus(ongoing, CALLER, 'HANGUP')).toBe('ENDED');
    expect(terminalStatus(ongoing, CALLEE, 'HANGUP')).toBe('ENDED');
  });

  it('never reports a connected call as declined', () => {
    // The callee tapping decline on an answered call is still a hang-up.
    expect(terminalStatus(ongoing, CALLEE, 'DECLINE')).toBe('ENDED');
  });

  it('is CANCELLED when the caller gives up before it is answered', () => {
    expect(terminalStatus(ringing, CALLER, 'HANGUP')).toBe('CANCELLED');
  });

  it('is DECLINED when the callee refuses a ringing call', () => {
    expect(terminalStatus(ringing, CALLEE, 'DECLINE')).toBe('DECLINED');
  });

  it('does not blame the callee for dismissing without refusing', () => {
    // A hang-up from the callee's side while ringing is not an active refusal,
    // so it must not be recorded as one.
    expect(terminalStatus(ringing, CALLEE, 'HANGUP')).toBe('CANCELLED');
  });
});
