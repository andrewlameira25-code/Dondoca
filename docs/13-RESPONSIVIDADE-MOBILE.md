# 13 — Padrões de Responsividade Mobile (Telas Pequenas 320px–375px)

> Documento de referência para manter todas as telas do Dondocca funcionais, legíveis e sem sobreposição em smartphones compactos (ex.: 320px–375px de largura).

---

## 1. Regras Globais de Layout

1. **Prevenção de Overflow Horizontal (`frontend/src/index.css`)**:
   - `html, body` possuem `overflow-x: clip; max-width: 100%;` dentro de `@layer base` para impedir rolagem lateral acidental mantendo `position: sticky` funcional nos cabeçalhos.
2. **Cabeçalhos (`<header>`)**:
   - O bloco esquerdo (logo + título/subtítulo) **sempre** deve usar `min-w-0 flex-1` com `truncate` nos textos dinâmicos (nome, saudação, slug).
   - O grupo de botões à direita **sempre** deve usar `shrink-0` e ocultar rótulos de texto em telas `< sm` (`<span className="hidden sm:inline">...</span>`), mantendo `aria-label` e `title` acessíveis e padding compacto (`p-1.5` ou `p-2` no mobile).
   - Quando houver links secundários importantes (ex.: `/m/:slug` e `Ver página` no `/painel`), eles ficam em uma **linha dedicada** abaixo do título no mobile (`border-t` sutil em `< sm`), usando um único elemento no DOM (`data-tour="painel-link"`) para preservar o `GuidedTour`.
3. **Grids em Telas Estreitas (`320px`)**:
   - Evitar `grid-cols-4` ou `grid-cols-3` fixos quando os itens contêm datas (`<input type="date">`), horários longos ou nomes de paletas: usar `grid-cols-2 sm:grid-cols-3` ou `grid-cols-3 sm:grid-cols-4`.
4. **Sobreposição de Elementos Fixos**:
   - O popover do `GuidedTour` (`frontend/src/components/GuidedTour.tsx`) usa `bottom-20 sm:bottom-4` para não colidir com a barra de navegação inferior fixa no mobile (`/painel` e `/cliente`).

---

## 2. Correções Aplicadas por Tela

| Rota / Arquivo | Problema Corrigido |
|---|---|
| Global (`index.css`, `GuidedTour.tsx`) | `overflow-x: clip` global e posicionamento `bottom-20 sm:bottom-4` do tour guiado. |
| `/painel` (`PainelPage.tsx`) | Header reorganizado em 2 linhas no mobile (saudação + 6 ícones compactos na linha 1; `/m/slug` + `Ver página` sem sobreposição na linha 2). |
| `/painel` (`BloqueiosView.tsx`, `CaixaDoDiaCard.tsx`) | Grid de Data/Das/Até alterado para `grid-cols-2 sm:grid-cols-3` (`col-span-2 sm:col-span-1` na Data); resumo financeiro com `flex-wrap` e `min-w-0`. |
| `/onboarding` (`OnboardingPage.tsx`) | Header com `min-w-0` + botões compactos no mobile; seletores de pausa e prazo de cancelamento ajustados para `grid-cols-2 sm:grid-cols-4`. |
| `/painel/pagina` (`SalesPageBuilder.tsx`) | Header com `min-w-0` e `truncate`; seletor de paleta de cor ajustado para `grid-cols-2 sm:grid-cols-3`. |
| `/painel/whatsapp` (`WhatsappConexaoPage.tsx`) | Header com `min-w-0` e botões `Voltar` / `Atualizar` em modo ícone no mobile. |
| `/m/:slug` (`PublicProfilePage.tsx`) | **Bug do `0` nos preços corrigido:** `{Boolean(servico.sinalPixValor && servico.sinalPixValor > 0 && profile.temChavePix)}` nos cards e no modal (antes `0 && ...` renderizava `0` colado no preço `R$ 50,000`). Cabeçalho da seção `Serviços` com `flex-wrap`; grade de horários `grid-cols-3 sm:grid-cols-4`. |
| `/cliente` (`ClienteAreaPage.tsx`) | Header com `min-w-0` + botões `Tour` e `Suporte` compactos no mobile. |
| `/agendamento/:token` (`BookingTokenPage.tsx`) | Grade de horários de reagendamento ajustada para `grid-cols-3 sm:grid-cols-4`. |
| `/` (`LandingPage.tsx`) | Header compacto no mobile (`Dondocca` `text-base`, CTAs `px-2.5 py-1.5`, link `Meus horários` em `sm:inline-block` mantendo acesso via footer no mobile). |
| `/admin` (`AdminPage.tsx`) | Header com `min-w-0` e botões `Atualizar` / `Sair` compactos no mobile. |
