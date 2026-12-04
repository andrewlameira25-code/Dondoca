# Dondocca — Agenda da Manicure (SaaS Multi-Inquilino)

> "Cada manicure do bairro com sua própria página, sua própria agenda e seu WhatsApp lembrando a cliente sozinha. Por R$ 10 por mês."

## Visão Geral

**Dondocca (Agenda da Manicure)** é um SaaS multi-inquilino *mobile-first* (PWA) focado em manicures autônomas de bairro. O sistema oferece página pública própria (`/m/:slug`), agendamento sem login para clientes finais, automação de confirmação/lembretes via WhatsApp e carteira de clientes isolada por profissional.

## Estrutura do Repositório

```text
Dondoca/
├── docs/                  # Documentação técnica e de produto (pronta para análise por IA/devs)
│   ├── 01-VISAO-E-REQUISITOS.md
│   ├── 02-ARQUITETURA-E-STACK.md
│   ├── 03-MODELO-DE-DADOS.md
│   ├── 04-API-E-CONTRATOS.md
│   └── 05-ROADMAP-E-ENTREGAS.md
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

Consulte a pasta [`docs/`](./docs/01-VISAO-E-REQUISITOS.md) para requisitos, decisões arquiteturais, modelagem Mongoose, contratos de API e status das entregas.
