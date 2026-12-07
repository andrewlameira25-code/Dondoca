/**
 * Gerador puro de BR Code Pix Copia e Cola (padrão EMV / Banco Central do Brasil)
 * com valor preenchido automaticamente — custo R$ 0, sem gateway.
 */

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 .\-/]/g, '')
    .trim();
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixEmvPayload(params: {
  chavePix: string;
  nomeRecebedor: string;
  cidade?: string;
  valor: number;
  txid?: string;
}): string {
  const chave = params.chavePix.trim();
  const nome = (stripAccents(params.nomeRecebedor) || 'DONDOCCA').slice(0, 25).toUpperCase();
  const cidade = (stripAccents(params.cidade || 'BELEM') || 'BELEM').slice(0, 15).toUpperCase();
  const txid = (stripAccents(params.txid || 'DONDOCCA').replace(/\s+/g, '') || 'DONDOCCA').slice(0, 25);

  const merchantAccountInfo = tlv('00', 'br.gov.bcb.pix') + tlv('01', chave);
  const additionalData = tlv('05', txid);

  const parts = [
    tlv('00', '01'), // Payload Format Indicator
    tlv('26', merchantAccountInfo), // Merchant Account Information
    tlv('52', '0000'), // Merchant Category Code
    tlv('53', '986'), // Currency (BRL)
    ...(params.valor > 0 ? [tlv('54', params.valor.toFixed(2))] : []),
    tlv('58', 'BR'), // Country Code
    tlv('59', nome),
    tlv('60', cidade),
    tlv('62', additionalData)
  ];

  const withoutCrc = `${parts.join('')}6304`;
  return `${withoutCrc}${crc16Ccitt(withoutCrc)}`;
}
