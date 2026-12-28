# Céu de estudo

A agenda mostra qual atividade abrir primeiro. Uma capivara de fones lê sob a lua no destaque principal. A mesma personagem identifica o aplicativo na tela de início, na entrada do Virtual2 e no tutor. As ilustrações são decorativas. Todo prazo e todo estado são apresentados em texto.

## Sistema visual

- A raiz de `src/app/globals.css` define azul profundo para o fundo, índigo para as superfícies, lilás para a navegação e menta para a ação de abrir a atividade. Atrasos e prazos também têm símbolos e rótulos. O padrão de entrada é escuro. As preferências Claro, Escuro e Sistema continuam em Ajustes.
- O Safari escolhe a família nativa por `-apple-system` e `ui-rounded`. Títulos usam pesos de 850 a 950, com espaçamento óptico mais justo. Inter e Nunito variáveis ficam no pacote local para os demais navegadores. Não são distribuídos arquivos da Apple.
- A malha de espaçamento usa passos de 4 e 8 pixels. Controles têm raio de 14 a 16 px, itens da agenda de 22 px e o destaque principal de 26 a 32 px. As ações de navegação e do calendário reservam pelo menos 44 por 44 pixels CSS. A barra inferior tem espaço próprio e considera a área de gestos. No desktop a navegação lateral pode ser recolhida.
- A data destacada no calendário é hoje. Pontos indicam atividades com prazo. Toque num dia para consultar as atividades, inclusive as concluídas. Toque novamente ou use o botão de fechar para retornar ao progresso. A meta configurável permanece em Ver mais. O calendário usa o fuso local do aparelho. Os horários de silêncio são de Brasília.
- Ctrl ou Cmd com K abre a busca. O foco visível, o movimento reduzido e a navegação por teclado fazem parte do contrato de uso. A prioridade continua em `src/lib/activity-order.ts`.

## Referências consultadas

A [tipografia da Apple](https://developer.apple.com/fonts/), a [fonte de sistema no WebKit](https://webkit.org/blog/3709/using-the-system-font-in-web-content/), as orientações para [botões](https://developer.apple.com/design/human-interface-guidelines/buttons) e [modo escuro](https://developer.apple.com/design/human-interface-guidelines/dark-mode) orientaram a adaptação para a web. A [direção de ilustração do Duolingo](https://design.duolingo.com/illustration/duo) inspirou o uso de silhuetas simples e expressivas. A personagem do IFNMG foi desenhada em SVG no componente Almanac.

Foram consultadas as skills [mobile-ios-design, visual-design-foundations e interaction-design](https://github.com/wshobson/agents/tree/6bd882757248cbe78282d8625b61fec169bf3045/plugins/ui-design/skills) e os perfis [UI Designer](https://github.com/msitarzewski/agency-agents/blob/main/design/design-ui-designer.md) e [Whimsy Injector](https://github.com/msitarzewski/agency-agents/blob/main/design/design-whimsy-injector.md). Esses materiais servem como referências de trabalho. A aplicação funciona sem eles.

## Verificação local

Com Node e npm disponíveis, execute na pasta frontend.

```sh
npm ci
npm run lint
npm run build
for script in scripts/verify-*.mjs; do node "$script" || exit 1; done
./node_modules/.bin/next start -H 127.0.0.1 -p 3420
```

Em outro terminal na mesma pasta, com Playwright para Python e Chromium disponíveis, execute os testes. O navegador usa respostas simuladas e bloqueia o service worker durante os cenários.

```sh
export IFNMG_URL=http://127.0.0.1:3420
for script in tests/*_smoke.py; do python3 "$script" || exit 1; done
```

Os cenários cobrem a primeira visita, agenda vazia, teclado, modal e confirmação, busca, filtros, materiais, troca de tema, avisos, textos longos e recuperação de erro. A entrega real no Virtual2, notificações externas e instalação em iPhone precisam de validação separada.

## Perfis de iPhone

Com o mesmo servidor e `IFNMG_URL`, execute `python tests/iphone_webkit.py` com o WebKit do Playwright. A simulação verifica toques, a separação da barra inferior, a abertura do calendário, a janela de atividade e a busca. O WebKit para Linux não reproduz a fonte proprietária, o recorte físico nem a instalação do Safari em um iPhone real.

## Integração local com o backend

Para exercitar a interface contra o FastAPI real, use o script abaixo na raiz do repositório com as dependências npm já instaladas em frontend, o Chromium no PATH e um ambiente virtual com as dependências do backend e Playwright. No Kali deste projeto, a instalação isolada está em `~/.local/share/nexus/ifnmg-web-venv`.

```sh
python backend/tests/web_integration.py
```

O ensaio prepara uma cópia temporária dos fontes, compila o Next.js com o endereço local da API e sobe os dois serviços em portas de loopback. A API cria as tabelas e aplica as migrações em um SQLite novo. O teste cria uma aluna fictícia, usa a função de sessão do backend e guarda o cookie em um contexto privado do Chromium. O processo só escreve na cópia de teste e, se solicitado, na pasta de capturas.

O fluxo cobre a recusa de acesso anônimo, primeiro acesso com a sessão de teste, busca, notas e checklist, conclusão informada, exportação ICS, leitura de avisos, persistência e restauração de horários após recarregar, WebSocket autenticado, tema persistente e saída. O navegador registra o service worker. O ensaio não envia atividades ou mensagens, não valida o login do Virtual2 e não dispara notificações push externas.

Para salvar prévias com dados fictícios, acrescente `--capturas CAMINHO` indicando uma pasta que ainda não exista. Os serviços e o banco temporário são descartados ao terminar.
