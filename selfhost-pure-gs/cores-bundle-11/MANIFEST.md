# GS-Code Pure-GS Cores Bundle #11 (`cores-bundle-11`)

Staged in `/tmp/gs-staging-src-bundle-11/` on `de3` for landing atop `cores-bundle-10/`.
Compiled on `stack101-s3-unblock/gen4` (`env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).

## Contents

| Binary (`bin/`) | Bytes | SHA-256 | Source (`src/`) | Origin staging |
| --- | ---: | --- | --- | --- |
| `native_tensor_qwen4_core.elf` | 9,968 | `20008d9e7f82faed6821774864f5e7526f75f92081e69b14bd677beabfe3fcc9` | `native_tensor_qwen4_core.gs` (`215fe5c4b418d48426502138e134757cbac5d6e51b767955e89164ba5bf8c287`) | `/tmp/gs-staging-src-next-16/` |
| `gs_primary_directory_core.elf` | 4,302 | `8bf9c7fdd39d3a15813a64cf7662f7f2de7d53165aa4dbef349547bfb406e454` | `gs_primary_directory_core.gs` (`8e937e9a77c1eb53b321beff724f65fbd49d3bc086aa95a6c7fa1cdc35803ddb`) | `/tmp/gs-staging-src-next-17/` |
| `native_machine_verify_core.elf` | 11,360 | `21b00330d6097b66d68229b29948d1e67eb5eb724400c75e148896076cfbba33` | `native_machine_verify_core.gs` (`6c8b3a37f9b17e4b022f694cb4e97df86100d124042e374367a2effaef451837`) | `/tmp/gs-staging-src-next-18/` |

Total ELF64 payload: `25,630 B` (`9,968 + 4,302 + 11,360`).

## Verification

- `SHA256SUMS`: `6/6 OK` (`e010984bcfeaca9b313ade6be5092cc874c16ec2d750915b4e3c1fbe5d2ffa86`)
- `ELF64_COUNT=3/3`, `ZERO_LIBC_COUNT=3/3`, `DYN_SEC=0`, `INTERP_COUNT=0`
- `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- `ALL_3_SMOKE=PASS` (`env -i PATH=""`: qwen4 `33554432`, primary_directory `0`, machine_verify `65536`)
