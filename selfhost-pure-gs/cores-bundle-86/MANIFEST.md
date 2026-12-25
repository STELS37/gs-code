# `gs-code` Staging `bundle-86`

Assembled on `de3` from three verified pure-GS zero-libc static ELF64 cores (`stack101-s3-unblock/gen4`).

| Core | Source `.mjs` | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-256` | `native-dataflow.mjs` | 1,132 | `f16d056cd2f59eae8b05dd80e11d0f362cb0ae1a03357c7a844b2ec8b14355ff` | 4,464 | `8d73f5b8d3b0eb0107267d2bb451bb9ff9f93643184dca4f675d0f9c59870486` |
| `next-257` | `source-location.mjs` | 1,358 | `604ea0e3e0365d08ef534eebcd1a70858c2e036cc1b4c402e48f404ddb38fda8` | 4,784 | `c088bbb976c57d031bdc5f72963011a18861057bd49d4a114d5d3cc8c02d08c6` |
| `next-258` | `native-linear-checker-format.mjs` | 1,802 | `607175de71b987a06851a19838322b0ea19b9b457c17b96538b0211ca37ad105` | 5,584 | `43640f3d1ba70889ad3af4f0e64d6e7de80b22a6e743354ff78fc9b73f284ea6` |

Totals: `4,292 B` pure-GS source, `14,832 B` static ELF64 (`ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
Verification: `verify_all_3.sh` (zero-Python, using `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` and `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`).
