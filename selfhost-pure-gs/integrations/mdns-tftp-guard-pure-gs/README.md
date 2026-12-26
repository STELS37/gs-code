# mdns-tftp-guard-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 1350/2347 TFTP and RFC 6762/6763 mDNS/DNS-SD parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings; zero modifications to `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, or `dns-edns0-pure-gs/`.
- **RFC 1350 / 2347 TFTP**:
  - Opcode allowlist (`1=RRQ`, `2=WRQ`, `3=DATA`, `4=ACK`, `5=ERROR`, `6=OACK`).
  - Null-terminated filename (`1..128` B, printable ASCII, reject leading `/` or `\`, reject `..` traversal).
  - Mode allowlist (`octet` / `netascii`, case-insensitive ASCII).
  - RFC 2347 `blksize` option bounds (`8..65464`, digits only).
  - `DATA` (`4..516` B, block >= 1), `ACK` (exact `4` B), `ERROR` (code `0..7`, printable message), `OACK` (`blksize` guard).
- **RFC 6762 / 6763 mDNS / DNS-SD**:
  - 12-byte header checks (`QDCOUNT <= 8`, `ANCOUNT <= 8`, `QDCOUNT + ANCOUNT <= 16`).
  - Compression pointer loop/forward/OOB guard (max 4 jumps, target `< cur_offset`).
  - Label bounds (`1..63` B, total `<= 253` B, printable ASCII), strict `.local` suffix check.
  - QU / cache-flush bit (`qclass & 0x8000` / `class & 0x8000`, no signed bit-31 shifts).
  - DNS-SD TXT record `key=value` bounds and control-byte sanitization.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  mdns_tftp_guard_pure_gs_gate.gs \
  mdns_tftp_guard_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, tftp_ok, mdns_ok, dnssd_ok, magic=1296323654)` (`0x4D445446`, `"MDTF"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `mdns_tftp_guard_pure_gs_gate.elf` (`21402` bytes, SHA-256 `0a8b94eab679303ea0e30dedb8f8db81dc25812e6d71f65797250b4cbf8314a4`)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, `SUMMARY=(1, 44, 44, 0, 1, 1, 1, 1296323654)`, `0.9 ms`
- 2-run stdout SHA-256 parity: `6a0939503fbf0faad927142ba445e7bfabe58427febf3fa90daa5890f08d655e`
