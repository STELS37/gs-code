# ngc-gamecube-bnr-pure-gs

Standalone deterministic Pure-GS zero-libc Nintendo GameCube `opening.bnr` (`BNR1`/`BNR2`) 6496-byte banner header and metadata validator gate (`BL-051`).

## Coverage

- 32-byte header (`0x00..0x1F`): `buf_len >= 32` (`err=1`), exact 4-byte ASCII magic `"BNR1"` or `"BNR2"` (`err=2`), 28-byte zero padding `0x04..0x1F` (`err=3`).
- Two validation modes:
  - `mode=0` (metadata slice): `32 + meta_count * 320` bytes (`BNR1`: 1 record = `352` B; `BNR2`: `1..6` records = `352..1952` B).
  - `mode=1` (full `BNR1`): `32` B header + `6144` B RGB5A3 icon (`96 * 32 * 2`) + `320` B metadata = `6496` B (`err=4` on size mismatch or `BNR2`).
- Strict ASCII metadata check across 320-byte record(s) (`short_title` 32B, `short_maker` 32B, `full_title` 64B, `full_maker` 64B, `description` 128B): allows NUL (`0x00`), LF (`0x0A`), CR (`0x0D`), and printable ASCII (`0x20..0x7E`), rejecting control/non-ASCII bytes (`err=5`) with exact offending offset.
- Strict single-use linear `s:ints`, flat `iterate`, zero recursion, zero libc dependencies, `44/44` self-test vectors.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ngc-gamecube-bnr-pure-gs/ngc_gamecube_bnr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ngc-gamecube-bnr-pure-gs/ngc_gamecube_bnr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, meta_ok=1, abi_ver=1, magic=0x424e5231)`.
2-run SHA-256 output parity: `ceb63eaa553b8d74d372aa6ab608e27e6935baaf141e37e1f266e6c8c42cff6d`.
