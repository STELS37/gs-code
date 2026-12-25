# `gs-code` Staging `bundle-92`

Assembled on `de3` from three verified pure-GS zero-libc static ELF64 cores (`stack98-rc/gen4`, `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf`).

| Core | Source `.mjs` | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-274` | `generated/native-parser.mjs` | 1,778 | `89d1fa99040543647c187b5eafaf750bf0de5d9c11f672dc0e6ecc30f573d0b4` | 6,000 | `ee3f22ca21bff34cd9293404cb8259b437d00f6871af1b6c5a8a25354650c3c0` |
| `next-275` | `generated/native-syntax.mjs` | 1,138 | `f66ec4a9aa51491dd43428c67b7b0250f1ce7ed85bf44019471fa953f6357b37` | 5,024 | `8087274a64b3593015db45c1cb259cd483789c3497e8b73316b3b0d29ef2b6ec` |
| `next-276` | `generated/native-graph.mjs` | 1,241 | `62aa316272486ce404f7494b677e7dcc42388ac4c8575f6fd97569b588b310be` | 3,792 | `628650fdbd51c72a0a9fa6e0f0b0b6297b0b928f06ce838c59d4400c438960fd` |

Totals: `4,157 B` pure-GS source, `14,816 B` static ELF64 (`ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
Verification: `verify_all_3.sh` (zero-Python, using `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` and `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`).
