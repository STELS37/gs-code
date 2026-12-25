# Staging Bundle #45 (`cores-bundle-45` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-130` | `gs_evolution_chain_core` | 8,336 B | `d811febe12fc710a6e045d31e01c32fd85edc67e01c0a2df250f4d6455998689` | 4,133 B | `9ccff55c0a61436360f64227cbb9372f636e88f945ccc6e4ef65176134dbc449` | 69/69 | 51.86× |
| `next-131` | `gs_vector_fold_core` | 7,808 B | `fc3ae297343ab0587d5c5e67c1be2d633f677130a8d76c2e2b2ef4f88aee9fc4` | 4,324 B | `dcaf7bc11247f0910702e225c0799830a14d181dcee9f447c3ca00b8910831e3` | 62/62 | 17.83× |
| `next-132` | `gs_machine_firmware_verify_core` | 8,128 B | `7b8e76f67d6712f02f0063bc32d8453d1ef56f553351410a751aa0b4f8168a2e` | 4,266 B | `1d998d51e02444658f562b33bd4750e98f24bd7706181a54bc2918ddefe79b8b` | 53/53 | 22.13× |

Totals: `ELF64_BYTES=24272` (3/3), `SRC_BYTES=12723` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
