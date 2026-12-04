import { describe, expect, it } from 'vitest';
import { normalizeWhatsappBR, slugify } from './slug';

describe('utils/slug', () => {
  it('normaliza acentos e caracteres especiais em slug limpo', () => {
    expect(slugify('Ana Unhas — Belém / Coqueiro!')).toBe('ana-unhas-belem-coqueiro');
    expect(slugify('   Espaço Glamour   ')).toBe('espaco-glamour');
    expect(slugify('!!!')).toBe('manicure');
  });

  it('normaliza números de WhatsApp brasileiros para E.164 com 55', () => {
    expect(normalizeWhatsappBR('(91) 99999-8888')).toBe('5591999998888');
    expect(normalizeWhatsappBR('55 91 98888-7777')).toBe('5591988887777');
  });
});
