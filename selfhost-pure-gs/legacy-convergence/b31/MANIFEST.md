# Legacy Convergence Batch 31 (`b31`)

Base: `origin/main` (`e8fcb856`)
Branch: `feat/legacy-convergence-b31-20261225`
Total size: `37144 B`
Parity: `42/42` (zero-libc, `env PATH=""`)
Determinism: `DET=True`

| Binary | Source | Size (B) | Zero-Libc |
| --- | --- | ---: | --- |
| `bin/gs_native_link.elf` | `src/native-link.mjs` | 12328 | INTERP=0 .dynamic=0 NEEDED=0 |
| `bin/gs_native_llama2c.elf` | `src/native-llama2c.mjs` | 12504 | INTERP=0 .dynamic=0 NEEDED=0 |
| `bin/gs_native_machine_control_codegen.elf` | `src/native-machine-control-codegen.mjs` | 12312 | INTERP=0 .dynamic=0 NEEDED=0 |
