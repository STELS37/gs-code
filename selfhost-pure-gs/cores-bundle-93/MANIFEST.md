# `gs-code` Staging `bundle-93` (Zero-Python)

Assembled on `de3` from three verified pure-GS zero-libc static ELF64 cores (`stack98-rc/gen4`, `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf`).

| Core | Source `.mjs` | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-277` | `generated/native-types.mjs` | 2,215 | `e385e2517802e7d331ea18d0090f3aad93d0dfbf6badec2d769d11505d0dcfde` | 6,672 | `6d951533757d3e89da602206d0ad681ae721529c5a8ffc107b0b15d77524a831` |
| `next-278` | `generated/native-state-directory.mjs` | 1,720 | `01e2a38d49dc707d9706c1f2ca1d4d7fdf8ea5a9eed35a446ff48df6f8ce05bd` | 5,296 | `5505af09d7cde7f1269fd9cd4b7b6f6f82be402b756c3a174ab6a171d1b17177` |
| `next-279` | `generated/native-semantics.mjs` | 1,919 | `091d9023f0de8b276815f50ac86db160d121907fcbf950022f2619e0e8e1f949` | 8,208 | `0b75395256ff7e7652f7321566eba9fe79167a41fd25f5e3e916ff7b48eb3b98` |

Totals: `5,854 B` pure-GS source, `20,176 B` static ELF64 (`ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
Verification: zero-Python `verify_all_3.sh` using pure-GS `gs_bundle_gate.elf` + `gs_verify_all_3.elf`.
