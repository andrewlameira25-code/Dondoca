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

## 3. Como Subir o Worker no Servidor Local (Windows — Recomendado SEM Docker)

### Modo Leve (`whatsapp-worker/` — ~40 MB, zero Docker/WSL/Postgres)

**Atalho 1-clique (Windows):** dê duplo clique em **`iniciar-whatsapp-dondocca.bat`** na raiz do projeto. Ele abre automaticamente o Worker (porta `8080`, com auto-restart) e o Cloudflare Tunnel (HTTPS para o Render).

Ou manualmente na pasta `whatsapp-worker/`:
```powershell
cd whatsapp-worker
copy .env.example .env
# Edite o arquivo .env e defina uma EVOLUTION_API_KEY forte
npm install
npm start
```
Teste local: abra `http://localhost:8080` no navegador (deve retornar `{"status":"ok","service":"dondocca-whatsapp-worker","engine":"baileys-node-native"}`).

*(Alternativa com Docker para VPS Linux: existe também `infra/evolution/docker-compose.yml` com Evolution API v2 + Postgres + Redis.)*

### Expor para o Render com URL Fixa Grátis (Ngrok — Recomendado no Beta sem domínio próprio)
1. Crie conta grátis em `dashboard.ngrok.com`, copie seu Authtoken e crie 1 **Static Domain** gratuito (ex.: `seu-nome.ngrok-free.app`).
2. Rode 1 vez no PowerShell:
   ```powershell
   winget install -e --id Ngrok.Ngrok
   ngrok config add-authtoken <SEU_AUTHTOKEN>
   ```
3. Adicione `NGROK_DOMAIN=seu-nome.ngrok-free.app` no arquivo `whatsapp-worker/.env`.
4. Configure no Render **1 única vez**: `EVOLUTION_API_URL=https://seu-nome.ngrok-free.app`.
5. Dê duplo clique em **`iniciar-whatsapp-dondocca.bat`** — ele sobe o Worker e o Ngrok na URL fixa automaticamente!

### Alternativa: Expor com Cloudflare Tunnel (HTTPS Grátis)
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


## 8. Execução em Segundo Plano no Windows (Modo Invisível)
Para manter o WhatsApp Worker (`porta 8080`) e o Tunnel Ngrok fixo rodando **sem janelas pretas abertas na barra de tarefas**:
- **Iniciar oculto:** dê duplo clique em `iniciar-whatsapp-segundo-plano.vbs` (chama `whatsapp-worker/scripts/start-background.ps1` com `-WindowStyle Hidden`).
- **Ver status e logs:** execute `status-whatsapp-dondocca.bat` (mostra se Worker e Ngrok estão `ONLINE` e as últimas 15 linhas de `whatsapp-worker/logs/worker.log`).
- **Parar processos:** execute `parar-whatsapp-dondocca.bat` (encerra Worker loop, processo da porta `8080` e Ngrok/Cloudflared com segurança).
- **Subir automaticamente ao ligar o PC (opcional):** execute `ativar-inicio-automatico-windows.bat` para criar o atalho em `Startup` do Windows.
- **Proteções:** evita abrir instâncias duplicadas caso a porta `8080` ou o `ngrok` já estejam ativos; reinicia o Worker automaticamente em 5s em caso de queda.

## 9. Motor Baileys v7 (`@whiskeysockets/baileys ^7.2.0`)
- Atualizado para `v7.2.0` com `makeCacheableSignalKeyStore` para suporte completo ao protocolo **LID** do WhatsApp Multi-Device (`lid-mapping`, `device-list`, `tctoken`), eliminando erros `bad-request` em instâncias recém-conectadas.
- Caso uma sessão antiga retorne erro `400 / bad-request`, o worker devolve mensagem orientando a empreendedora a clicar em **Desconectar** e ler o QR Code novamente para renovar as chaves no formato v7.
