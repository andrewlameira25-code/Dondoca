# 12 — Assinatura Mensal InfinitePay + Tour Guiado

## 1. Visão Geral (Assinatura InfinitePay)
A cobrança da assinatura mensal do **Dondocca Pro** (padrão `R$ 10,00` / `1000` centavos por 30 dias) utiliza a **API de Checkout Integrado da InfinitePay**, aceitando **Pix e Cartão de Crédito** sem mensalidade de gateway.

### Segurança (Validação Dupla)
Como o webhook da InfinitePay não envia assinatura criptográfica, o backend **nunca libera a assinatura apenas confiando no payload do webhook**. Tanto o webhook quanto a verificação manual executam obrigatoriamente uma consulta **server-to-server** em:
- `POST https://api.checkout.infinitepay.io/payment_check`

Somente quando `paid === true` o pedido é marcado como `pago` (idempotente), `statusAssinatura` muda para `'pro'`, `assinaturaValidaAte` é estendido em `+30 dias` e uma **Notificação Push** de confirmação é enviada à empreendedora.

## 2. Endpoints
- `GET /api/pro/assinatura/status` *(JWT pro)*: retorna se InfinitePay está configurado, preço em centavos, status atual, validade e últimos pagamentos.
- `POST /api/pro/assinatura/checkout` *(JWT pro)*: gera link de pagamento na InfinitePay (`order_nsu` único), registra em `assinatura_pagamentos` e devolve `{ checkoutUrl, orderNsu, valorCentavos }`.
- `POST /api/pro/assinatura/verificar` *(JWT pro)*: fallback automático no retorno do checkout (`?pagamento=retorno&order_nsu=...`) ou botão *"Já paguei"*.
- `POST /api/public/webhooks/infinitepay` *(público)*: recebe notificação da InfinitePay e confirma via `/payment_check`.

## 3. Variáveis de Ambiente (Render)
- `INFINITEPAY_HANDLE`: sua InfiniteTag (sem `@`).
- `INFINITEPAY_API_KEY`: opcional (caso utilize API Key da InfinitePay no header `X-Api-Key`).
- `ASSINATURA_PRECO_CENTAVOS`: padrão `1000` (R$ 10,00).
- `APP_PUBLIC_URL`: `https://dondocca.vercel.app`
- `API_PUBLIC_URL`: `https://dondoca.onrender.com`

## 4. Tour Guiado Interativo
Componente reutilizável `frontend/src/components/GuidedTour.tsx` (zero dependência externa, otimizado para mobile):
- **Onboarding (`/onboarding`):** `dondocca_tour_onboarding_v1` (4 passos).
- **Painel da Empreendedora (`/painel`):** `dondocca_tour_painel_v1` (5 passos).
- **Área da Cliente (`/cliente`):** `dondocca_tour_cliente_v1` (4 passos).
- Roda automaticamente na 1ª visita e pode ser reaberto a qualquer momento pelo botão **`? Tour`** no cabeçalho.
