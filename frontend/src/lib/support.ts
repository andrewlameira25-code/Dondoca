export const SUPPORT_WHATSAPP_NUMBER = '5591987642600';
export const SUPPORT_WHATSAPP_DISPLAY = '(91) 98764-2600';

export function getSupportWhatsappUrl(contexto: 'reset_pro' | 'reset_cliente' | 'duvida_pro' | 'duvida_cliente', telefoneInformado?: string): string {
  const fone = telefoneInformado?.trim() ? ` (WhatsApp: ${telefoneInformado.trim()})` : '';

  const mensagens: Record<typeof contexto, string> = {
    reset_pro: `Oi Atendente Suporte! Esqueci minha senha de acesso ao painel da Dondocca${fone}. Pode me ajudar a resetar?`,
    reset_cliente: `Oi Atendente Suporte! Esqueci minha senha de 4 números da área do cliente na Dondocca${fone}. Pode me ajudar a resetar?`,
    duvida_pro: `Oi Atendente Suporte! Preciso de ajuda no meu painel da Dondocca${fone}.`,
    duvida_cliente: `Oi Atendente Suporte! Tenho uma dúvida sobre meus agendamentos na Dondocca${fone}.`
  };

  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagens[contexto])}`;
}
