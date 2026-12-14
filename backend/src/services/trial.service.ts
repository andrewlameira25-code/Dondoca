export interface TrialMilestoneAction {
  day: number;
  shouldSuspendTrial: boolean;
  message?: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatPrecoBRL(centavos: number): string {
  const reais = centavos / 100;
  return Number.isInteger(reais)
    ? `R$ ${reais}`
    : `R$ ${reais.toFixed(2).replace('.', ',')}`;
}

export function evaluateTrialMilestone(params: {
  createdAt: Date;
  nomeFantasia: string;
  totalAgendamentos: number;
  precoCentavos?: number;
  diasTrial?: number;
  now?: Date;
}): TrialMilestoneAction | null {
  const {
    createdAt,
    nomeFantasia,
    totalAgendamentos,
    precoCentavos = 1450,
    diasTrial = 14,
    now = new Date()
  } = params;
  const elapsedDays = Math.floor((now.getTime() - createdAt.getTime()) / MS_PER_DAY);
  const precoStr = formatPrecoBRL(precoCentavos);
  const diaAviso3 = Math.max(1, diasTrial - 3);
  const diaAviso1 = Math.max(1, diasTrial - 1);

  if (elapsedDays >= diasTrial) {
    return {
      day: diasTrial,
      shouldSuspendTrial: true,
      message: `Oi ${nomeFantasia}! Seu teste grátis de ${diasTrial} dias terminou e sua agenda pública foi pausada temporariamente — mas todos os seus dados e clientes continuam salvos. Ative sua assinatura Pro por ${precoStr}/mês no painel para voltar ao ar na hora!`
    };
  }

  if (elapsedDays === diaAviso1) {
    return {
      day: diaAviso1,
      shouldSuspendTrial: false,
      message: `Oi ${nomeFantasia}! Amanhã termina seu teste grátis. Última chance de garantir sua agenda ilimitada com lembretes no WhatsApp por ${precoStr}/mês fixo!`
    };
  }

  if (elapsedDays === diaAviso3) {
    return {
      day: diaAviso3,
      shouldSuspendTrial: false,
      message: `Oi ${nomeFantasia}! Seu teste grátis acaba em 3 dias. Até agora você já teve ${totalAgendamentos} agendamento(s) pela sua página. Quer manter tudo ativo por ${precoStr}/mês?`
    };
  }

  if (elapsedDays === 7) {
    return {
      day: 7,
      shouldSuspendTrial: false,
      message:
        totalAgendamentos === 0
          ? `Oi ${nomeFantasia}! Chegamos na metade do seu teste grátis e vimos que você ainda não teve o 1º agendamento. Precisa de ajuda para divulgar seu link no status?`
          : `Oi ${nomeFantasia}! Metade do seu teste grátis passou e você já movimentou ${totalAgendamentos} agendamento(s) na sua agenda!`
    };
  }

  if (elapsedDays === 3 && totalAgendamentos === 0) {
    return {
      day: 3,
      shouldSuspendTrial: false,
      message: `Oi ${nomeFantasia}! Você já teve seu 1º agendamento pela sua página? Poste seu link hoje no status do WhatsApp para suas clientes testarem!`
    };
  }

  return null;
}
