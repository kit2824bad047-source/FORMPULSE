import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isQuietHours } from '../../services/channels/index.js';

describe('TEST QUIET HOURS', () => {
  const settings = {
    quietHours: {
      enabled: true,
      start: '21:00',
      end: '07:00',
      timezone: 'UTC'
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Should correctly identify quiet hours boundary times', () => {
    // 23:00 - inside quiet hours
    vi.setSystemTime(new Date('2026-10-01T23:00:00.000Z'));
    expect(isQuietHours(settings)).toBe(true);
    
    // 06:00 - inside quiet hours
    vi.setSystemTime(new Date('2026-10-01T06:00:00.000Z'));
    expect(isQuietHours(settings)).toBe(true);

    // 07:00 - outside quiet hours (boundary)
    vi.setSystemTime(new Date('2026-10-01T07:00:00.000Z'));
    expect(isQuietHours(settings)).toBe(false);

    // 20:59 - outside quiet hours
    vi.setSystemTime(new Date('2026-10-01T20:59:00.000Z'));
    expect(isQuietHours(settings)).toBe(false);

    // 21:00 - inside quiet hours (boundary)
    vi.setSystemTime(new Date('2026-10-01T21:00:00.000Z'));
    expect(isQuietHours(settings)).toBe(true);
  });
});
