# gs-code Pure-GS Cores Bundle #12 (`cores-bundle-12`)

- **Target repository path**: `selfhost-pure-gs/cores-bundle-12/` (atop `cores-bundle-11/`)
- **Compiler stack**: `stack101-s3-unblock/gen4` (`env -i PATH=""`, zero libc, static ELF64, `dynamic_section=false`, `PT_INTERP=0`)
- **Total ELF64 size**: `20,560 B` (`4,432 + 10,368 + 5,760`)
- **Total `.gs` source size**: `6,947 B` (`1,782 + 3,143 + 2,022`)
- **Bundle hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS` `6/6 OK`

## Included Cores

| Core | Source Module | Binary (`bin/`) | Bytes | Binary SHA-256 | Source (`src/`) | Bytes | Source SHA-256 | Staging Origin |
|---|---|---|---:|---|---|---:|---|---|
| `gs_repair_core` | `src/native-repair.mjs` (`38,858 B`) | `bin/gs_repair_core.elf` | `4,432` | `fc3c823bbd936faf66789c45bfce5dd658cd37aab45b0c7bdcc17c52b33ad7b0` | `src/gs_repair_core.gs` | `1,782` | `bcf1be06ae9709bffe88123813621e0047603b7e32f2b438da81887c4f3f9dfd` | `/tmp/gs-staging-src-next-19/` |
| `native_constructive_simplify_core` | `src/native-constructive-simplify.mjs` (`34,223 B`) | `bin/native_constructive_simplify_core.elf` | `10,368` | `c815d2d799bef211af864d96103eb4f7ff1653943a83f2e3f8fa0d9b423dea4f` | `src/native_constructive_simplify_core.gs` | `3,143` | `505729e113bb8e18a0a004c61b8c8652b63d7dd53d02ba6d4aee60f71db38527` | `/tmp/gs-staging-src-next-20/` |
| `gs_machine_core` | `src/native-machine.mjs` (`34,163 B`) | `bin/gs_machine_core.elf` | `5,760` | `ac4ac501281370012e3f058f341f9ac1be16dc19633934c0d7166b33b2f9b13e` | `src/gs_machine_core.gs` | `2,022` | `bfe38b1937e06a0f16f540a024ce6eed85aa68505dc00bf0db16cec728b81968` | `/tmp/gs-staging-src-next-21/` |

## Readiness

All 3 binaries are copied read-only from their source staging directories without altering `/srv/projects/gs-code/`, live `/opt/`, `src/selfhost/sha256.gs`, or prior staging directories. Ready to land as `selfhost-pure-gs/cores-bundle-12/` atop `cores-bundle-11/`.
