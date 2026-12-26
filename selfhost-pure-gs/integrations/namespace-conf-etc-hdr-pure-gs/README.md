# namespace-conf-etc-hdr-pure-gs

Pure-GS zero-libc validator for Linux PAM `namespace.conf(5)` (`/etc/security/namespace.conf`) polyinstantiated directory configuration.

## Rules Verified
- Exactly 4 non-empty whitespace-separated columns per rule line: `<polydir> <instance_prefix> <method> <list_of_users>`.
- Allowlisted base methods: `user`, `context`, `level`, `both`, `tmpfs` (optional `:opts` suffix).
- Supports `#` full-line comments, blank/whitespace-only lines, `LF` and `CRLF` line endings.
- Rejects duplicate rules (double-hashed canonical 4-column signature staged in pending rule slots + flat `dup_pair_step` scan; leading/trailing whitespace normalized, single sentinel separator between columns).
- Rejects bare `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, empty/comment-only configs, incomplete or extra columns (including CRLF-terminated incomplete lines), invalid methods, and oversized inputs (`>4096` bytes).

## Artifacts
- `namespace_conf_etc_hdr_pure_gs_gate.gs` — pure-GS source (`MAGIC = 0x4E534346` / `"NSCF"`, 48 deterministic self-tests).
- `namespace_conf_etc_hdr_pure_gs_gate.elf` — static zero-libc ELF64 compiled with `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result --geo 8192,0,0,0,0,0,0,0`.
- `SHA256SUMS` — SHA-256 digests for `README.md`, ELF64 binary, and `.gs` source.

## Output ABI (`s:ints`, `nw=8192`)
- `s[0]` = `1314079558` (`"NSCF"`)
- `s[1]` = `PASS` count
- `s[2]` = `FAIL` count
- `s[3]` = `TOTAL` count (`48`)
- `s[4]` = `ALL_OK` (`1` when `PASS == 48` and `FAIL == 0`)
- `s[5]` = `TEST_MAGIC` (`1314079558`)
- `s[100 + idx]` = `1` (pass) or `0` (fail) for test index `0..47`
