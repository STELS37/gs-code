# Staging Bundle #32 (`cores-bundle-32` candidate)

Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`)
Properties: zero-libc static ELF64, `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Included Cores (3/3)

1. **`next-79` — `gs_language_dispatch_core`**
   - Source module: `/srv/projects/gs-code/src/native-language-dispatch.mjs` (`13,428 B`, `209 L`, `io=0`)
   - Binary: `bin/gs_language_dispatch_core.elf` (`5,552 B`, `5767d9926306b3d09ea88533578033f315de6ca4a548841379c2a22ef8536f22`)
   - Pure-GS: `src/gs_language_dispatch_core.gs` (`3,424 B`, `c10c5b306fd5cae1c161ca9a55b66e480bd9a63aeb16933477ee2b099ca9b5d9`)
   - Parity: `PARITY=PASS 38/38` (`0.408 ms` vs `44.589 ms`, `109.36x`)

2. **`next-80` — `gs_machine_region_verify_core`**
   - Source module: `/srv/projects/gs-code/src/native-machine-region-verify.mjs` (`13,423 B`, `217 L`, `io=0`)
   - Binary: `bin/gs_machine_region_verify_core.elf` (`5,968 B`, `14112be1ae400b449d3f4bbc89bd21ef7094d99dbdb9f6f3499cddd6f606049e`)
   - Pure-GS: `src/gs_machine_region_verify_core.gs` (`3,366 B`, `66c36c4d43fad7b8da90ec530bbf058ad939e8188878ea32e515062d977093d0`)
   - Parity: `PARITY=PASS 54/54` (`1.338 ms` vs `32.450 ms`, `24.25x`)

3. **`next-81` — `gs_app_session_core`**
   - Source module: `/srv/projects/gs-code/src/native-app-session.mjs` (`13,312 B`, `211 L`, `io=0`)
   - Binary: `bin/gs_app_session_core.elf` (`7,424 B`, `730246e64326630caec0aa6cc1ca123dccf2bcc8a802bdddb2bec6edc36fc5cb`)
   - Pure-GS: `src/gs_app_session_core.gs` (`4,068 B`, `5d12c3d9320373815c60e2c372a2ae89ddd3ff6871543c2991061db7aa46343d`)
   - Parity: `PARITY=PASS 54/54` (`0.345 ms` vs `32.116 ms`, `93.18x`)

## Totals
- ELF64 binaries: `3/3` (`18,944 B`)
- Pure-GS sources: `3/3` (`10,858 B`)
- Total parity cases: `146/146 PASS`
