import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env';
import { buildOrderNsu, verifyInfinitePayPayment } from './infinitepay.service';

describe('infinitepay.service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    env.INFINITEPAY_HANDLE = '';
    env.INFINITEPAY_API_KEY = '';
  });

  it('gera order_nsu unico com prefixo dondocca-', () => {
    const a = buildOrderNsu('6b1240447d95e7fd82da5b8a');
    const b = buildOrderNsu('6b1240447d95e7fd82da5b8a');
    expect(a.startsWith('dondocca-82da5b8a-')).toBe(true);
    expect(a).not.toBe(b);
  });

  it('retorna paid=false quando INFINITEPAY_HANDLE nao esta configurado', async () => {
    env.INFINITEPAY_HANDLE = '';
    const result = await verifyInfinitePayPayment({ orderNsu: 'dondocca-teste-1' });
    expect(result.paid).toBe(false);
  });

  it('confirma paid=true consultando /payment_check na InfinitePay', async () => {
    env.INFINITEPAY_HANDLE = '$dondoccapay';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ paid: true, amount: 1000, capture_method: 'pix' })
    } as Response);

    const result = await verifyInfinitePayPayment({
      orderNsu: 'dondocca-teste-2',
      transactionNsu: 'tx-123',
      slug: 'inv-abc'
    });

    expect(result).toEqual({ paid: true, amount: 1000, captureMethod: 'pix' });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.infinitepay.io/invoices/public/checkout/payment_check',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          handle: 'dondoccapay',
          order_nsu: 'dondocca-teste-2',
          transaction_nsu: 'tx-123',
          slug: 'inv-abc'
        })
      })
    );
  });
});
