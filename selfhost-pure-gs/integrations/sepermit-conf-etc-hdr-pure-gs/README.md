# sepermit-conf-etc-hdr-pure-gs

Pure-GS zero-libc validator for Linux PAM `sepermit.conf(5)` (`/etc/security/sepermit.conf`) (pivoted from already-present `time-conf-etc-hdr-pure-gs`).

## Rules Verified
- Subject syntax: `<user|@group|%seuser>[:exclusive|:ignore]` with name matching `[a-zA-Z_][a-zA-Z0-9_.-]*`.
- Allowlisted options after `:`: `exclusive`, `ignore`.
- Supports `#` full-line comments, blank/whitespace-only lines, `LF` and `CRLF` line endings.
- Rejects duplicate rules via double-hashed canonical signature staged in pending rule slots + flat `dup_pair_step` scan.
- Rejects empty subjects/options, invalid subject characters, invalid options, extra tokens/colons, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, empty/comment-only configs, and oversized inputs (`>4096` bytes).

## Artifacts
- `sepermit_conf_etc_hdr_pure_gs_gate.gs` — pure-GS source (`MAGIC = 0x53455043` / `"SEPC"`, 48 deterministic self-tests).
- `sepermit_conf_etc_hdr_pure_gs_gate.elf` — static zero-libc ELF64 compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`.
- `SHA256SUMS` — SHA-256 digests for `README.md`, ELF64 binary, and `.gs` source.

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]` = `1397051459` (`"SEPC"`)
- `s[1]` = `PASS` count
- `s[2]` = `FAIL` count
- `s[3]` = `TOTAL` count (`48`)
- `s[4]` = `ALL_OK` (`1` when `PASS == 48` and `FAIL == 0`)
- `s[5]` = `TEST_MAGIC` (`1397051459`)
- `s[100 + idx]` = `1` (pass) or `0` (fail) for test index `0..47`
