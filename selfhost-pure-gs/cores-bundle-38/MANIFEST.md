# Staging Bundle #38 (`cores-bundle-38` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-109` | `gs_tensor_qwen4_wide_core` | 6,304 B | `83c95123d874c00abdc5a3cc58ab0516e10f490fc6e41b01f6104f61283903fd` | 4,161 B | `7b488eeb57edf0a7860dc427db1251efbd086d0655c37363091396c054c2d385` | 40/40 | 37.51× |
| `next-110` | `gs_app_client_core` | 8,864 B | `5534d8b5b730695235a565a0c87b899de4acd78e2c6b791f139a418f55b805cd` | 5,234 B | `d5661c2ac8118dc9e57cc4085651cefe803dd70e2fd8e7e17b8f2b8504b5c175` | 61/61 | 13.04× |
| `next-111` | `gs_memory_postings_core` | 7,840 B | `6a90f90a6a111d522d706c63b279f7f46fcb06f93fda8dd42fdd7e0fd8c24112` | 3,784 B | `75416b3085d5ea6d78642b5db958c5cc4bcea0c0f01ca94e27fddf6d816de2da` | 46/46 | 11.01× |

Totals: `ELF64_BYTES=23008` (3/3), `SRC_BYTES=13179` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
