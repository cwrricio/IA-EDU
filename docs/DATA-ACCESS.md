# Acessando os bancos (Postgres + MinIO)

Tudo sobe com `docker compose up -d`. Três formas de **ver tudo que acontece no banco**.

## 1. Adminer — navegador de banco (mais fácil) ⭐
UI web para o Postgres: ver/editar qualquer tabela e linha, rodar SQL.

- URL: **http://localhost:8080**
- Sistema: **PostgreSQL**
- Servidor: **postgres**  (o nome do serviço na rede do compose)
- Usuário: **mentoria**
- Senha: **mentoria**
- Base: **mentoria**

Depois de logar: clique numa tabela à esquerda → **Select data** para ver as linhas, ou
**SQL command** para consultas livres. As tabelas-chave: `users`, `learning_paths`, `blocks`,
`slides` (coluna `layout` = o canvas), `quizzes`/`questions`/`alternatives`, `attempts`
(snapshots de regeneração), `block_profiles`, `block_run_states`, `approach_affinity`,
`learner_alerts`, `images`, `sources`.

## 2. psql / qualquer cliente SQL (DBeaver, TablePlus, pgAdmin)
O Postgres é exposto no host na porta **5433** (para não colidir com um Postgres local em 5432).

| campo | valor |
|---|---|
| host | `localhost` |
| porta | `5433` |
| usuário | `mentoria` |
| senha | `mentoria` |
| base | `mentoria` |

```bash
# via container (não precisa de psql instalado no host):
docker compose exec postgres psql -U mentoria -d mentoria

# do host, se tiver psql:
psql "postgresql://mentoria:mentoria@localhost:5433/mentoria"
```

Exemplos:
```sql
\dt                                  -- lista tabelas
SELECT id, title, status FROM learning_paths ORDER BY id;
  SELECT id, stage_type, layout IS NOT NULL AS tem_canvas FROM slides WHERE block_id = 1;
  SELECT enrollment_id, block_id, cycle_number, passed FROM attempts ORDER BY id DESC LIMIT 20;
SELECT learner_id, affinity FROM approach_affinity;   -- afinidade do aluno (#13)
```

## 3. MinIO — imagens e materiais (object storage)
Console web do MinIO (ver/baixar/subir objetos):

- URL: **http://localhost:9001**
- Usuário: **mentoria**
- Senha: **mentoria123**
- Bucket: **mentoria-assets** (prefixos: `sources/…` materiais enviados, `images/…` imagens
  de slides/regeneração).

A API fala com o MinIO internamente por `minio:9000`; o navegador usa `localhost:9000`
(URLs pré-assinadas já vêm com esse host — ver `MINIO_PUBLIC_ENDPOINT`).

## Notas
- O schema é aplicado de `mentoria.sql` no primeiro boot do Postgres. Para reaplicar do zero:
  `docker compose down -v` (apaga os volumes `pgdata` e `miniodata`) e suba de novo.
- Re-seed dos dados de exemplo: `docker compose exec api python scripts/seed_from_json.py`.
- Adminer e o console do MinIO são ferramentas de desenvolvimento — não exponha em produção.
