export interface TrialMilestoneAction {
  day: number;
  shouldDowngradeToFree: boolean;
  message?: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function evaluateTrialMilestone(params: {
  createdAt: Date;
  nomeFantasia: string;
  totalAgendamentos: number;
  now?: Date;
}): TrialMilestoneAction | null {
  const { createdAt, nomeFantasia, totalAgendamentos, now = new Date() } = params;
  const elapsedDays = Math.floor((now.getTime() - createdAt.getTime()) / MS_PER_DAY);

  if (elapsedDays >= 14) {
    return {
      day: 14,
      shouldDowngradeToFree: true,
      message: `Oi ${nomeFantasia}! Seu teste grátis de 14 dias terminou. Sua conta passou para o plano Free (até 15 agendamentos/mês) e seus dados continuam salvos. Para continuar ilimitada por R$ 10/mês, responda aqui!`
    };
  }

  if (elapsedDays === 13) {
    return {
      day: 13,
      shouldDowngradeToFree: false,
      message: `Oi ${nomeFantasia}! Amanhã termina seu teste grátis. Última chance de garantir sua agenda ilimitada com lembretes no WhatsApp por R$ 10/mês fixo!`
    };
  }

  if (elapsedDays === 11) {
    return {
      day: 11,
      shouldDowngradeToFree: false,
      message: `Oi ${nomeFantasia}! Seu teste grátis acaba em 3 dias. Até agora você já teve ${totalAgendamentos} agendamento(s) pela sua página. Quer manter tudo ativo por R$ 10/mês?`
    };
  }

  if (elapsedDays === 7) {
    return {
      day: 7,
      shouldDowngradeToFree: false,
      message:
        totalAgendamentos === 0
          ? `Oi ${nomeFantasia}! Chegamos na metade do seu teste grátis e vimos que você ainda não teve o 1º agendamento. Precisa de ajuda para divulgar seu link no status?`
          : `Oi ${nomeFantasia}! Metade do seu teste grátis passou e você já movimentou ${totalAgendamentos} agendamento(s) na sua agenda!`
    };
  }

  if (elapsedDays === 3 && totalAgendamentos === 0) {
    return {
      day: 3,
      shouldDowngradeToFree: false,
      message: `Oi ${nomeFantasia}! Você já teve seu 1º agendamento pela sua página? Poste seu link hoje no status do WhatsApp para suas clientes testarem!`
    };
  }

  return null;
}
