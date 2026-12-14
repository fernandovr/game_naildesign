# TODO — Estúdio Mágico de Unhas (Jogo Infantil de Nail Design em Canvas, PT-BR)

## Regras do Projeto
- [x] Funcionar **100% offline** em navegador via arquivo HTML (`file://`) — sem CDN, sem fontes externas, sem `fetch()`, sem `<script type="module">`.
- [x] Sem PHP e sem banco de dados (persistência local segura via `localStorage` com fallback em memória).
- [x] **Zero `alert()`, `confirm()` ou `prompt()`** — apenas modais e toasts visuais integrados ao layout.

---

## Etapas de Desenvolvimento

### Etapa 1 — Planejamento e Estrutura
- [x] Inspecionar referências da pasta `referencias/` e pesquisar formatos de unhas em PT-BR.
- [x] Criar `TODO.md` inicial para acompanhar todas as etapas.

### Etapa 2 — Interface Base Offline (`index.html` e `css/styles.css`)
- [x] Criar `index.html` em Português Brasileiro (`pt-BR`) com palco Canvas, barras de visão (`Mão Aberta`, `Zoom no Dedo`, `Mão Fechada`), seletor dos 5 dedos (`Dedão`, `Indicador`, `Médio`, `Anelar`, `Mindinho`), 8 abas de ferramentas e modais visuais customizados.
- [x] Criar `css/styles.css` com tema lúdico infantil pastel/encantado, botões grandes, responsividade e zero dependências externas.

### Etapa 3 — Áudio, Geometria Vetorial e Estado (`js/audio.js`, `js/shapes.js`, `js/state.js`)
- [x] Criar `js/audio.js` com efeitos sonoros sintetizados via Web Audio API.
- [x] Criar `js/shapes.js` com 11 formatos de unhas (Natural, Redonda, Quadrada, Squoval, Oval, Amendoada, Bailarina, Stiletto, Pico de Montanha, Batom, Leque/Flare), 4 comprimentos, 6 máscaras de francesinha e 13+ formas base de adesivos + suporte a formato desenhado livremente.
- [x] Criar `js/state.js` com estado independente para cada um dos 5 dedos, cores neutras/pastéis/vibrantes/metálicas, degradês de 2 a 5 cores, estampas prontas (incluindo Vaquinha estilo `image.webp`), adesivos prontos, histórico Undo/Redo e armazenamento seguro.

### Etapa 4 — Renderização Vetorial de Unhas e Mãos (`js/nailRenderer.js`, `js/handRenderer.js`)
- [x] Criar `js/nailRenderer.js` com cache offscreen de alta resolução por unha, recorte exato no formato da unha, camadas de cor/degradê, estampa, francesinha, pincéis/glitter, adesivos e acabamentos (Brilhante, Fosco, Perolado) + brilhos animados.
- [x] Criar `js/handRenderer.js` com ilustração vetorial cel-shaded de alta qualidade para as 3 visões:
  - `open`: Mão Aberta com os 5 dedos clicáveis (incluindo o Dedão).
  - `zoom`: Close-up detalhado do dedo selecionado (inclusive o Dedão) para pintura e adesivos.
  - `closed`: Mão Fechada estilo `referencias/image.webp` e `female-hand...jpg` exibindo todas as 5 unhas decoradas.

### Etapa 5 — Estúdios Criativos (`js/patternStudio.js`, `js/stickerStudio.js`)
- [x] Criar `js/patternStudio.js` — Estúdio Criador de Estampas (patterns) com repetição contínua (*seamless*), fundo colorido ou transparente, pincel, poá, manchas de vaquinha, listras/xadrez, carimbos e preview 2x2 ao vivo.
- [x] Criar `js/stickerStudio.js` — Estúdio Criador de Adesivos com formatos prontos OU desenho do próprio formato (com simetria espelhada opcional), cores/degradê/texturas/estampas, bordas e efeito glitter / strass 3D.

### Etapa 6 — Interatividade, Galeria e Polimento (`js/ui.js`, `js/main.js`)
- [x] Criar `js/ui.js` para renderizar e gerenciar todas as abas, controles, seleção de adesivos, Ideia Surpresa, Álbum do Salão, Foto Polaroid PNG e modais/toasts visuais.
- [x] Criar `js/main.js` para unificar eventos `PointerEvents` no Canvas (pintar, aplicar cores/estampas, arrastar/girar/escalar adesivos, alternar dedos/visões) e loop 60fps.

### Etapa 7 — Verificação e Testes
- [x] Auditar ausência de `alert(`, `confirm(`, `prompt(`, links externos e APIs bloqueadas em `file://`.
- [x] Validar sintaxe de todos os scripts JS (`node --check`).
- [x] Testar visualmente no navegador todas as visões (`Mão Aberta`, `Zoom no Dedo` incluindo `Dedão`, `Mão Fechada`), formatos de unha, cores neutras, degradês 2+ cores, Estúdio de Estampas, pincéis glitter e Estúdio de Adesivos.

### Etapa 8 — Redesenho Anatômico Vetorial Realista das Mãos e Remoção de Anéis
- [x] Remover completamente anéis e pulseira da UI (`index.html`, `js/ui.js`), do estado padrão (`js/state.js`) e do renderizador (`js/handRenderer.js`).
- [x] Enriquecer paletas de pele em `js/state.js` com `deepShadow` e `blush` para cel-shading vetorial realista.
- [x] Redesenhar `renderOpenHand` em `js/handRenderer.js` com silhueta contínua única (sem costura separando dedos da palma), dedão orgânico em curva em S e encaixe anatômico das unhas (`~75%` da largura da falange + prega de cutícula).
- [x] Redesenhar `renderClosedHand` em `js/handRenderer.js` fiel às referências (`image.webp` e `female-hand...jpg`), sem balão vazio acima do indicador e sem cortes retos, com os 4 dedos fletidos formando a borda direita escalonada da mão e o dedão nascendo do monte tenar.
- [x] Atualizar `renderZoomFinger` com contorno anatômico suave e prega de cutícula realista.
- [x] Revalidar sintaxe, auditar offline e inspecionar visualmente novas screenshots no navegador.

### Etapa 9 — Reestruturação Anatômica Realista da Mão Fechada (`renderClosedHand`)
- [x] Eliminar o domo convexo acima do indicador, criando o recorte anatômico real entre dedão e indicador (ponte purlicue + dorso inclinado).
- [x] Construir silhueta externa unificada da mão fechada integrada aos arcos das articulações dos 4 dedos e borda hipotenar até o pulso inclinado.
- [x] Encostar e integrar os 4 dedos dobrados sem vãos de palma nem contornos traseiros de "feijão flutuante", com cel-shading profundo na cova da palma e pregas anatômicas.
- [x] Validar sintaxe, auditar offline e inspecionar screenshots finais da Mão Fechada comparadas às referências.

### Etapa 10 — Consistência do Álbum e Acessibilidade
- [x] Remover atributos `aria-labelledby` duplicados nos painéis de ferramentas.
- [x] Gerar miniaturas compactas em JPEG sempre com a composição das duas mãos, independentemente da visão ativa.
- [x] Manter a exportação da Foto em PNG na resolução original.
- [x] Ao abrir uma criação salva, retornar à visão das duas mãos.
- [x] Validar sintaxe dos nove scripts, IDs e atributos HTML, edição independente/sincronizada, cópia completa e histórico Undo/Redo.

### Etapa 11 — Redesign do Estúdio de Estampas
- [x] Reorganizar o estúdio em uma área de desenho, ferramentas visuais, ajustes claros e prévias lado a lado.
- [x] Unificar o bloco de 160×160 usado na prévia de repetição, na prévia da unha e no arquivo PNG salvo.
- [x] Renderizar a prévia da unha com a mesma rotina de repetição, escala e rotação usada pelo renderizador real.
- [x] Reduzir o tamanho inicial da estampa na unha e permitir ajuste ao vivo antes de salvar.
- [x] Reorganizar a escolha de fundo, cor, tamanho do traço, padrões rápidos e nome.
- [x] Validar sintaxe dos scripts, IDs HTML, referências dos controles e integridade do CSS.

### Etapa 12 — Redesign e Correção do Criador de Degradê
- [x] Reorganizar a categoria em prévia ao vivo na unha, edição das cores, direção e combinações prontas.
- [x] Exibir cada stop com seletor de cor, slider de posição e percentual legível.
- [x] Adicionar novas cores no maior intervalo livre, com cor intermediária calculada, mantendo o limite de 2 a 5 cores.
- [x] Fazer cores, posições e direções atualizarem a unha em tempo real e respeitarem a opção de aplicar nas cinco unhas.
- [x] Compartilhar a mesma rotina de Canvas entre a renderização real da unha e sua prévia no editor.
- [x] Corrigir a substituição prematura do objeto de degradê durante a edição contínua dos sliders.
- [x] Validar sintaxe dos scripts, estrutura HTML/CSS, mudanças consecutivas de cor/posição, adição de cores e aplicação nas cinco unhas.


### Etapa 13 — Editor de Degradê por Mapa e Coleção
- [x] Substituir sliders individuais por uma faixa horizontal única com marcadores arrastáveis diretamente no mapa de cores.
- [x] Manter a identidade e a ordem de cada cor, impedindo que os marcadores se cruzem durante o ajuste.
- [x] Separar a direção aplicada à unha (vertical, horizontal, diagonal ou redonda) do mapa horizontal de cores.
- [x] Permitir salvar degradês nomeados, persistir a coleção localmente, aplicar novamente e excluir itens salvos.
- [x] Preservar o uso das combinações prontas e a aplicação em uma ou nas cinco unhas.


### Etapa 14 — Editor de Degradê com Pontos Reordenáveis
- [x] Usar uma única faixa de degradê, removendo a faixa duplicada na área de prévia.
- [x] Permitir adicionar pontos tocando diretamente na faixa, com cor inicial interpolada da posição clicada.
- [x] Permitir arrastar os pontos uns sobre os outros e trocar sua ordem sem perder a identidade de cada cor.
- [x] Oferecer edição da cor e posição exata do ponto selecionado.
- [x] Remover o limite artificial de cinco cores, com suporte a 20 ou mais pontos.
- [x] Normalizar posições duplicadas para evitar mapeamentos coincidentes e atualizar o mesmo mapa nas cinco unhas.
- [x] Manter as quatro direções da unha independentes da faixa horizontal.


### Etapa 15 — Editor de Degradê Personalizado e Pontos Reordenáveis
- [x] Remover a visualização duplicada da faixa e manter um único mapa como editor principal.
- [x] Permitir adicionar pontos clicando diretamente na posição desejada do mapa, com cor interpolada.
- [x] Permitir arrastar os pontos através de outros e mudar sua ordem sem perder a identidade de cada cor.
- [x] Adicionar painel de edição do ponto selecionado com cor, posição numérica e remoção.
- [x] Remover o limite fixo de cinco cores, suportando 20 ou mais pontos.
- [x] Evitar posições duplicadas e preservar todos os pontos no renderizador Canvas.
- [x] Garantir que o mesmo mapa seja aplicado nas cinco unhas quando essa opção estiver ativa.


### Etapa 16 — Correção da Orientação das Mãos e Seletor de Dedos
- [x] Manter a mão esquerda no lado esquerdo e a direita no lado direito, corrigindo a orientação anatômica de cada silhueta.
- [x] Virar os polegares para dentro, em direção ao centro entre as mãos.
- [x] Espelhar a miniatura de seleção de dedos conforme a mão ativa.
- [x] Manter os índices anatômicos dos dedos ligados aos alvos de clique, independentemente da posição visual na miniatura.
- [x] Validar as posições dos polegares e a seleção dos cinco dedos de ambas as mãos.
