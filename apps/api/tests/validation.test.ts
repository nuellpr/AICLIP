import { describe, expect, it } from 'vitest';
import { isAllowedSourceUrl, normalizeClipCount, normalizeCreditAmount, normalizeTargetDuration } from '../src/validation';

describe('source URL validation', () => {
  it('accepts https video hosts', () => {
    expect(isAllowedSourceUrl('https://www.youtube.com/watch?v=abc')).toBe(true);
    expect(isAllowedSourceUrl('https://youtu.be/abc')).toBe(true);
    expect(isAllowedSourceUrl('https://www.tiktok.com/@user/video/123')).toBe(true);
  });

  it('rejects SSRF and non-https targets', () => {
    expect(isAllowedSourceUrl('http://youtube.com/watch?v=abc')).toBe(false);
    expect(isAllowedSourceUrl('https://youtube.com.evil.test/watch')).toBe(false);
    expect(isAllowedSourceUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedSourceUrl('file:///etc/passwd')).toBe(false);
    expect(isAllowedSourceUrl('')).toBe(false);
  });
});

describe('project input normalization', () => {
  it('clamps clip count to 1..10', () => {
    expect(normalizeClipCount(0)).toBe(1);
    expect(normalizeClipCount(100000)).toBe(10);
    expect(normalizeClipCount('abc')).toBe(3);
  });

  it('whitelists target duration', () => {
    expect(normalizeTargetDuration('61-180')).toBe('61-180');
    expect(normalizeTargetDuration('999-9999')).toBe('30-60');
  });
});

describe('admin credit input', () => {
  it('accepts whole numbers in range', () => {
    expect(normalizeCreditAmount(50)).toBe(50);
    expect(normalizeCreditAmount('25')).toBe(25);
    expect(normalizeCreditAmount(0)).toBe(0);
  });

  it('rejects strings, negatives, fractions, and huge values', () => {
    expect(normalizeCreditAmount('abc')).toBeNull();
    expect(normalizeCreditAmount(-5)).toBeNull();
    expect(normalizeCreditAmount(1.5)).toBeNull();
    expect(normalizeCreditAmount(1_000_001)).toBeNull();
  });
});
