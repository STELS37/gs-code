# Legacy Convergence Batch 30 (`b30`)

Base: `origin/main` (`1ee466a5`)
Branch: `feat/legacy-convergence-b30-20261225`
Total size: `37192 B`
Parity: `174/174` (zero-libc, `env PATH=""`, including 128/128 ASCII `lexical_prefix` vs Node.js)
Determinism: `DET=True`

| Binary | Source | Size (B) | Zero-Libc |
| --- | --- | ---: | --- |
| `bin/gs_native_lexer.elf` | `src/native-lexer.mjs` | 12328 | INTERP=0 .dynamic=0 NEEDED=0 |
| `bin/gs_native_linear_certificate.elf` | `src/native-linear-certificate.mjs` | 12264 | INTERP=0 .dynamic=0 NEEDED=0 |
| `bin/gs_native_linear.elf` | `src/native-linear.mjs` | 12600 | INTERP=0 .dynamic=0 NEEDED=0 |
