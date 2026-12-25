# Staging Bundle #44 (`cores-bundle-44` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-127` | `gs_evolution_parametric_core` | 7,840 B | `abadd9e8a3effcd638c572bffd9025c2b106be6779f7424c7a9b904207ea5e31` | 4,416 B | `f84a9e9c0f6b528158c233fd97fc6266e2e1d28c56b4a5ea5b0abb7d06d16e8c` | 66/66 | 15.80× |
| `next-128` | `gs_record_crypto_machine_core` | 8,288 B | `53dfa120e57222707cec6b54585ae5d5ba8576298115c7186d77cd02190c6cea` | 4,227 B | `1c4697c6e4bcff9cc97dda669950023fe022c34cbcc604954f6e266f61af3313` | 73/73 | 104.42× |
| `next-129` | `gs_linux_borrowed_domain_core` | 6,512 B | `cb33cc52c85ce42d524debddf23a2400a7630af727aff1d28cde4acb25248b13` | 4,223 B | `0a59092a4e3b7ba09ffd3ec86b4d124827a9dc698377eb5b2d02452dee190914` | 56/56 | 83.17× |

Totals: `ELF64_BYTES=22640` (3/3), `SRC_BYTES=12866` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
