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

## 4. Conectar o WhatsApp no Beta (Worker Híbrido G4)

Quando quiser disparar mensagens reais no Beta (custo R$ 0):
1. No seu worker híbrido (mesma base do G4), crie uma instância/sessão `clientId: "dondoca"` vinculada ao número oficial da plataforma.
2. No Render, configure:
   - `WHATSAPP_PROVIDER` = `hybrid`
   - `WHATSAPP_HYBRID_URL` = URL do endpoint `POST` do seu worker
   - `WHATSAPP_HYBRID_TOKEN` = token Bearer de autenticação do worker
3. Quando escalar acima de 20–50 manicures, basta trocar para `WHATSAPP_PROVIDER=meta_cloud` e preencher `META_WA_TOKEN` + `META_WA_PHONE_ID` — **zero alteração de código**.
