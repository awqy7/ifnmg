# TASK-438 IMPLEMENT e23a95a19aba846b — 2026-12-26

Em staging, com TMPDIR=$PWD e PYTHONDONTWRITEBYTECODE=1, use python scripts/local_check.py perf para medir e python scripts/local_check.py para unittest discover. O wrapper limita a espera do epoll a 1 ms porque o TestClient travou no sandbox. Fora dele use python scripts/perf_harness.py. O comando ./nexus testar roda tests e lab do próprio NEXUS, fora do escopo.

baseline.txt e after.txt registram p50 e p95 em ms, bytes descomprimidos, consultas na última chamada e EXPLAIN QUERY PLAN. SQLite, autenticação substituída, 500 atividades, duas chamadas de aquecimento e 30 medidas. A janela preserva 5h12 de margem para início antecipado. O modelo Swift exige description. Sem cache por depender do relógio e de invalidação em vários escritores, sem ganho incremental demonstrado.
