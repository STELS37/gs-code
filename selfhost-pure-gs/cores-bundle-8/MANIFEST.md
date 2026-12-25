# pure-GS `cores-bundle-8`

Compiler baseline: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero libc, static ELF64, `dynamic_section=false`, `INTERP=0`).

## Contents

| Core | Source Module | ELF64 Size | ELF64 SHA-256 | Parity vs Node.js | Cold Speedup |
| --- | --- | ---: | --- | --- | ---: |
| `bin/native_tensor_core.elf` | `src/native-tensor.mjs` (`94,610 B`) | `8,352 B` | `ab651aaaf438204292763662198577830f3145ff6f71bba79de4c390f853b6ad` | `51/51` | `59.18×` |
| `bin/native_row_table_core.elf` | `src/native-row-table.mjs` (`49,342 B`) | `10,832 B` | `58a42db366d4a38fbc422da508cbc7f9fa0f955f6df06f98532ff48fe39badb6` | `38/38` | `26.13×` |
| `bin/native_collection_opt_core.elf` | `src/native-collection-opt.mjs` (`47,019 B`) | `4,544 B` | `e2a685c419976bffdd95f642dfbda94ea9c71f669df02dd137cfb706f3964e72` | `37/37` | `33.00×` |

Total ELF64 payload: `23,728 B` (3/3 zero-libc static ELF64).
Total pure-GS sources: `8,844 B` (`src/native_tensor_core.gs`, `src/native_row_table_core.gs`, `src/native_collection_opt_core.gs`).
