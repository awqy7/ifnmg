# IFNMG Assistente · Estudo da matéria

A tela Hoje apresenta a disciplina da última atividade assim que a pessoa entra, inclusive na primeira visita. O nome da matéria é o título principal. Abaixo dele aparecem a atividade, a abertura ou detecção e a entrega. O livro verde é a mesma ilustração da tela de entrada.

## O que estudar

O campo `latest_activity` de `/api/dashboard` vem do banco local, sem nova chamada ao Virtual2 ou ao tutor. A seleção considera atividades do usuário em disciplinas ativas, mesmo as já entregues. Ignora atividades removidas, ocultas e com abertura futura. A abertura mais recente tem prioridade. Empates e ausência de aberturas conhecidas usam a primeira detecção. O rótulo “Detectada” indica que a ordem é aproximada, especialmente na primeira sincronização de uma turma. Um servidor antigo ou uma falha da consulta permite exibir uma “Atividade em foco” pela agenda disponível.

A sincronização guarda a abertura em UTC nos metadados existentes. Usa a [abertura das tarefas](https://github.com/moodle/moodle/blob/MOODLE_405_STABLE/mod/assign/externallib.php) e a [abertura dos questionários](https://github.com/moodle/moodle/blob/MOODLE_405_STABLE/mod/quiz/classes/external.php) do Moodle, quando informadas. A coleta HTML também separa as datas de abertura e vencimento. Registros anteriores ganham esses dados na próxima sincronização que os trouxer. A data de abertura pode diferir do instante da publicação.

O resumo combina o tópico, um trecho do enunciado ou do anexo extraído e uma leitura ativa da mesma disciplina e seção. Sem conteúdo, a tela orienta a consultar a atividade. “Estudar agora” leva o texto editável à preparação de flashcards ou simulado. “Perguntar ao tutor” prepara uma pergunta sobre a atividade. Gerar ou enviar depende de uma ação do estudante.

“Agenda e prazos” reúne a fila de pendências por urgência, o calendário e o tempo até o prazo prioritário. “Plano semanal e metas” reúne o planejamento, o resumo do dia e as demais ferramentas.

## Sistema visual

- O fundo preto `#090B0A` combina com as superfícies cinza `#151816` e `#222623`. O texto principal usa `#F4F6F4`. O verde claro `#B6F8C3` destaca a ação principal, a navegação ativa, a seleção do calendário e o tempo que resta. Um prazo vencido usa texto explícito e o anel fica vazio. A interface usa texto e ícones para distinguir estados. O tema claro usa um verde mais escuro para leitura sobre fundo claro. As escolhas Claro, Escuro e Sistema continuam disponíveis em Ajustes.
- O Safari usa a família do sistema e a variante arredondada nos números do mostrador quando disponível. Nos demais navegadores, Inter variável é fornecida no pacote. Os títulos usam pesos entre 675 e 720. O app não distribui a fonte da Apple.
- A malha de espaçamento usa passos de 4 e 8 pixels. As listas agrupam linhas com divisórias. Os cantos vão de 14 px nos campos a 28 px no destaque principal. As ações de navegação e do calendário reservam pelo menos 44 por 44 pixels CSS. No desktop a navegação lateral pode ser recolhida.
- Em telas estreitas o menu flutua sobre a página. O conteúdo passa atrás do vidro, inclusive nos cantos. A margem interna final e o espaço reservado ao foco mantêm o último controle acima da cápsula. A área de gestos é calculada com `safe-area-inset-bottom`. O editor do tutor reserva a altura do menu. A barra se recolhe se o teclado virtual reduzir a área de edição.
- Só a cápsula usa o [desfoque de fundo](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter). O fundo opaco é mantido em navegadores sem suporte e para quem solicita menos transparência ou contraste alto. O movimento da aba respeita a preferência por menos animações. A ilustração vetorial em `public/livro.svg` é decorativa.
- O anel mede as últimas 24 horas. Acima desse intervalo, fica completo e o texto informa dias e horas. Um prazo vencido aparece como “Em atraso”. Uma data ausente ou inválida deixa o mostrador fora da tela. A abertura, a prioridade, o mostrador, a lista e o calendário usam o relógio local. A agenda pausa as atualizações quando a aba é ocultada e recalcula ao voltar. A situação oficial da entrega permanece sob controle do Virtual2.
- O calendário destaca o dia atual em cinza e a seleção em verde. Ao fechar os detalhes, o foco volta para o dia selecionado. Pontos indicam atividades com prazo. Toque num dia para consultar as atividades, inclusive as concluídas. Toque novamente ou use o botão de fechar para retornar ao progresso. A meta configurável fica em Plano semanal e metas. O calendário usa o fuso local do aparelho. Os horários de silêncio são de Brasília.
- O resumo mostra o primeiro item pendente da checklist local quando a atividade está em aberto. A fila da agenda inclui a prioridade e até três outras atividades, com espaço para um prazo futuro mesmo se houver vários atrasos.
- Na tela Atividades a busca vem antes dos filtros de disciplina e situação. Ctrl ou Cmd com K abre a busca. O foco visível, o movimento reduzido e a navegação por teclado fazem parte do contrato de uso. A prioridade continua em `src/lib/activity-order.ts`.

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

O teste `deadline_smoke.py` avança o relógio do navegador até o vencimento e a mudança de dia. Confere o primeiro passo pendente, o calendário, a indicação de hoje nas linhas de atividades e o tratamento de datas ausentes e inválidas. Os outros cenários cobrem a primeira visita, agenda vazia, teclado, modal e confirmação, busca, filtros, materiais, troca de tema, avisos, textos longos e recuperação de erro. A entrega real no Virtual2, notificações externas e instalação em iPhone precisam de validação separada.

## Perfis de iPhone

Com o mesmo servidor e `IFNMG_URL`, execute `python tests/iphone_webkit.py` com o WebKit do Playwright. A simulação verifica se a área de rolagem chega à borda, se o menu permanece estável e se o último controle e a mensagem do chat ficam visíveis. Também cobre os toques, o calendário, o diálogo e a busca. O teste `python tests/glass_nav_smoke.py` usa Chromium para verificar o foco e o contraste e simula a mudança de altura causada pelo teclado. Os perfis de navegador não reproduzem o teclado nativo, o recorte da tela nem a instalação do Safari em um iPhone real.

## Integração local com o backend

Para exercitar a interface contra o FastAPI real, use o script abaixo na raiz do repositório com as dependências npm já instaladas em frontend, o Chromium no PATH e um ambiente virtual com as dependências do backend e Playwright. No Kali deste projeto, a instalação isolada está em `~/.local/share/nexus/ifnmg-web-venv`.

```sh
python backend/tests/web_integration.py
```

O ensaio prepara uma cópia temporária dos fontes, compila o Next.js com o endereço local da API e sobe os dois serviços em portas de loopback. A API cria as tabelas e aplica as migrações em um SQLite novo. O teste cria uma aluna fictícia, usa a função de sessão do backend e guarda o cookie em um contexto privado do Chromium. O processo só escreve na cópia de teste e, se solicitado, na pasta de capturas.

O fluxo cobre a recusa de acesso anônimo, primeiro acesso com a sessão de teste, matéria mais recente com prazo posterior ao da tarefa mais urgente, preparação do estudo, busca, notas e checklist, conclusão informada, exportação ICS, leitura de avisos, persistência e restauração de horários após recarregar, WebSocket autenticado, tema persistente e saída. O navegador registra o service worker. O ensaio não envia atividades ou mensagens, não valida o login do Virtual2 e não dispara notificações push externas.

Para salvar prévias com dados fictícios, acrescente `--capturas CAMINHO` indicando uma pasta que ainda não exista. Os serviços e o banco temporário são descartados ao terminar.
