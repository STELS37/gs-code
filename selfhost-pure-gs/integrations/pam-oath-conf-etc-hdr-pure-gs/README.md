# pam-oath-conf-etc-hdr-pure-gs

Pure-GS zero-libc validator for Linux PAM `pam_oath` (`/etc/users.oath`) OTP authentication configuration.

## Rules Verified
- Allowlisted token types: `HOTP`, `HOTP/T30`, `HOTP/T60`, `HOTP/E`, `HOTP/T30/6`, `HOTP/T30/8`.
- 4-column whitespace syntax: `<token_type> <username> <pin_or_dash> <hex_secret>`.
- Username charset: `[A-Za-z0-9._-]+`.
- PIN: exact `-` (no PIN) or `[A-Za-z0-9._-]+` (rejects `--`, `-1`, punctuation).
- Secret key: non-empty even-length hexadecimal string `[0-9A-Fa-f]+`.
- Supports `#` full-line comments, blank/whitespace-only lines, `HT`/`SP` separators, `LF` and `CRLF` line endings, and optional missing trailing newline at EOF.
- Rejects duplicate usernames via a staged pending slot (`pend_active`/`pend_h1`/`pend_h2`) flushed into the seen table only on valid EOL (dual modular hashes, no bit-31 shifts, flat read-only 8-slot lookup).
- Rejects unknown token types, wrong field counts / trailing tokens / inline `#`, bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, empty/comment-only configs, and oversized inputs (`>4096` bytes).

## Artifacts
- `pam_oath_conf_etc_hdr_pure_gs_gate.gs` — pure-GS source (`MAGIC = 0x4F415448` / `"OATH"`, 48 deterministic self-tests).
- `pam_oath_conf_etc_hdr_pure_gs_gate.elf` — static zero-libc ELF64 compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`.
- `SHA256SUMS` — SHA-256 digests for `README.md`, ELF64 binary, and `.gs` source.

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]` = `1329681480` (`"OATH"`)
- `s[1]` = `PASS` count
- `s[2]` = `FAIL` count
- `s[3]` = `TOTAL` count (`48`)
- `s[4]` = `ALL_OK` (`1` when `PASS == 48` and `FAIL == 0`)
- `s[5]` = `TEST_MAGIC` (`1329681480`)
- `s[100 + idx]` = `1` (pass) or `0` (fail) for test index `0..47`
