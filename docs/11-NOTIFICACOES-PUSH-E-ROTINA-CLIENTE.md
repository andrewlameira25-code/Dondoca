
# 11 — Notificações Push (Web Push VAPID) e Rotina da Cliente (`/cliente`)

> Especificação aprovada pelo Gerente do Projeto (Andrew). Custo **R$ 0** usando W3C Web Push (VAPID) + Service Worker PWA (`frontend/public/sw.js`).

## 1. Arquitetura Web Push (Custo R$ 0)

- **Backend:** `web-push` com par de chaves VAPID (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` no Render).
- **Banco (`push_subscriptions`):** Armazena `{ endpoint, keys: { p256dh, auth }, ownerType: 'pro' | 'client', profissionalId?, clientWhatsapp? }`. Subscriptions inválidas (`404`/`410`) são removidas automaticamente.
- **Service Worker (`frontend/public/sw.js`):** Recebe eventos `push` mesmo com o navegador fechado e abre a URL de destino ao tocar na notificação (`/painel`, `/cliente` ou `/agendamento/:token`).
- **Banner Persistente (`NotificationPromptBanner`):** Sempre que a empreendedora (`/painel`) ou a cliente (`/cliente`, `/agendamento/:token`) entra e `Notification.permission !== 'granted'`, exibe o convite para ativar notificações no celular.

### Gatilhos de Push Ativos
- **Para a Empreendedora:**
  - Novo agendamento recebido em `/m/:slug`
  - Cliente confirmou horário pelo link
  - Cliente cancelou horário pelo link
- **Para a Cliente:**
  - Horário confirmado (pela cliente ou pela empreendedora)
  - Sinal Pix confirmado pela empreendedora
  - Lembrete **2h antes** (em paralelo ao WhatsApp)
  - Cancelamento pela empreendedora

## 2. PIN Escolhido pela Cliente no Agendamento + Rotina `/cliente`

- No modal de agendamento (`/m/:slug`), se a cliente ainda não estiver logada em `/cliente`, ela **escolhe sua própria senha numérica de 4 dígitos** junto com Nome e WhatsApp.
- No backend (`POST /api/public/m/:slug/agendamentos`):
  - Se não existir `ContaCliente` para o WhatsApp, cria automaticamente com o PIN escolhido pela cliente e devolve `clientToken` (já logando a cliente automaticamente).
  - Se já existir `ContaCliente`, **preserva o PIN anterior** (segurança contra terceiros).
- A tela `/agendamento/:token` e a mensagem de WhatsApp passam a direcionar a cliente para **`https://dondocca.vercel.app/cliente`** para criar o hábito de consultar seus horários e espaços lá.

## 3. Como Gerar as Chaves VAPID para o Render (1 comando)

Na pasta `backend/`:
```powershell
npx web-push generate-vapid-keys
```
Cole `Public Key` em `VAPID_PUBLIC_KEY`, `Private Key` em `VAPID_PRIVATE_KEY` e `mailto:suporte@dondocca.com.br` em `VAPID_SUBJECT` no Render.


## 6. Push Automático de Instalação do PWA + Banner 1 Toque
- Na primeira inscrição Push de um novo aparelho (`isNew === true`) que ainda não esteja em modo instalado (`standalone === false`), o backend dispara 1 notificação Push de boas-vindas convidando a instalar o App Dondocca:
  - Empreendedora: abre `/painel?instalar=1`
  - Cliente: abre `/cliente?instalar=1`
- No frontend, `PwaInstallBanner.tsx` captura globalmente `beforeinstallprompt` (Android) para instalação em **1 toque** e exibe guia visual para Safari iOS, desaparecendo automaticamente quando aberto como PWA instalado (`display-mode: standalone`).
- Ícones PNG `icon-192.png` e `icon-512.png` servidos em `frontend/public/` + listener `fetch` no `sw.js` garantindo 100% de compatibilidade com os critérios de instalabilidade do Chrome.


## 7. Pacote de 7 Notificações Push de Alto Impacto (Retenção & Receita)
1. **Resumo Matinal (`07:30` — Empreendedora):** total de atendimentos do dia, previsão em reais e 1º horário.
2. **Próxima Cliente em 15 min (cron `2 min` — Empreendedora):** alerta antes da cliente chegar (`lembretesEnviados.avisoPro15m`).
3. **Último Chamado 30 min antes de expirar (cron `2 min` — Cliente):** evita cancelamento por esquecimento (`lembretesEnviados.ultimoChamado30m`).
4. **Resgate Automático de Cliente Sumida (`10:30` — Cliente):** 25–45 dias sem voltar e sem agendamento futuro, levando direto para `/m/:slug` (`ultimoResgateEnviadoEm` com trava de 30 dias).
5. **Fechamento do Caixa (`20:00` — Empreendedora):** avisa somente se houver atendimentos de hoje ainda abertos.
6. **Nova Avaliação 1–5★ Recebida (imediato — Empreendedora):** mostra nota e trecho do comentário.
7. **Vaga Relâmpago (imediato — Empreendedora):** ao cancelar horário de **hoje**, leva direto para `/painel/divulgar` para postar nos Status.
