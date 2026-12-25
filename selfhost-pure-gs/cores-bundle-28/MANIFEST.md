# Pure-GS Staging Bundle #28

Assembled on `de3` into `/tmp/gs-staging-src-bundle-28/` from verified zero-libc static ELF64 staging directories (`stack101-s3-unblock/gen4`, `env -i PATH=""`).

## Contents

| Source Dir | Module | ELF64 Binary | ELF Bytes | ELF SHA-256 | `.gs` Source | `.gs` Bytes | `.gs` SHA-256 |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `/tmp/gs-staging-src-next-67/` | `gs_visual_knowledge_core` (`src/native-visual-knowledge.mjs`) | `bin/gs_visual_knowledge_core.elf` | 6,448 | `b9cc9a9701eaf3dbd978e7070c5e44e8e6ee62c1afe5f7086d650e2683977759` | `src/gs_visual_knowledge_core.gs` | 3,289 | `857ab86f2f6dcef335ba1172978d885527449abd61c57e6059d2e8578ba4eb1a` |
| `/tmp/gs-staging-src-next-68/` | `gs_tensor_decoder_core` (`src/native-tensor-decoder.mjs`) | `bin/gs_tensor_decoder_core.elf` | 10,464 | `cd792b837dc29f29fedf0cebcb4c897759aea9a8fd71a818aecf982fbf23aba7` | `src/gs_tensor_decoder_core.gs` | 5,040 | `1b625a00a4536183648d6775c1282996e89a97307405fdd2d26e1b5ffd7d5c2b` |
| `/tmp/gs-staging-src-next-69/` | `gs_physical_codegen_core` (`src/native-physical-codegen.mjs`) | `bin/gs_physical_codegen_core.elf` | 6,624 | `34cecba47592416982d116bf8027bd4356a5958c21da2aa582b3104b8710daaf` | `src/gs_physical_codegen_core.gs` | 3,787 | `2656a0681ccb112a26a9c5cb608cad13e6aa3637198323e8937ec9349ed70b3d` |

## Totals

- `ELF64_COUNT`: 3 (`23,536 B` total, mode `0755`)
- `GS_SRC_COUNT`: 3 (`12,116 B` total, mode `0644`)
- `JS_MJS_COUNT`: 0
- `MCPBACKUP_COUNT`: 0
- Toolchain: `stack101-s3-unblock/gen4`, zero-libc static ELF64, `INTERP=0`, `DYN_SEC=0`
