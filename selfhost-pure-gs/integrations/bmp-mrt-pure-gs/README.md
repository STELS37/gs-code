# BMP v3 & MRT Pure-GS Zero-Libc Guard

Standalone deterministic zero-libc Pure-GS subsystem verifying RFC 7854 BGP Monitoring Protocol (BMP v3) and RFC 6396 Multi-Threaded Routing Toolkit (MRT) framing and security bounds.

Does not modify `std/` and does not duplicate `bgp4-guard-pure-gs/` or `mpls-flowspec-pure-gs/`.

## Checks (42/42)

- **Group 1 (1..14):** BMP v3 common header (`version=3`, exact `msg_len`, `msg_type` allowlist `0..6`) and 42-byte per-peer header (`peer_type 0..3`, reserved `peer_flags` zero, IPv4/IPv6 address prefix consistency).
- **Group 2 (15..28):** BMP v3 `ts_usec < 1000000`, Route Monitoring, Statistics Report, Peer Down (`reason 1..5`), Peer Up, Initiation TLV bounds (truncation, overflow, `<= 16` TLVs), Termination reason TLV (`len=2`).
- **Group 3 (29..42):** Route Mirroring TLVs and RFC 6396 MRT 12-byte common header (`OSPFv2=11`, `TABLE_DUMP_V2=13`, `BGP4MP=16`, `BGP4MP_ET=17`, exact payload length, `<= 4096` guard, subtype allowlists, `BGP4MP_ET` `ts_usec < 1000000`).

## Build & Run

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bmp-mrt-pure-gs/bmp_mrt_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bmp-mrt-pure-gs/bmp_mrt_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `struct.pack("<8I", 8192, 0, 0, 0, 0, 0, 0, 0) + b"\x00" * 32768`; stdout `32,768 B` (`<8192i`). Result slots: `7936=overall`, `7937=passed`, `7938=total`, `7939=first_fail`, `7940..7942=g1..g3`, `7943=0x424D5033 ("BMP3")`.

## Latest Verification

- `DET=true` (`24,682 B`, `sha256: 418c7f21ce4fb58be5ddd6e4894e7dca33b8b65c04d509ad5a4436ec101039f7`)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: `9d59fb3b200f40a0fdee9e24d6aef38f4ae7ad454f70cb05ef546859ba8b8325`
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
