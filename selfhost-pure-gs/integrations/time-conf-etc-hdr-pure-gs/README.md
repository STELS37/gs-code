# time-conf-etc-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux PAM `time.conf(5)` (`/etc/security/time.conf`).

## Rules Verified
- Rule syntax: `services;ttys;users;times` (exactly 4 non-empty semicolon-separated fields).
- Comments & whitespace: full-line `#` comments, blank lines, optional spaces/tabs around `;`, `LF` and `CRLF` line endings.
- Rejections: empty fields (`services`, `ttys`, `users`, `times`), missing `;`, extra `;` (5th field), duplicate rules (double-hashed signature in staged pending slots + flat `dup_pair_step` pass), bare `CR`, control bytes (except `HT`/`LF`/`CR`) and `DEL`, empty/whitespace-only/comment-only input, oversized input (`> 4096` bytes).

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]`: `0x54494D45` (`"TIME"`, `1414090053`)
- `s[1]`: `PASS` count
- `s[2]`: `FAIL` count
- `s[3]`: `TOTAL` count (`48`)
- `s[4]`: `ALL_OK` (`1` iff `PASS == 48 && FAIL == 0`)
- `s[5]`: `TEST_MAGIC` (`0x54494D45`)
- `s[100..147]`: per-test result (`1` = PASS, `0` = FAIL)

## Deterministic Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  time_conf_etc_hdr_pure_gs_gate.gs time_conf_etc_hdr_pure_gs_gate.elf \
  --region-result --geo 8192,0,0,0,0,0,0,0
{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  timeout 3s env -i PATH="" ./time_conf_etc_hdr_pure_gs_gate.elf
```
