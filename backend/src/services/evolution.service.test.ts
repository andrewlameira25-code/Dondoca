import { afterEach, describe, expect, it, vi } from 'vitest';
import { EvolutionApiProvider } from '../providers/whatsapp/IWhatsAppProvider';
import { buildTenantInstanceName } from './evolution.service';

describe('Evolution API Multi-Instância (Dondocca)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gera instanceName determinístico e isolado por profissional', () => {
    const instA = buildTenantInstanceName('674f1111aaaa2222bbbb3333');
    const instB = buildTenantInstanceName('674f9999cccc8888dddd7777');

    expect(instA).toBe('dondocca_674f1111aaaa2222bbbb3333');
    expect(instB).toBe('dondocca_674f9999cccc8888dddd7777');
    expect(instA).not.toBe(instB);
  });

  it('sanitiza caracteres inválidos no instanceName (proteção contra path traversal)', () => {
    expect(buildTenantInstanceName('../admin/123')).toBe('dondocca_admin123');
  });

  it('retorna erro amigável quando EVOLUTION_API_URL ou API_KEY não estão configuradas', async () => {
    const provider = new EvolutionApiProvider('', '');
    const res = await provider.sendMessage({
      profissionalId: 'tenant1',
      instanceName: 'dondocca_tenant1',
      to: '5591999999999',
      text: 'Teste'
    });

    expect(res.success).toBe(false);
    expect(res.provider).toBe('evolution');
    expect(res.error).toContain('EVOLUTION_API_URL');
  });

  it('retorna erro amigável quando a profissional ainda não conectou seu WhatsApp', async () => {
    const provider = new EvolutionApiProvider('https://zap.dondocca.local', 'chave-teste');
    const res = await provider.sendMessage({
      profissionalId: 'tenant1',
      to: '5591999999999',
      text: 'Teste'
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('instanceName');
  });

  it('envia POST corretamente para a instância isolada da profissional', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ key: { id: 'BAE5123456' } })
    } as Response);

    const provider = new EvolutionApiProvider('https://zap.dondocca.local/', 'secret-key-123');
    const res = await provider.sendMessage({
      profissionalId: 'abc123',
      instanceName: 'dondocca_abc123',
      to: '+55 (91) 98888-7777',
      text: 'Lembrete: seu horário é daqui a 2h!'
    });

    expect(res.success).toBe(true);
    expect(res.externalId).toBe('BAE5123456');
    expect(res.custoEstimado).toBe(0);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://zap.dondocca.local/message/sendText/dondocca_abc123',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: 'secret-key-123',
          'ngrok-skip-browser-warning': '1'
        },
        body: JSON.stringify({
          number: '5591988887777',
          text: 'Lembrete: seu horário é daqui a 2h!'
        })
      })
    );
  });
});
