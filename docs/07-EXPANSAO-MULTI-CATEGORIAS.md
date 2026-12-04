# 07 — Expansão Multi-Categorias (Pequenas Empreendedoras Autônomas) + Sinal Pix

> Especificação aprovada pelo Gerente do Projeto (Andrew). Mantém a rota `/m/:slug` e expande o Dondocca para pequenas empreendedoras autônomas de beleza, bem-estar e atendimento com hora marcada.

## 1. Posicionamento Atualizado

- **Marca:** `Dondocca`
- **Público-alvo:** Pequenas empreendedoras autônomas (Manicure, Cabelo, Trancista, Estética, Massoterapia, Sobrancelha & Cílios, Maquiagem, Depilação e Outros).
- **Rota pública:** Mantida em `/m/:slug` (100% retrocompatível).
- **Promessa:** Zero comissão, R$ 10/mês fixo após 14 dias grátis, sinal Pix direto para a chave da empreendedora (sem intermediação).

## 2. Requisitos Funcionais (Onda 1 + RF46)

- **RF41 — Categoria Principal + Presets Inteligentes:** 9 categorias no cadastro e perfil (`manicure`, `cabelo`, `trancista`, `estetica`, `massoterapia`, `sobrancelha_cilios`, `maquiagem`, `depilacao`, `outros`). O onboarding adapta automaticamente os serviços rápidos 1-toque e as especialidades sugeridas.
- **RF42 — Duração Estendida (até 8h / 480 min) + Intervalo entre Atendimentos (`intervaloEntreAtendimentosMin`):** Suporta serviços longos (Trancista 4h–8h, Progressiva/Mechas 3h–6h) e buffer de preparo/higienização (`0 | 10 | 15 | 30` min) descontado automaticamente no motor de slots sem alterar a duração visível para a cliente.
- **RF43 — Modalidade de Atendimento:** `espaco_proprio`, `domicilio` ou `ambos`, com `taxaDeslocamento` opcional e coleta de endereço da cliente no agendamento quando escolher domicílio.
- **RF44 — Perguntas de Pré-Triagem / Anamnese Rápida:** Até 3 perguntas curtas configuráveis pela profissional (ex.: *"Possui alergia ou está gestante?"*, *"Qual o comprimento do cabelo?"*). As respostas são salvas no agendamento e exibidas no `/painel`.
- **RF45 — Landing Page Multi-Segmento:** Copy voltada a pequenas empreendedoras autônomas com seletor de área no Hero atualizando o preview do celular em tempo real.
- **RF46 — Sinal de Garantia via Pix (Direto, Zero Comissão):**
  - Profissional cadastra sua `chavePix` em `configAgenda` e define `sinalPixValor` opcional por serviço (ex.: R$ 30 em Box Braids ou Mechas).
  - Ao agendar um serviço com sinal, `/agendamento/:token` exibe o valor, botão **Copiar chave Pix** e botão **Enviar comprovante no WhatsApp**.
  - No `/painel`, a empreendedora marca **"Sinal Pix recebido"** em 1 toque (`sinalPix.status = 'confirmado'`).

## 3. Onda 2 (Backlog Futuro)
- **RF47 — Pacotes de Sessões** (Estética / Massoterapia — saldo 2/5 sessões).
- **RF48 — Foto de Referência no Agendamento** (Trancista / Cabelo / Maquiagem / Nail Art).
