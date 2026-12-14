import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface FaqManicureProps {
  precoFormatado?: string;
  diasTrial?: number;
}

export function FaqManicure({
  precoFormatado = 'R$ 14,50',
  diasTrial = 14
}: FaqManicureProps) {
  const diaAviso = Math.max(1, diasTrial - 3);

  const perguntas = [
    {
      id: 'cliente-baixa-app',
      pergunta: 'Minha cliente precisa baixar algum aplicativo para agendar?',
      resposta:
        'Não! Ela abre o seu link direto no navegador do celular, escolhe o serviço, vê os horários livres, informa nome, WhatsApp e escolhe uma senha simples de 4 números (PIN). Depois pode entrar em "Meus Horários" quando quiser para acompanhar ou cancelar.'
    },
    {
      id: 'notificacoes-whatsapp',
      pergunta: 'Como funcionam as notificações no celular e o WhatsApp automático?',
      resposta:
        'Você conecta seu próprio WhatsApp escaneando um QR Code no painel para o sistema enviar confirmações e lembretes 2h antes. Além disso, tanto você quanto a cliente podem ativar notificações Push direto na tela do celular em 1 toque.'
    },
    {
      id: 'sinal-pix',
      pergunta: 'O dinheiro do Sinal via Pix cai direto na minha conta?',
      resposta:
        'Sim, 100% direto na sua chave Pix, sem intermediários e sem taxas. O Dondocca ainda gera automaticamente um QR Code e Pix Copia e Cola (padrão Banco Central) já com o valor do sinal preenchido para a cliente não errar.'
    },
    {
      id: 'instalar-pwa-reset',
      pergunta: 'Posso instalar no celular como app? E se alguém esquecer a senha ou PIN?',
      resposta:
        'Sim! O Dondocca é instalável na Tela de Início do Android e do iPhone (PWA) sem ocupar espaço. E se você ou sua cliente esquecerem a senha/PIN, dá para redefinir em 2 etapas com código de 6 dígitos enviado direto no WhatsApp.'
    },
    {
      id: 'cartao-no-teste',
      pergunta: `Preciso cadastrar cartão de crédito para testar os ${diasTrial} dias grátis?`,
      resposta: `De jeito nenhum. Você cria sua página hoje sem cartão. No ${diaAviso}º dia a gente te mostra quantos agendamentos você movimentou e você decide se quer continuar por ${precoFormatado}/mês no Pix ou Cartão.`
    },
    {
      id: 'comissao',
      pergunta: 'Vocês cobram comissão em cima dos meus atendimentos?',
      resposta: `Zero comissão. 100% do que você recebe no Pix, dinheiro ou cartão fica com você. A mensalidade é ${precoFormatado} fixos por mês, não importa se você atender 20 ou 200 clientes.`
    },
    {
      id: 'dados-carteira',
      pergunta: 'E se eu não quiser continuar depois? Perco minhas clientes?',
      resposta:
        'Nunca. Seus dados e sua carteira de clientes são seus (LGPD). Você pode exportar tudo em 1 clique a qualquer momento.'
    }
  ];

  const [abertaId, setAbertaId] = useState<string | null>(perguntas[0].id);

  return (
    <section aria-labelledby="titulo-faq" className="space-y-5">
      <div className="space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#C98A5B]">
          Dúvidas sinceras
        </p>
        <h2 id="titulo-faq" className="dondoca-titulo text-2xl font-bold sm:text-3xl">
          Antes de começar, sem letras miúdas
        </h2>
      </div>

      <div className="space-y-2.5">
        {perguntas.map((item) => {
          const aberta = abertaId === item.id;
          return (
            <div key={item.id} className="dondoca-card-editorial overflow-hidden">
              <button
                type="button"
                aria-expanded={aberta}
                aria-controls={`resposta-${item.id}`}
                onClick={() => setAbertaId(aberta ? null : item.id)}
                className="dondoca-foco flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#1F1918]"
              >
                <span>{item.pergunta}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#635652] transition-transform duration-200 ${
                    aberta ? 'rotate-180 text-[#B81D4E]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {aberta && (
                <div
                  id={`resposta-${item.id}`}
                  className="border-t border-[#F1EAE3] px-5 py-3.5 text-sm text-[#635652]"
                >
                  {item.resposta}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
