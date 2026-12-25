# Pure-GS Staging Bundle #26

Assembled on `de3` into `/tmp/gs-staging-src-bundle-26/` from verified zero-libc static ELF64 staging directories (`stack101-s3-unblock/gen4`, `env -i PATH=""`).

## Contents

| Source Dir | Module | ELF64 Binary | ELF Bytes | ELF SHA-256 | `.gs` Source | `.gs` Bytes | `.gs` SHA-256 |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `/tmp/gs-staging-src-next-61/` | `gs_relation_compute_core` (`src/native-relation-compute.mjs`) | `bin/gs_relation_compute_core.elf` | 5,264 | `f791bfa0eaa4ab84f72e87b86f89db0d18a722b073de8d79acda0748d16d2416` | `src/gs_relation_compute_core.gs` | 3,233 | `bcd3f2172b9274885402ba96681d35ecdf29f93e3850aecf333c0bfd233dcb38` |
| `/tmp/gs-staging-src-next-62/` | `gs_constructive_affine_core` (`src/native-constructive-affine.mjs`) | `bin/gs_constructive_affine_core.elf` | 5,824 | `38f4d1bcfd7c6d9c3dd6d6b26002ae3175a3615d4c63789ade709c1ce8a84b1c` | `src/gs_constructive_affine_core.gs` | 2,789 | `e57186d1b7e0476ba083a971803038ac2b5ea5c26c6781bfb1f1d7d342e0b918` |
| `/tmp/gs-staging-src-next-63/` | `gs_program_codec_core` (`src/native-program-codec.mjs`) | `bin/gs_program_codec_core.elf` | 6,064 | `17c16a0a8c5606abf96e1cc3d9a64eec53a44db94ba599471a5a16a356e9faec` | `src/gs_program_codec_core.gs` | 3,344 | `bf12295723f9b84b1d907635492dba38ae6ce7c62b82e86196097081b0f5ad27` |

## Totals

- `ELF64_COUNT`: 3 (`17,152 B` total, mode `0755`)
- `GS_SRC_COUNT`: 3 (`9,366 B` total, mode `0644`)
- `JS_MJS_COUNT`: 0
- `MCPBACKUP_COUNT`: 0
- Toolchain: `stack101-s3-unblock/gen4`, zero-libc static ELF64, `INTERP=0`, `DYN_SEC=0`
