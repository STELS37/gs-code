# Staging Bundle #36 (`cores-bundle-36` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-103` | `gs_module_cohort_core` | 6,304 B | `3477e188de2d708d2c214dbbeaefeb81aa1076489eb6a8cdf0278d3fa4796940` | 4,293 B | `69c26b68769b04a38a0eca668889b985ae4a2c35fe321c5ff58260c13e15869f` | 50/50 | 88.54× |
| `next-104` | `gs_pointwise_graph_core` | 8,704 B | `5c25a16be786b5e792b9227485191ee9a48bb6c94a0a2e1ae2370700a36a3baf` | 4,180 B | `d044258031723ef1a9d4ffb2dd3245ce7a9bb88b11cf2bba1ce66110590fffad` | 65/65 | 16.77× |
| `next-105` | `gs_recurrence_cycle_core` | 7,024 B | `5666a9845247d187d25893eeebf49d86ac97f1689aad5dc6ffd6d6829bba1812` | 4,487 B | `9575ee41352febeaa208f842c19d6c7450d2276d7fd1f55d61cb2e314fb1cdf2` | 53/53 | 27.99× |

Totals: `ELF64_BYTES=22032` (3/3), `SRC_BYTES=12960` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
