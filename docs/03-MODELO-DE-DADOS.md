# 03 — Modelo de Dados (MongoDB / Mongoose)

> Todos os documentos operacionais carregam `profissionalId` indexado para isolamento multi-inquilino e performance de consulta.

## 1. `Profissional` (`profissionais`)

Representa a manicure (inquilino/tenant).

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `nome` | String | Sim | Nome completo |
| `nomeFantasia` | String | Sim | Ex.: "Ana Unhas" |
| `slug` | String | Sim | Único, lowercase, indexado (`ana-unhas`) |
| `slugTravado` | Boolean | Sim | Default `false`; trava após edição/impressão |
| `slugsAnteriores` | String[] | Não | Permite redirect 301 (RNF08) |
| `whatsapp` | String | Sim | Único, formato E.164 (`5591999999999`) |
| `senhaHash` | String | Sim | Hash bcrypt (`select: false`) |
| `fotoUrl` | String | Não | URL ou imagem comprimida (WebP/JPEG) |
| `capaUrl` | String | Não | Banner de capa da página de vendas |
| `bio` | String | Não | Máx. 240 caracteres |
| `especialidades` | String[] | Não | Ex.: `["gel", "fibra", "pe_e_mao"]` |
| `bairro` | String | Sim | Ex.: `"Coqueiro"` |
| `rua` | String | Não | Opcional |
| `temaCor` | String | Sim | Default `"rose"` (6 paletas) |
| `portfolio` | `[{ imagemUrl, legenda? }]` | Não | Até 12 fotos (Trial/Pro) ou 5 fotos (Free) |
| `paginaConfig` | Object | Sim | `{ estiloCabecalho, formatoFoto, chamadaTopo, textoBotaoAgendar, instagram, mostrarBotaoWhatsapp, formasPagamento[], avisoImportante, ordemBlocos[], blocosOcultos[] }` |
| `servicos` | `ServicoSubSchema[]` | Sim | Embutido: `{ _id, nome, duracaoMin (15..480), preco, sinalPixValor?, ativo, ordem }` |
| `categoria` | Enum | Sim | `manicure` \| `cabelo` \| `trancista` \| `estetica` \| `massoterapia` \| `sobrancelha_cilios` \| `maquiagem` \| `depilacao` \| `outros` (default `manicure`) |
| `horariosFuncionamento` | Map/Object | Sim | Dias `0..6`: `{ ativo, inicio, fim, almocoInicio?, almocoFim? }` |
| `configAgenda` | Object | Sim | `{ limiteCancelamentoHoras, lembrete24hAtivo, faltasParaConfirmacao1h, intervaloEntreAtendimentosMin (0\|10\|15\|30), modalidadeAtendimento, taxaDeslocamento?, chavePix?, perguntasPreTriagem[], modoAusenteAte? }` |
| `whatsappConexao` | Object | Não | `{ instanceName, status ('desconectado'\|'aguardando_qr'\|'conectado'), numeroConectado?, conectadoEm? }` (Evolution API multi-instância) |
| `statusAssinatura` | Enum | Sim | `trial` \| `free` \| `pro` \| `pro_plus` \| `suspenso` |
| `trialTerminaEm` | Date | Não | `createdAt + 14 dias` |
| `optInHub` | Boolean | Sim | Default `false` (Fase 3) |
| `seloVerificado` | Boolean | Sim | Default `false` |
| `notaMedia` | Number | Sim | Default `0` |
| `totalAvaliacoes` | Number | Sim | Default `0` |

## 2. `Cliente` (`clientes`)

Carteira isolada por manicure. Uma manicure nunca acessa clientes de outra.

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `profissionalId` | ObjectId | Sim | Ref `Profissional`, indexado |
| `nome` | String | Sim | Nome da cliente |
| `whatsapp` | String | Sim | E.164; índice composto único `{ profissionalId: 1, whatsapp: 1 }` |
| `notas` | `[{ texto, criadoEm }]` | Não | Preferências ("gel nude", "alérgica a acetona") |
| `faltas` | Number | Sim | Default `0` |
| `ultimaVisita` | Date | Não | Atualizado ao concluir agendamento |
| `totalGasto` | Number | Sim | Em reais, atualizado ao concluir |
| `consentimentoLGPD` | Object | Sim | `{ aceito: Boolean, em: Date, ip?: String }` |

## 3. `Agendamento` (`agendamentos`)

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `profissionalId` | ObjectId | Sim | Ref `Profissional` |
| `clienteId` | ObjectId | Sim | Ref `Cliente` |
| `servicoSnapshot` | Object | Sim | `{ servicoId, nome, duracaoMin, preco }` (imutável após agendar) |
| `dataHora` | Date | Sim | Início do atendimento (UTC armazenado, renderizado em `America/Belem`) |
| `dataFim` | Date | Sim | `dataHora + duracaoMin` (facilita query de sobreposição) |
| `status` | Enum | Sim | `pendente` \| `confirmado` \| `concluido` \| `cancelado` \| `falta` |
| `origem` | Enum | Sim | `link_proprio` \| `hub` \| `qr` \| `manual` |
| `tokenConfirmacao` | String | Sim | Token aleatório único (hex 32 bytes) para confirmar/cancelar sem login |
| `expiraConfirmacaoEm` | Date | Não | `+2h` (ou `+1h` se cliente tiver `faltas >= 2`) |
| `pagamento` | Object | Não | `{ metodo: 'pix'\|'dinheiro'\|'cartao', valorPago, registradoEm }` |
| `modalidade` | Enum | Sim | `espaco_proprio` \| `domicilio` (default `espaco_proprio`) |
| `enderecoDomicilio` | String | Não | Preenchido pela cliente quando `modalidade === 'domicilio'` |
| `respostasPreTriagem` | `[{ pergunta, resposta }]` | Não | Respostas rápidas de anamnese/pré-triagem |
| `sinalPix` | Object | Não | `{ valor: Number, status: 'aguardando'\|'confirmado', confirmadoEm?: Date }` |
| `lembretesEnviados` | Object | Sim | `{ confirmacao?: Date, lembrete24h?: Date, lembrete2h?: Date }` |

**Índices recomendados:**
- `{ profissionalId: 1, dataHora: 1, status: 1 }` (agenda do dia / anti-conflito)
- `{ tokenConfirmacao: 1 }` (único)
- `{ status: 1, expiraConfirmacaoEm: 1 }` (cron de expiração)
- `{ status: 1, dataHora: 1 }` (cron de lembretes 2h/24h)

## 4. `BloqueioAgenda` (`bloqueios_agenda`)

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `profissionalId` | ObjectId | Sim | Ref `Profissional` |
| `inicio` | Date | Sim | Início do bloqueio |
| `fim` | Date | Sim | Fim do bloqueio |
| `motivo` | String | Não | Ex.: "Curso de fibra", "Compromisso pessoal" |

## 5. `MensagemLog` (`mensagens_log`)

Auditoria e controle de custo de mensageria.

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `profissionalId` | ObjectId | Sim | Ref `Profissional` |
| `agendamentoId` | ObjectId | Não | Ref `Agendamento` |
| `destinoWhatsapp` | String | Sim | Número da cliente ou manicure |
| `tipo` | Enum | Sim | `confirmacao` \| `lembrete_2h` \| `lembrete_24h` \| `aviso_atraso` \| `trial` \| `avaliacao` |
| `provider` | Enum | Sim | `mock` \| `hybrid` \| `meta_cloud` |
| `conteudo` | String | Sim | Mensagem enviada |
| `status` | Enum | Sim | `pendente` \| `enviado` \| `falhou` |
| `erro` | String | Não | Detalhe técnico se falhou |
| `custoEstimado` | Number | Sim | Default `0` (monitoramento de margem) |

## 6. `ContaCliente` (`contas_cliente`)

Acesso opcional da cliente final à Área da Cliente (`/cliente`) com PIN numérico de 4 dígitos.

| Campo | Tipo | Obrigatório | Detalhes |
|---|---|---|---|
| `nome` | String | Sim | Nome da cliente |
| `whatsapp` | String | Sim | Único, E.164 (`5591...`), indexado |
| `pinHash` | String | Sim | Hash bcrypt do PIN de 4 dígitos (`select: false`) |
| `tentativasFalhas` | Number | Sim | Default `0` (trava 15 min ao atingir 5 erros) |
| `bloqueadoAte` | Date | Não | Timestamp de desbloqueio após excesso de tentativas |

## 7. `Assinatura` (`assinaturas`) e `Avaliacao` (`avaliacoes`)
- `Assinatura`: `profissionalId`, `plano`, `status`, `vencimento`, `gatewayId`, `historicoPagamentos[]`.
- `Avaliacao` (Fase 2): `agendamentoId` (único), `profissionalId`, `nota` (1–5), `comentario`, `aprovada`, `denunciada`.


## 6. Coleção `pushsubscriptions` (Web Push nativo — VAPID)
- `ownerType`: `'pro' | 'client'`
- `profissionalId` (`ObjectId`, opcional, indexado): vinculado quando `ownerType = 'pro'`
- `clienteWhatsapp` (`string`, opcional, indexado): telefone normalizado `55...` quando `ownerType = 'client'`
- `endpoint` (`string`, único): URL do push service do navegador (FCM / Apple Push / Mozilla)
- `keys`: `{ p256dh: string, auth: string }`
- `userAgent` (`string`, opcional)
- `createdAt`, `updatedAt`
- **Higienização automática:** assinaturas expiradas (`404` / `410`) são removidas automaticamente pelo `push.service.ts`.


## 7. Coleção `assinatura_pagamentos` (InfinitePay Checkout)
- `profissionalId` (`ObjectId`, ref `Profissional`, indexado)
- `orderNsu` (`string`, único): identificador único do pedido (`dondocca-<shortId>-<ts>-<rand>`)
- `valorCentavos` (`number`, padrão `1000`)
- `diasAcesso` (`number`, padrão `30`)
- `status`: `'pendente' | 'pago' | 'expirado'`
- `checkoutUrl`, `slug`, `transactionNsu`, `receiptUrl`, `captureMethod`, `pagoEm`
- Campo adicionado em `profissionais`: `assinaturaValidaAte` (`Date`, opcional) para controle dos 30 dias ativos.


## 8. Coleções `reset_codigos` (OTP 2 Etapas) e `avaliacoes` (1–5 estrelas)
- `reset_codigos`: `{ targetType: 'pro' | 'client', whatsapp, codigoHash (bcrypt), tentativas, expiresAt (TTL 10 min) }`
- `avaliacoes`: `{ agendamentoId (único), profissionalId, clienteNome, servicoNome, nota (1–5), comentario }`
- Campos adicionais: `profissionais.avisoRenovacaoEnviadoEm`, `agendamentos.avaliacaoSolicitadaEm`, `agendamentos.avaliacaoEnviada`.


## 9. Coleção `system_config` (Super Admin Sem Código) e Indicação
- `system_config` (documento singleton `chave: 'global'`): `{ precoAssinaturaCentavos, diasTrial, indicacaoAtiva, diasBonusIndicacao, suporteWhatsapp, avisoGlobalAtivo, avisoGlobalTexto }`
- Campos em `profissionais`: `indicadoPor` (`ObjectId`, ref `Profissional`), `indicacaoRecompensada` (`boolean`), `totalIndicacoesConvertidas` (`number`).
