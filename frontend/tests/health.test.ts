import { describe, it, expect } from 'vitest';
import { validateHealthInput } from '../services/health_validation';

describe('Health Input Validation', () => {
  it('should validate successfully when exactly one icon is selected and sleep hours is provided', () => {
    const payload = {
      excellent: true,
      good: false,
      bad: false,
      note: null,
      sleep_hours: 8.0,
    };
    const result = validateHealthInput(payload);
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('should validate successfully when only note is provided and sleep hours is provided', () => {
    const payload = {
      excellent: false,
      good: false,
      bad: false,
      note: 'Feeling a bit tired today',
      sleep_hours: 6.5,
    };
    const result = validateHealthInput(payload);
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('should fail validation when multiple indicators are provided', () => {
    const payload = {
      excellent: true,
      good: true,
      bad: false,
      note: null,
      sleep_hours: 7.0,
    };
    const result = validateHealthInput(payload);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('必ず1つだけを入力してください');
  });

  it('should fail validation when no indicators are provided', () => {
    const payload = {
      excellent: false,
      good: false,
      bad: false,
      note: null,
      sleep_hours: 7.0,
    };
    const result = validateHealthInput(payload);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('必ず1つだけを入力してください');
  });

  it('should fail validation when sleep hours is missing', () => {
    const payload = {
      excellent: true,
      good: false,
      bad: false,
      note: null,
      sleep_hours: null as any,
    };
    const result = validateHealthInput(payload);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('睡眠時間は入力必須です');
  });
});
