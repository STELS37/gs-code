# gs-code Pure-GS Cores Bundle #15 (`cores-bundle-15`)

- **Target repository path**: `selfhost-pure-gs/cores-bundle-15/` (atop `cores-bundle-14/`)
- **Compiler stack**: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero libc, static ELF64, `dynamic_section=false`, `PT_INTERP=0`)
- **Total ELF64 size**: `12,368 B` (`4,512 + 3,504 + 4,352`)
- **Total `.gs` source size**: `5,264 B` (`1,876 + 1,569 + 1,819`)
- **Bundle hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS` `6/6 OK`

## Included Cores

| Core | Source Module | Binary (`bin/`) | Bytes | Binary SHA-256 | Source (`src/`) | Bytes | Source SHA-256 | Staging Origin |
|---|---|---|---:|---|---|---:|---|---|
| `gs_knowledge_core` | `src/native-knowledge.mjs` (`26,847 B`) | `bin/gs_knowledge_core.elf` | `4,512` | `1d161ccce976cd5d6624c7d280b7011b970824247c031917f4e3166273d03a94` | `src/gs_knowledge_core.gs` | `1,876` | `4c237a78997a99b3ceec4a823866f0ddacad723bfe53e492379469d839532a62` | `/tmp/gs-staging-src-next-28/` |
| `gs_expression_graph_core` | `src/native-expression-graph.mjs` (`26,422 B`) | `bin/gs_expression_graph_core.elf` | `3,504` | `a22b69bb33a05e7ff9ee01aaa33bf11604196cae765112cc1f28c9f73b792062` | `src/gs_expression_graph_core.gs` | `1,569` | `7793a2a689ab4221545b97a1bc2223ed5d0bc706ac22b22b4298a5501d31dc18` | `/tmp/gs-staging-src-next-29/` |
| `gs_tensor_portfolio_core` | `src/native-tensor-portfolio.mjs` (`26,405 B`) | `bin/gs_tensor_portfolio_core.elf` | `4,352` | `c2120691f2431a58bbb2505c899abb19b48e9035362a240ee16b1631fbebde04` | `src/gs_tensor_portfolio_core.gs` | `1,819` | `11cdd76f6d609ff46226390c3f394dcc0d7cf37ded7a92e9b13119dc789bf4b3` | `/tmp/gs-staging-src-next-30/` |

## Readiness

All 3 binaries are copied read-only from their source staging directories without altering `/srv/projects/gs-code/`, live `/opt/`, `src/selfhost/sha256.gs`, or prior staging directories. Ready to land as `selfhost-pure-gs/cores-bundle-15/` atop `cores-bundle-14/`.
