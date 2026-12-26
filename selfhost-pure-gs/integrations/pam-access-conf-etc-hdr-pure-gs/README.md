# pam-access-conf-etc-hdr-pure-gs

Pure-GS zero-libc validator for Linux PAM `/etc/security/access.conf` configuration.

## Rules Verified
- Allowlisted flag keys (no `= value`): `all`, `local`, `none`, `except`, `cron`.
- Allowlisted identifier keys (`[A-Za-z0-9._-]+`): `permission`, `users`, `tty`, `netgroup`.
- Allowlisted origin/domain keys (`[A-Za-z0-9._/:+-]+`): `origins`, `rhost`, `domain`.
- Supports `#` full-line comments, blank/whitespace-only lines, `LF` and `CRLF` line endings, and optional missing trailing newline at EOF.
- Rejects duplicate keys via a staged pending key-bit slot flushed into the seen bitmask only on valid EOL (no bit-31 shifts).
- Rejects unknown keys, missing/empty values, `= value` or trailing tokens on flag keys, invalid identifier or origin/domain characters, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, empty/comment-only configs, and oversized inputs (`>4096` bytes).

## Artifacts
- `pam_access_conf_etc_hdr_pure_gs_gate.gs` — pure-GS source (`MAGIC = 0x50414343` / `"PACC"`, 48 deterministic self-tests).
- `pam_access_conf_etc_hdr_pure_gs_gate.elf` — static zero-libc ELF64 compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`.
- `SHA256SUMS` — SHA-256 digests for `README.md`, ELF64 binary, and `.gs` source.

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]` = `1346454339` (`"PACC"`)
- `s[1]` = `PASS` count
- `s[2]` = `FAIL` count
- `s[3]` = `TOTAL` count (`48`)
- `s[4]` = `ALL_OK` (`1` when `PASS == 48` and `FAIL == 0`)
- `s[5]` = `TEST_MAGIC` (`1346454339`)
- `s[100 + idx]` = `1` (pass) or `0` (fail) for test index `0..47`
