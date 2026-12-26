# systemd-networkd-sfq-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.network(5)` `[StochasticFairnessQueueing]` INI configuration sections.

## Validated Rules
- `[StochasticFairnessQueueing]` (required, >=1 key, no duplicates; keys before section and unknown/malformed sections rejected).
- Allowlisted keys (no duplicates): `Parent` (`root|clsact|ingress` or TC handle `maj:min`), `Handle` (TC handle `maj:min`), `PerturbPeriodSec` (duration `[0-9.a-z]`, 1..15 chars).
- Syntax & errors: `#`/`;` comments, blank lines, `LF`/`CRLF`, whitespace around `=`, trailing whitespace trimmed, internal whitespace gap rejected, bare `CR`, trailing `CR`, control bytes (except `HT`/`LF`/`CR`), `DEL`, non-ASCII, empty / >240 B rejected.

## Verification
- Compiler: `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Magic: `0x53465151` (`"SFQQ"`)
- Determinism: `DET=true`
- Binary: `systemd_networkd_sfq_hdr_pure_gs_gate.elf` (96154 B, sha256 `8b49d4b4b0fcabe97f7e0067ba42769b8aa3675cec98f8dae40b5e0dfbf3d33d`)
- Source: `systemd_networkd_sfq_hdr_pure_gs_gate.gs` (sha256 `1b9419493064046f88d19756c7cbe30ca909f5c5c2c99173e2d8aa22da800c86`)
- Linkage: `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-tests: `48/48 PASS`, 2-run `env -i PATH=""` stdout parity `3ffa6d03e528eeada055a8575a1ea3c63efa4a680e7107e8ad7a50df8b75ebfb`
