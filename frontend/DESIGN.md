# IFNMG Assistente · Agenda

A tela inicial responde a duas perguntas. Qual atividade precisa de atenção e quanto tempo falta para a entrega? O título, o prazo absoluto e o botão de abrir a atividade ficam juntos. O mostrador dá uma segunda leitura do prazo. O livro de páginas verdes identifica o aplicativo na entrada, na navegação e no tutor.

## Sistema visual

- Preto puro no fundo, superfícies em cinza `#171718` e `#242425`, texto principal `#F5F5F7` e verde bem claro `#BAFFC4`. O verde destaca a ação principal, a navegação ativa e o prazo. A interface usa texto e ícones para distinguir estados. O tema claro usa um verde mais escuro para leitura sobre fundo claro. As escolhas Claro, Escuro e Sistema continuam disponíveis em Ajustes.
- O Safari usa a família do sistema e a variante arredondada nos números do mostrador quando disponível. Nos demais navegadores, Inter variável é fornecida no pacote. Os títulos usam pesos entre 675 e 720. O app não distribui a fonte da Apple.
- A malha de espaçamento usa passos de 4 e 8 pixels. As listas agrupam linhas com divisórias. Os cantos vão de 14 px nos campos a 32 px no destaque principal. As ações de navegação e do calendário reservam pelo menos 44 por 44 pixels CSS. A barra inferior tem espaço próprio e considera a área de gestos. No desktop a navegação lateral pode ser recolhida.
- O anel mede as últimas 24 horas. Acima desse intervalo, fica completo e o texto informa dias e horas. Um prazo vencido aparece como “Em atraso”. Uma data ausente ou inválida deixa o mostrador fora da tela. O cálculo usa o relógio do dispositivo e pausa as atualizações quando a aba é ocultada. Ele não altera a situação oficial da entrega.
- A data destacada no calendário é hoje. Pontos indicam atividades com prazo. Toque num dia para consultar as atividades, inclusive as concluídas. Toque novamente ou use o botão de fechar para retornar ao progresso. A meta configurável permanece em Ver mais. O calendário usa o fuso local do aparelho. Os horários de silêncio são de Brasília.
- Ctrl ou Cmd com K abre a busca. O foco visível, o movimento reduzido e a navegação por teclado fazem parte do contrato de uso. A prioridade continua em `src/lib/activity-order.ts`.

## Referências

A [página brasileira da Apple](https://www.apple.com/br/) orientou a hierarquia visual, com títulos diretos e uma ação principal por destaque. A [tipografia da Apple](https://developer.apple.com/fonts/), o [uso da fonte do sistema no WebKit](https://webkit.org/blog/3709/using-the-system-font-in-web-content/) e as recomendações sobre [botões](https://developer.apple.com/design/human-interface-guidelines/buttons) e [modo escuro](https://developer.apple.com/design/human-interface-guidelines/dark-mode) orientaram a adaptação para a web.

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

O teste `deadline_smoke.py` avança o relógio do navegador até a virada de um prazo e verifica o tratamento de datas ausentes e inválidas. Os outros cenários cobrem a primeira visita, agenda vazia, teclado, modal e confirmação, busca, filtros, materiais, troca de tema, avisos, textos longos e recuperação de erro. A entrega real no Virtual2, notificações externas e instalação em iPhone precisam de validação separada.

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
