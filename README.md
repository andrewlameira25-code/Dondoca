# Dondocca — Agenda para Empreendedoras Autônomas (SaaS Multi-Inquilino)

> "Cada empreendedora do bairro com sua própria página, sua própria agenda, sinal Pix direto e WhatsApp lembrando a cliente sozinho. Por R$ 10 por mês."

## Visão Geral

**Dondocca** é um SaaS multi-inquilino *mobile-first* (PWA) focado em pequenas empreendedoras autônomas de beleza e bem-estar (**9 categorias:** Manicure, Cabelo, Trancista, Estética, Massoterapia, Sobrancelha & Cílios, Maquiagem, Depilação e Outros). O sistema oferece página pública própria (`/m/:slug`), agendamento sem login para clientes finais, área opcional da cliente (`/cliente` com PIN de 4 dígitos), sinal Pix direto (zero comissão), automação de confirmação/lembretes via WhatsApp (inclusive **WhatsApp próprio por profissional via Evolution API / Baileys**) e carteira de clientes isolada por profissional.

## Estrutura do Repositório

```text
Dondoca/
├── docs/                  # Documentação técnica e de produto (pronta para análise por IA/devs)
│   ├── 01-VISAO-E-REQUISITOS.md
│   ├── 02-ARQUITETURA-E-STACK.md
│   ├── 03-MODELO-DE-DADOS.md
│   ├── 04-API-E-CONTRATOS.md
│   ├── 05-ROADMAP-E-ENTREGAS.md
│   ├── 06-DEPLOY-BETA.md
│   ├── 07-EXPANSAO-MULTI-CATEGORIAS.md
│   ├── 08-AREA-DO-CLIENTE.md
│   ├── 09-PAINEL-ADMIN.md
│   └── 10-WHATSAPP-EVOLUTION-MULTI-INSTANCIA.md
├── whatsapp-worker/       # Micro-worker Node.js + Baileys (SEM Docker, ~40 MB, 1 Zap por empreendedora)
├── infra/evolution/       # Opção Docker Compose da Evolution API v2 (para VPS com Docker)
├── backend/               # API Node.js + Express + TypeScript + Mongoose
└── frontend/              # PWA React 18 + Vite 5 + TypeScript + Tailwind CSS
```

## Como Rodar Localmente

### Modo Rápido (Backend + Frontend juntos)
Na raiz do projeto:
```bash
npm run dev
```
- **App (Frontend):** http://localhost:5173
- **API (Health):** http://localhost:4000/api/health

### Separado (opcional)
#### Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

#### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Documentação Completa

Consulte a pasta [`docs/`](./docs/01-VISAO-E-REQUISITOS.md) para requisitos, decisões arquiteturais, modelagem Mongoose, contratos de API, guia de deploy Beta e setup da Evolution API multi-instância.
