# Folha & Tinta

O prazo prioritário é a manchete da agenda. A data, o enunciado e as ações do estudante determinam a ordem de leitura. O livro aberto e a paisagem em Almanac.tsx são uma gravura vetorial decorativa, excluída da árvore de acessibilidade.

## Componentes e aparência

- A raiz de src/app/globals.css define papel, tinta, grafite, verde institucional, divisórias e estados. As cores acompanham o aparelho ou a preferência explícita. Use os mesmos tokens nas janelas de atividade.
- Newsreader dá voz aos títulos. Inter serve para leitura e controles. JetBrains Mono marca horários, dados e atalhos. Os quatro arquivos latinos locais, incluindo o itálico da Newsreader, estão fixados pelo package-lock.json.
- A agenda usa réguas, carimbos com texto e colunas que se empilham conforme o espaço disponível. Sem gráficos. A prioridade e a ordem dos prazos pertencem a src/lib/activity-order.ts.
- A navegação lateral pode ser recolhida. Em telas estreitas, a barra inferior mantém as seções principais e o menu dá acesso às demais. Ctrl ou Cmd com K abre a busca.
- O foco de teclado destaca controles interativos. O anúncio inicial do título usa foco programático. A animação da manchete e das colunas dura 140 ms e respeita a preferência por movimento reduzido.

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

## Integração local com o backend

Para exercitar a interface contra o FastAPI real, use o script abaixo na raiz do repositório com as dependências npm já instaladas em frontend, o Chromium no PATH e um ambiente virtual com as dependências do backend e Playwright. No Kali deste projeto, a instalação isolada está em `~/.local/share/nexus/ifnmg-web-venv`.

```sh
python backend/tests/web_integration.py
```

O ensaio prepara uma cópia temporária dos fontes, compila o Next.js com o endereço local da API e sobe os dois serviços em portas de loopback. A API cria as tabelas e aplica as migrações em um SQLite novo. O teste cria uma aluna fictícia, usa a função de sessão do backend e guarda o cookie em um contexto privado do Chromium. O processo só escreve na cópia de teste e, se solicitado, na pasta de capturas.

O fluxo cobre a recusa de acesso anônimo, primeiro acesso com a sessão de teste, busca, notas e checklist, conclusão informada, exportação ICS, leitura de avisos, persistência e restauração de horários após recarregar, WebSocket autenticado, tema persistente e saída. O navegador registra o service worker. O ensaio não envia atividades ou mensagens, não valida o login do Virtual2 e não dispara notificações push externas.

Para salvar prévias com dados fictícios, acrescente `--capturas CAMINHO` indicando uma pasta que ainda não exista. Os serviços e o banco temporário são descartados ao terminar.
