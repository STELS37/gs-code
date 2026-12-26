# inputrc-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for GNU Readline `/etc/inputrc` configuration files.

## Rules Verified
- Directive format: `set <var> <value>` (optional leading/trailing spaces or tabs).
- Allowlisted variables (unique across file via staged pending slot `206` flushed into seen slots `220 + kid`):
  - `editing-mode` (`emacs` | `vi`, case-insensitive)
  - `bell-style` (`none` | `visible` | `audible`, case-insensitive)
  - Boolean (`on` | `off`, case-insensitive): `completion-ignore-case`, `show-all-if-ambiguous`, `enable-bracketed-paste`, `mark-symlinked-directories`, `colored-stats`, `menu-complete-display-prefix`, `horizontal-scroll-mode`, `meta-flag`, `input-meta`, `output-meta`
- Comments & whitespace: full-line `#` comments, blank lines, `LF` and `CRLF` line endings.
- Rejections: unknown directives, unknown variables (case-sensitive), duplicate variables, invalid values, extra trailing tokens, missing variable or value, bare `CR`, control bytes (except `HT`/`LF`/`CR`) and `DEL`, empty/whitespace-only/comment-only input, oversized input (`> 4096` bytes).

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]`: `0x494E5052` (`"INPR"`, `1229869138`)
- `s[1]`: `PASS` count
- `s[2]`: `FAIL` count
- `s[3]`: `TOTAL` count (`48`)
- `s[4]`: `ALL_OK` (`1` iff `PASS == 48 && FAIL == 0`)
- `s[5]`: `TEST_MAGIC` (`0x494E5052`)
- `s[100..147]`: per-test result (`1` = PASS, `0` = FAIL)

## Deterministic Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  inputrc_etc_hdr_pure_gs_gate.gs inputrc_etc_hdr_pure_gs_gate.elf \
  --region-result --geo 8192,0,0,0,0,0,0,0
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./inputrc_etc_hdr_pure_gs_gate.elf
```
