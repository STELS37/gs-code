# Pure-GS Staging Bundle #27

Assembled on `de3` into `/tmp/gs-staging-src-bundle-27/` from verified zero-libc static ELF64 staging directories (`stack101-s3-unblock/gen4`, `env -i PATH=""`).

## Contents

| Source Dir | Module | ELF64 Binary | ELF Bytes | ELF SHA-256 | `.gs` Source | `.gs` Bytes | `.gs` SHA-256 |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `/tmp/gs-staging-src-next-64/` | `gs_machine_domain_core` (`src/native-machine-domain.mjs`) | `bin/gs_machine_domain_core.elf` | 5,264 | `73e11688ad22996982cbf4083c5caa7c0f962e5f8df768636995c10370836b94` | `src/gs_machine_domain_core.gs` | 2,914 | `2a3eb714ff8de5a48f169411968a36deb66ac2ff641d12c9b13747dd084f0788` |
| `/tmp/gs-staging-src-next-65/` | `gs_condition_opt_core` (`src/native-condition-opt.mjs`) | `bin/gs_condition_opt_core.elf` | 6,672 | `56a3bec01b2e5e97e8d368a326f3e051b7fded7745b40eea9801b7ebadf6dcb2` | `src/gs_condition_opt_core.gs` | 3,093 | `f85d996f7d3becf6c3b3540f18de6a1aa0e8f82165d2f0cc178a648b5babdd93` |
| `/tmp/gs-staging-src-next-66/` | `gs_arithmetic_feedback_core` (`src/native-arithmetic-feedback.mjs`) | `bin/gs_arithmetic_feedback_core.elf` | 8,752 | `59bf015b46e059cb6c929d2066f1203bb75f94d6da7f540a1402b9e32bf2bc72` | `src/gs_arithmetic_feedback_core.gs` | 4,463 | `9c2b1229cbcf52faab8c9ab9daa4174ab00b84699af6b78d17841dca2591a52e` |

## Totals

- `ELF64_COUNT`: 3 (`20,688 B` total, mode `0755`)
- `GS_SRC_COUNT`: 3 (`10,470 B` total, mode `0644`)
- `JS_MJS_COUNT`: 0
- `MCPBACKUP_COUNT`: 0
- Toolchain: `stack101-s3-unblock/gen4`, zero-libc static ELF64, `INTERP=0`, `DYN_SEC=0`
