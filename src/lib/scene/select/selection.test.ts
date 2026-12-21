import { describe, expect, it } from 'vitest';
import { designation, pressIntent } from './selection.svelte';

const idle = { acquired: null, locked: null };

describe('pressIntent', () => {
  it('locks at once with a mouse or keyboard', () => {
    expect(pressIntent('apple', 'mouse', idle)).toBe('lock');
    expect(pressIntent('apple', 'keyboard', idle)).toBe('lock');
  });

  it('acquires on the first tap and locks on the second', () => {
    expect(pressIntent('apple', 'touch', idle)).toBe('acquire');
    expect(pressIntent('apple', 'touch', { acquired: 'apple', locked: null })).toBe('lock');
  });

  it('acquires a different target first on touch, even while one is locked', () => {
    expect(pressIntent('music', 'touch', { acquired: 'apple', locked: 'apple' })).toBe('acquire');
  });

  it('keeps a tap on the locked target a lock (no step back to preview)', () => {
    expect(pressIntent('apple', 'touch', { acquired: null, locked: 'apple' })).toBe('lock');
  });
});

describe('designation', () => {
  it('pads the order and names the object', () => {
    expect(designation(3, 'vehicle')).toBe('TGT-03 · VEHICLE');
  });
});
