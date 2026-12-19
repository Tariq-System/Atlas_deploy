import { describe, expect, it } from 'vitest';
import { formatVersion } from './version';

describe('version labels', () => {
  it('starts at v01.0.0 and counts uploads in the last number', () => {
    expect(formatVersion(0, 'p')).toBe('v01.0.0p');
    expect(formatVersion(1, 'p')).toBe('v01.0.1p');
    expect(formatVersion(98, 'd')).toBe('v01.0.98d');
  });

  it('carries 99 into the middle number, and that one into the first', () => {
    expect(formatVersion(99, 'p')).toBe('v01.0.99p');
    expect(formatVersion(100, 'p')).toBe('v01.1.0p');
    expect(formatVersion(199, 'd')).toBe('v01.1.99d');
    expect(formatVersion(9999, 'p')).toBe('v01.99.99p');
    expect(formatVersion(10000, 'p')).toBe('v02.0.0p');
  });

  it('ends with p for the platform and d for the database', () => {
    expect(formatVersion(7, 'p').endsWith('p')).toBe(true);
    expect(formatVersion(7, 'd').endsWith('d')).toBe(true);
  });

  it('treats a missing or bad counter as zero', () => {
    expect(formatVersion(NaN, 'p')).toBe('v01.0.0p');
    expect(formatVersion(-5, 'd')).toBe('v01.0.0d');
    expect(formatVersion(3.9, 'p')).toBe('v01.0.3p');
  });
});
