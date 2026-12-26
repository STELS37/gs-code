# MPLS Label Stack & BGP Flowspec Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security validator for:

- **RFC 3032 / RFC 5462 MPLS Label Stack**: parses 4-byte LSE entries (`20-bit label`, `3-bit TC`, `1-bit S/BOS`, `8-bit TTL`), enforces stack depth cap (`<= 8`), rejects `TTL == 0`, missing BOS, truncation, trailing bytes, `Implicit-Null (3)` on wire, reserved special-purpose labels (`4..12, 15`), `Explicit-Null (0/2)` at non-BOS, and `Router-Alert (1)` at BOS. Allows `0`, `1` (non-BOS), `2`, `13` (GAL), `14` (OAM-Alert), and normal labels (`>= 16`).
- **RFC 8955 BGP Flowspec NLRI Component Filter Guard**: supports 1-byte (`< 240`) and 2-byte (`>= 240`) length prefixes, validates strictly ascending component type ordering (`1..12`, rejecting duplicates and out-of-order types), IPv4 prefix length bounds (`<= 32`), operator byte `EO`/`AND`/`len` (`1, 2, 4, 8`) framing, and truncation/max-ops protection.

Does not modify `std/` and does not duplicate `bgp4-guard-pure-gs/` or `l2-arp-vlan-pure-gs/`.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict single-use linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile mpls_flowspec_pure_gs_gate.gs mpls_flowspec_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `mpls_flowspec_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `mpls_flowspec_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
