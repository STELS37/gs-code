# OSPFv3 & IS-IS Pure-GS Zero-Libc Guard

Standalone deterministic zero-libc Pure-GS subsystem verifying RFC 5340 OSPFv3 IPv6 (16-byte common header, 20-byte LSA header bounds) and ISO/IEC 10589 / RFC 5308 IS-IS common header and TLV framing.

Does not modify `std/` and does not duplicate `ospfv2-lsa-guard-pure-gs/`.

## Checks (42/42)

- **Group 1 (1..14):** OSPFv3 common header (`version=3`, `type 1..5`, exact `packet_len >= 16`, `router_id != 0`, `zero == 0`).
- **Group 2 (15..28):** OSPFv3 20-byte LSA header (`age <= 3600`, `adv_router != 0`, `length >= 20` in-bounds) and IS-IS PDU allowlist (L1/L2 IIH, LSP, CSNP, PSNP).
- **Group 3 (29..42):** IS-IS common header (`intradomain_rp_disc == 0x83`, `version_proto_id_ext == 1`, `version == 1`, `id_len <= 8`, `hdr_len >= 8`, reserved `pdu_type` bits zero) and TLV framing bounds (truncation, overflow, `<= 32` TLVs).

## Latest Verification

- `DET=true` (` B`, `sha256: `)
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- `env -i PATH=""` 2-run SHA-256 parity: ``
- `42/42 PASS` (`overall=1`, `first_fail=0`, `g1=1 g2=1 g3=1`)
