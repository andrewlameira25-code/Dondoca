# 06 — Guia de Deploy Beta (Render + Vercel + WhatsApp)

> Tempo estimado: ~10 minutos. Custo inicial: **R$ 0** (planos gratuitos).

---

## 1. Preparação no MongoDB Atlas (1 min)

1. No painel do MongoDB Atlas → **Network Access** → clique em **Add IP Address** → **Allow Access from Anywhere (`0.0.0.0/0`)** para o Render conseguir conectar.
2. *(Segurança recomendada)* Em **Database Access**, rotacione a senha do usuário `dondoca584_db_user` antes de divulgar para clientes reais.

---

## 2. Subir o Backend no Render (4 min)

1. Acesse [render.com](https://render.com) → **New +** → **Blueprint** (ou **Web Service**) e selecione o repositório `andrewlameira25-code/Dondoca`.
   - O arquivo [`render.yaml`](../render.yaml) na raiz já preenche:
     - **Root Directory:** `backend`
     - **Build Command:** `npm install --include=dev && npm run build`
     - **Start Command:** `npm start`
     - **Health Check:** `/api/health`
2. Configure as variáveis de ambiente:
   - `NODE_ENV` = `production`
   - `APP_TIMEZONE` = `America/Belem`
   - `MONGODB_URI` = sua string `mongodb+srv://...` do Atlas
   - `JWT_SECRET` = chave aleatória forte (32+ chars)
   - `ADMIN_PASSWORD` = senha mestra forte para acessar `https://dondocca.vercel.app/admin`
   - `CORS_ORIGIN` = URL da Vercel (ex.: `https://dondocca.vercel.app`) — *pode colocar `*` no 1º minuto e trocar pela URL exata logo após o passo 3*
   - `WHATSAPP_PROVIDER` = `mock` (para testes iniciais) ou `hybrid` (quando ligar seu worker G4)
3. Após concluir o deploy, abra `https://<seu-servico>.onrender.com/api/health` e confirme `"database": "connected"`.

---

## 3. Subir o Frontend na Vercel (3 min)

1. Acesse [vercel.com](https://vercel.com) → **Add New Project** → importe `andrewlameira25-code/Dondoca`.
2. Em **Root Directory**, selecione **`frontend`**.
   - Framework Preset: `Vite` (detectado automaticamente).
   - O arquivo [`frontend/vercel.json`](../frontend/vercel.json) já garante que rotas como `/m/ana-unhas`, `/painel` e `/agendamento/:token` nunca deem erro `404`.
3. Em **Environment Variables**, adicione:
   - `VITE_API_URL` = `https://<seu-servico>.onrender.com/api`
4. Clique em **Deploy**.
5. Volte no Render e atualize `CORS_ORIGIN` com a URL exata da Vercel (ex.: `https://dondocca.vercel.app`).

---

## 4. Manter o Render Free Acordado (Obrigatório para Crons de Lembrete)

No plano gratuito do Render, o serviço hiberna após 15 minutos sem tráfego — o que pausa os crons de lembrete 2h antes e expiração de pendentes.
- Crie um monitor gratuito no **UptimeRobot** ou **cron-job.org** chamando `GET https://<seu-servico>.onrender.com/api/health` a cada **10 minutos**.

---

## 5. Conectar o WhatsApp no Beta (Evolution API Multi-Instância)

Para cada empreendedora conectar o próprio WhatsApp via QR Code ou código de 8 dígitos em `/painel/whatsapp` (custo R$ 0/msg), siga o guia completo em [`docs/10-WHATSAPP-EVOLUTION-MULTI-INSTANCIA.md`](./10-WHATSAPP-EVOLUTION-MULTI-INSTANCIA.md) e configure no Render:
- `WHATSAPP_PROVIDER` = `evolution`
- `EVOLUTION_API_URL` = URL HTTPS do seu Cloudflare Tunnel apontando para a Evolution API
- `EVOLUTION_API_KEY` = mesma chave definida no `infra/evolution/.env`

*(Alternativamente, o sistema continua suportando `hybrid` e `meta_cloud` sem alteração de código.)*


## 5. Notificações Push Nativas (Web Push + VAPID)
Para ativar notificações push nativas no celular da empreendedora e da cliente (custo R$ 0), gere o par de chaves VAPID uma única vez:

```bash
npx web-push generate-vapid-keys
```

Configure no **Render** (Environment Variables do serviço `dondoca`):
- `VAPID_PUBLIC_KEY` = Public Key gerada
- `VAPID_PRIVATE_KEY` = Private Key gerada
- `VAPID_SUBJECT` = `mailto:suporte@dondocca.app` (ou e-mail administrativo)


## 6. Cobrança de Assinatura via InfinitePay (Opcional / Recomendado)
No **Render** (Environment Variables do serviço `dondoca`), adicione:
- `INFINITEPAY_HANDLE` = sua InfiniteTag (sem `@`)
- `INFINITEPAY_API_KEY` = *(opcional, apenas se utilizar recursos avançados com `X-Api-Key`)*
- `ASSINATURA_PRECO_CENTAVOS` = `1000` *(R$ 10,00)*
- `APP_PUBLIC_URL` = `https://dondocca.vercel.app`
- `API_PUBLIC_URL` = `https://dondoca.onrender.com`
