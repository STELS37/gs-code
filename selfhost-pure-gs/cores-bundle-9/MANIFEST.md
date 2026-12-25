# gs-code Staging Bundle #9 (Pure-GS Zero-Libc Cores)

- **Bundle dir**: `/tmp/gs-staging-src-bundle-9/`
- **Host**: `de3`
- **Compiler**: `stack101-s3-unblock/gen4` (static ELF64, x86-64, zero-libc, `INTERP=0`, `DYNAMIC=0`)
- **Total ELF64 size**: `19,296 B` (3 binaries)
- **Total GS source size**: `6,300 B` (3 sources)
- **JS/MJS count**: `0`
- **MCP backup count**: `0`

## Included Cores

| Core | Source Module | ELF64 (`bin/`) | Size (B) | SHA-256 (ELF64) | GS Source (`src/`) | Size (B) | SHA-256 (GS) |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `gs_source_view_core` | `src/native-source-view.mjs` (47,122 B) | `bin/gs_source_view_core.elf` | 5,178 | `044c398e88635014a9046a14ee188f0b704b0ef6f8c28600f893377d1938ea30` | `src/gs_source_view_core.gs` | 1,969 | `b3c121b102e5c85fdf098dae1fabacd36adee12d2e0a6c9da1991b58fc2b2e9a` |
| `native_language_model_core` | `src/native-language-model.mjs` (51,754 B) | `bin/native_language_model_core.elf` | 7,616 | `9d4d2e56763ad1fc0f9dfc80366811b1870f26956c2a94d55a245719d136b364` | `src/native_language_model_core.gs` | 2,259 | `f92354a3c52d5620dc15922e8cc27a8b1b2db80b85ac28cdcce7335c3859dd38` |
| `gs_computation_core` | `src/native-computation.mjs` (46,989 B) | `bin/gs_computation_core.elf` | 6,502 | `b19d69af976b0cf2576bd4dfeb36aa04a3418c3e8f88586672ab039395c419eb` | `src/gs_computation_core.gs` | 2,072 | `4b973fc622075ea53bfa84131627a5be07cd03e0f393b51ea104ed2325e5b1ed` |

## ABIs

- `bin/gs_source_view_core.elf`: stdin `8 × u64le` (`64 B`) → stdout `i64le` (`8 B`). Overlay conflict, scope stage, offset clamp/position/advance/remap, preference, anchor check.
- `bin/native_language_model_core.elf`: stdin `16 × i64le` (`128 B`) → stdout `i64le` (`8 B`). Compile/plan/session decision, validation, and bounds rules.
- `bin/gs_computation_core.elf`: stdin `8 × u64le` (`64 B`) → stdout `i64le` (`8 B`). `prefer_implementation`, `arithmetic_cost`, `project_bool_op`, `project_int_op`, `forwards_gate`, `call_sharing_gate`, `memo_budget_ok`, `implementation_alias_needed`.

## Source Staging Directories (Preserved)

- `/tmp/gs-staging-src-next-9/`
- `/tmp/gs-staging-src-next-11/`
- `/tmp/gs-staging-src-next-12/`
