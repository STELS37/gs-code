# tacacs-syslog-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 8907 TACACS+ and RFC 5424 Syslog parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings; zero modifications to `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, or `radius-diameter-pure-gs/`.
- **RFC 8907 TACACS+**:
  - Exact 12-byte header, `major=0x0C`, `minor` (`0x00`/`0x01`), type allowlist (`1=Authen`, `2=Author`, `3=Acct`).
  - `seq_no` (`1..255`) with client-odd / server-even parity guard.
  - Strict flags guard: reject `UNENCRYPTED_FLAG` (`0x01`) and reserved bits; reject zero `session_id`.
  - Overflow-safe `length` check (no signed bit-31 shifts), cap `<= 1024`, exact body match.
- **RFC 5424 Syslog**:
  - `<PRI>` (`0..191`, reject leading zeros / empty / >191), `VERSION=1` followed by space.
  - Strict space-separated header fields (`TIMESTAMP`, `HOSTNAME`, `APP-NAME`, `PROCID`, `MSGID`) with NILVALUE `-`.
  - Balanced `STRUCTURED-DATA` `[id k="v"]` (max 4 elements) with strict `\\`, `\"`, `\]` escaping.
  - Reject CRLF, NUL, and control-byte log injection across the entire frame.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  tacacs_syslog_pure_gs_gate.gs \
  tacacs_syslog_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, tacacs_ok, syslog_ok, sd_ok, magic=1413567321)` (`0x54415359`, `"TASY"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `tacacs_syslog_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, `SUMMARY=(1, 44, 44, 0, 1, 1, 1, 1413567321)`, ` ms`
- 2-run stdout SHA-256 parity: ``
