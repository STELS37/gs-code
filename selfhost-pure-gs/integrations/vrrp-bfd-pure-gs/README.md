# VRRPv3 & BFD Control Packet Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for:

- **RFC 5798 VRRPv3 (IPv4 & IPv6)**: enforces `ver == 3`, `type == 1` (ADVERTISEMENT), `VRID` in `1..255`, `priority` bounds (`0..255`, rejecting spoofed address-owner `255` when `allow_owner == 0`), `Count IPvX Addrs >= 1` (`<= 16`), exact packet length (`8 + 4*count` IPv4 / `8 + 16*count` IPv6), reserved nibble `0`, `MaxAdverInt >= 1`, and real **RFC 1071** ones'-complement pseudo-header checksum (`proto=112`) verification.
- **RFC 5880 BFD Control Packet**: enforces `ver == 1`, `Diag` in `0..8`, `Sta` in `0..3`, exact `length == 24`, `DetectMult >= 1`, non-zero `MyDiscriminator`, non-zero `YourDiscriminator` in `Init`/`Up` states (strict mode), rejects `P`+`F` flags set together and reserved `M` bit (`1`), and rejects zero `DesiredMinTX` / `RequiredMinRX` timers when active.

Does not modify `std/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile vrrp_bfd_pure_gs_gate.gs vrrp_bfd_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `vrrp_bfd_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `vrrp_bfd_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
