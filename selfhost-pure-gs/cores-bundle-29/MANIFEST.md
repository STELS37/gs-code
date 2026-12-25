# Pure-GS Staging Bundle #29

Assembled on `de3` into `/tmp/gs-staging-src-bundle-29/` from verified zero-libc static ELF64 staging directories (`stack101-s3-unblock/gen4`, `env -i PATH=""`).

## Contents

| Source Dir | Module | ELF64 Binary | ELF Bytes | ELF SHA-256 | `.gs` Source | `.gs` Bytes | `.gs` SHA-256 |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `/tmp/gs-staging-src-next-70/` | `gs_machine_linux_frontend_core` (`src/native-machine-linux-frontend.mjs`) | `bin/gs_machine_linux_frontend_core.elf` | 6,176 | `2e13c1513206352f081bfa70daa9b371cc76582f4934e6d4d4bbe51bb6f8f347` | `src/gs_machine_linux_frontend_core.gs` | 3,101 | `2c46e70f9114332fa13247d82994866eb1c1dc6ff529a4b484dfc449fe12d990` |
| `/tmp/gs-staging-src-next-71/` | `gs_visual_revision_core` (`src/native-visual-revision.mjs`) | `bin/gs_visual_revision_core.elf` | 5,552 | `337efe5bc0578bfe8145de82616fef27d4abf3e060d6dfdb408b52970b7fc79b` | `src/gs_visual_revision_core.gs` | 2,931 | `8a4dcca1d7b4aafc1b538c249e00018d1fa2c65328335c8e8516ea96fa3428e5` |
| `/tmp/gs-staging-src-next-72/` | `gs_device_placement_core` (`src/native-device-placement.mjs`) | `bin/gs_device_placement_core.elf` | 5,120 | `c1e4b8442a1b80a2afeeaae6f6fd1850ad532e21a5c80fcaa87d6632bc2b9aac` | `src/gs_device_placement_core.gs` | 2,867 | `d439b904828eac078c0760b438fa9a85f43e650c0ac401383f5697da399d67bb` |

## Totals

- `ELF64_COUNT`: 3 (`16,848 B` total, mode `0755`)
- `GS_SRC_COUNT`: 3 (`8,899 B` total, mode `0644`)
- `JS_MJS_COUNT`: 0
- `MCPBACKUP_COUNT`: 0
- Toolchain: `stack101-s3-unblock/gen4`, zero-libc static ELF64, `INTERP=0`, `DYN_SEC=0`
