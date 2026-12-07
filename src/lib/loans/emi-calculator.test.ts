import { describe, expect, it } from 'vitest';
import { calculateEMI } from './emi-calculator';

describe('calculateEMI', () => {
  it('480000 @ 10% for 240 months ≈ 4632', () => {
    expect(Math.abs(calculateEMI(480000, 10, 240) - 4632)).toBeLessThan(1);
  });

  it('524050 @ 10% for 240 months ≈ 5058', () => {
    expect(Math.abs(calculateEMI(524050, 10, 240) - 5058)).toBeLessThan(1);
  });
});
