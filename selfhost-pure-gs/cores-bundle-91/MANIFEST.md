# `gs-code` Staging `bundle-91`

Assembled on `de3` from three verified pure-GS zero-libc static ELF64 cores (`stack98-rc/gen4`, `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf`).

| Core | Source `.mjs` | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-271` | `generated/native-curve.mjs` | 896 | `d1a2b8efcafe14c651f20a526453762f2e11a1cce0cd024b31391f126fba34cf` | 3,216 | `45e94edb81f93ddee137d72feb75e078c5a9a4a53da150f035cffdd85da6d487` |
| `next-272` | `generated/native-path.mjs` | 866 | `13a940c57ac76db6f0c69e9392c4281a121a7958c4177a0027087e097f2949b2` | 3,296 | `d386a38d5cc2b1a240c0fca26489cce36eb6fdb14dc214bf36b504f2ac6f12e2` |
| `next-273` | `generated/native-layout.mjs` | 1,061 | `febbbe86da31970765e9066cfb5eaec02c2c8fd27a20dc8f2ba0ab0a99c2d47f` | 3,792 | `7425b14c8af75b0e3185c27b4ee2cbd3a698083d1a06ae9a423eafd25b3a9dd1` |

Totals: `2,823 B` pure-GS source, `10,304 B` static ELF64 (`ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
Verification: `verify_all_3.sh` (zero-Python, using `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` and `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`).
