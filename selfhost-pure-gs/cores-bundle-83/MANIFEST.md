# `gs-code` Staging `bundle-83`

Assembled on `de3` from three verified pure-GS zero-libc static ELF64 cores (`stack101-s3-unblock/gen4`).

| Core | Source `.mjs` | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-247` | `native-machine-values.mjs` | 2,206 | `fdfa79c54ebe87e2e0f5c48b171053e29fb911b4f8f22de6769d544547cf397e` | 7,792 | `9341fdfefac2c21d3aae35dbe130afde39b3d4b46391733e5adbab4641ff0ff1` |
| `next-248` | `native-integer-box.mjs` | 3,083 | `49c0b7a294a4fb44a2bb72a1167d05d890789350580b31166f7470e061271d0f` | 8,320 | `4e35ad01477fbae10243615b334381ee4d12e68b6db1339860909ff70c20190f` |
| `next-249` | `native-raster-resolution.mjs` | 1,925 | `d585218ead67a72de5606d763971bb6e0714d6a7d715f23ef0f57898c05ba537` | 5,104 | `9dae47e2fe0423a1fae88140d109d1899ec1988e35b103b0d095c23dbfd4f84c` |

Totals: `7,214 B` pure-GS source, `21,216 B` static ELF64 (`ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
Verification: `verify_all_3.sh` (zero-Python, using `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` and `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`).
