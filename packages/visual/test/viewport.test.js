import { describe, expect, it } from 'vitest';
import { parseViewport } from '../src/viewport.js';

describe('parseViewport', () => {
  it('reads WIDTHxHEIGHT', () => {
    expect(parseViewport('390x844')).toEqual({ width: 390, height: 844 });
    expect(parseViewport(' 1440x900 ')).toEqual({ width: 1440, height: 900 });
  });

  it('refuses anything else', () => {
    expect(() => parseViewport('390')).toThrow('Bad viewport');
    expect(() => parseViewport('390*844')).toThrow('Bad viewport');
  });
});
