# http-auth-problem-pure-gs

Standalone deterministic Pure-GS zero-libc HTTP Authentication (`Basic` RFC 7617, `Bearer` RFC 6750, `Digest` RFC 7616) parser & security validator and RFC 9457 / 7807 `Problem Details` guard.

## Files

- `http_auth_problem_pure_gs_gate.gs` — strict linear `s:ints` policy engine & 40-check self-verifying gate (no recursion, no linear binding reuse, zero `std/` changes).
- `http_auth_problem_pure_gs_gate.elf` — deterministic ELF64 zero-libc binary (`197834` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- `SHA256SUMS` — SHA-256 checksums for gate source, binary, and README.

## Deterministic Build

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/http-auth-problem-pure-gs/http_auth_problem_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http-auth-problem-pure-gs/http_auth_problem_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

## Runtime ABI

- Input (stdin): `struct.pack("<Q", 8192) + bytes(32768)`
- Output (stdout):
  - Summary `<8i` at byte offset `31744` (`s[7936..7943]`): `(overall_ok, passed, total, last_fail, auth_ok, problem_ok, abi_ver, magic)` where `abi_ver=1` and `magic=0x41555448` (`"AUTH"` / `1096111176`).
  - Per-check flags `<40i` at byte offset `31776` (`s[7944..7983]`).

## Policy Coverage (40/40 PASS)

- **Checks 1–10 (`Basic` RFC 7617):** valid Base64 (`user:pass`, padded `abc:def`), empty header (`err=1`), CRLF/control byte (`err=2`), unknown scheme (`err=3`), invalid Base64 char/length (`err=4`), missing colon / empty username (`err=5`), NUL byte in decoded payload (`err=2`).
- **Checks 11–20 (`Bearer` RFC 6750):** valid `token68`, empty token (`err=1`), whitespace smuggling (`err=6`), CRLF (`err=2`), disallowed chars `<` / `;` (`err=6`), non-trailing `=` (`err=6`), 1-char minimal token, trailing `==`, oversized length `> 256` (`err=6`).
- **Checks 21–30 (`Digest` RFC 7616 strict mode):** valid strict mask (`realm`, `nonce`, `uri`, `response`, `nc`, `cnonce`, `qop=auth`, `algorithm=SHA-256`), reject weak `MD5` (`err=7`), require `SHA-256` and `qop=auth` (`err=8`), require each mandatory field (`err=9`).
- **Checks 31–40 (`Problem Details` RFC 9457 / 7807):** valid `401` and `503` boundary, invalid `status` `200`/`600` (`err=10`), missing `type`/`title` (`err=11`), XSS `<` in `detail` (`err=12`), secret leakage `Bearer ` / `password=` in `detail` (`err=13`), LF control byte in `instance` (`err=2`).

## Verification Snapshot

- Binary size: `197834` bytes
- Binary SHA-256: `27528cb19dd1c46034d0ded2238e53b2bc87786111178b7ce5c06f0ba2c60cbc`
- Execution under `env -i PATH=""`: `SUMMARY=(1, 40, 40, 0, 1, 1, 1, 1096111176)`, `rc1=0 rc2=0`, 2-run parity `True`
- Output SHA-256: `3b66be3f1d1519df5aa03a84e45b5d4821d3cd15fc0c297707dc1a8494b99e72`
