# systemd-mount-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 systemd `.mount` unit INI validator.

## Format & Rules
- Sections: `[Unit]`, `[Mount]` (required), `[Install]`.
- `[Unit]` keys: `Description`, `After`, `Requires`, `Before`.
- `[Mount]` keys: `What`, `Where` (must start with `/`), `Type`, `Options`, `TimeoutSec` (digits or `infinity`), `DirectoryMode` (3- or 4-digit octal `0..7`), `SloppyOptions`, `LazyUnmount`, `ReadWriteOnly`, `ForceUnmount` (`true`/`false`/`yes`/`no`/`1`/`0`).
- `[Install]` keys: `WantedBy`, `RequiredBy`.
- Supports `#`/`;` comments, blank lines, optional spaces around `=`, and `LF`/`CRLF` line endings.
- Rejects missing `[Mount]`, unknown sections/keys, wrong-section keys, keys before any section, unclosed/empty sections, invalid `Where`/octal/boolean/`TimeoutSec`, missing `=`, bare CR, control bytes, empty input, and oversized input (`> 512` B).
- Output magic: `0x534D4E54` (`"SMNT"` = `1397575252`).

## Deterministic Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-mount-ini-hdr-pure-gs/systemd_mount_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-mount-ini-hdr-pure-gs/systemd_mount_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- `ELF_SIZE`: `41306` bytes
- `ELF_SHA256`: `9f3865083ccd2853cbc5762673f82f64023709163c8dcf8471bd77479e5dce6c`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test vectors: `44/44 PASS` (22 valid, 22 invalid)
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `73e0d1ad1b0cf477d6540a9c5b20acb802d419c381f15f83e4225d38542d2350`

## Region ABI (`8192` i32 words = `32768` B LE)
- `s[0..511]`: input ASCII bytes (max `512` bytes)
- `s[1024..1051]`: parser state and scratch
- `s[2048..2111]`: key buffer (max `64` bytes)
- `s[2176..2303]`: value buffer (max `128` bytes)
- `s[2304..2367]`: section buffer (max `64` bytes)
- `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=1397575252)`
- `s[7944..7987]`: 44 per-check PASS(`1`)/FAIL(`0`) flags
