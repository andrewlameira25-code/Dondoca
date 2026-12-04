# 10 — WhatsApp Próprio por Empreendedora (Evolution API / Baileys)

> Especificação e guia operacional do modo multi-instância exclusivo da **Dondocca**: cada empreendedora conecta seu próprio WhatsApp via QR Code ou código de 8 dígitos dentro de `/painel/whatsapp`, com custo **R$ 0/mensagem** usando **Evolution API (Baileys)**.

---

## 1. Arquitetura Multi-Instância

```text
Painel (/painel/whatsapp) ou Cron (2h/24h/expiração)
                    │
                    ▼
        Dondocca Backend (Render)
     WHATSAPP_PROVIDER = "evolution"
                    │  (HTTPS via Cloudflare Tunnel)
                    ▼
     Evolution API v2 (Baileys — Docker)
       ├── dondocca_<profissionalId_A>  (WhatsApp da Ana)
       ├── dondocca_<profissionalId_B>  (WhatsApp da Carla)
       └── dondocca_fallback (opcional) (Chip reserva Dondocca)
```

### Garantias de Segurança e Isolamento
- O nome da instância é **sempre derivado do JWT** (`dondocca_${req.tenantId}`), nunca aceito do frontend.
- Uma empreendedora **nunca** consegue visualizar, enviar mensagem ou desconectar o WhatsApp de outra.
- Todos os disparos (incluindo testes e falhas) são gravados em `MensagemLog` (`provider: 'evolution'`, `custoEstimado: 0`).
- **Fallback opcional:** se `EVOLUTION_FALLBACK_INSTANCE` estiver preenchida no Render, profissionais que ainda não conectaram o próprio número podem usar a instância reserva automaticamente. Se ficar vazia, apenas profissionais conectadas disparam mensagens.

---

## 2. Variáveis de Ambiente no Backend (Render)

| Variável | Exemplo | Obrigatória |
|---|---|---|
| `WHATSAPP_PROVIDER` | `evolution` | Sim |
| `EVOLUTION_API_URL` | `https://zap.seudominio.com` | Sim |
| `EVOLUTION_API_KEY` | `mesma-chave-do-docker-compose` | Sim |
| `EVOLUTION_FALLBACK_INSTANCE` | *(vazio ou `dondoca`)* | Não |

---

## 3. Como Subir a Evolution API no Servidor Local (Windows)

### Passo 1 — Instalar Docker Desktop (se ainda não tiver)
No PowerShell (como Administrador):
```powershell
winget install -e --id Docker.DockerDesktop
```
Reinicie o PC se solicitado e abra o **Docker Desktop** até ficar verde (*Engine running*).

### Passo 2 — Subir o container da Evolution API
Na pasta `infra/evolution/` do repositório:
```powershell
cd infra\evolution
copy .env.example .env
# Edite o arquivo .env e defina uma EVOLUTION_API_KEY forte
docker compose up -d
```
Teste local: abra `http://localhost:8080` no navegador (deve retornar JSON de boas-vindas da Evolution API).

### Passo 3 — Expor para o Render com Cloudflare Tunnel (HTTPS Grátis)
No PowerShell:
```powershell
winget install -e --id Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:8080
```
- Para testes imediatos, o `cloudflared` gera uma URL `https://xxxx.trycloudflare.com` — cole ela em `EVOLUTION_API_URL` no Render.
- Para produção contínua (Beta Oficial), crie um **Tunnel nomeado fixo** no painel gratuito da Cloudflare (*Zero Trust → Networks → Tunnels*) apontando um subdomínio seu (ex.: `https://zap.dondocca.com.br`) para `http://localhost:8080`.

---

## 4. Como a Empreendedora Conecta no App (`/painel/whatsapp`)

1. Acessa `/painel` e clica em **Meu Zap** (`/painel/whatsapp`).
2. Escolhe uma das 2 opções:
   - **QR Code:** ideal no computador ou com 2 celulares (*WhatsApp → Aparelhos conectados → Conectar aparelho*).
   - **Código de 8 dígitos (1 celular):** digita o próprio WhatsApp com DDD, copia o código gerado e cola em *WhatsApp → Aparelhos conectados → Conectar com número de telefone*.
3. A tela detecta a conexão automaticamente a cada 5 segundos e libera o botão **Enviar teste**.

---

## 5. Rotas da API (`/api/pro/whatsapp/*` — JWT `pro`)

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/pro/whatsapp/status` | Sincroniza estado real na Evolution API e retorna últimos 10 `MensagemLog`. |
| `POST` | `/api/pro/whatsapp/connect` | Cria/conecta instância `dondocca_<tenantId>` retornando `qrCodeBase64` e/ou `pairingCode`. |
| `POST` | `/api/pro/whatsapp/disconnect` | Faz logout da instância e atualiza status para `desconectado`. |
| `POST` | `/api/pro/whatsapp/test` | Envia mensagem de teste para o WhatsApp da própria profissional. |
