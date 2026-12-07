import { describe, expect, it } from 'vitest';
import { generateSixDigitOtp } from './otp.service';

describe('otp.service', () => {
  it('gera codigo OTP numerico de exatamente 6 digitos', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateSixDigitOtp();
      expect(code).toMatch(/^\d{6}$/);
      const num = Number(code);
      expect(num).toBeGreaterThanOrEqual(100000);
      expect(num).toBeLessThanOrEqual(999999);
    }
  });
});
