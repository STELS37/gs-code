# Pure-GS Zero-Libc Cisco CDP v1/v2 Header, Checksum & TLV Validator

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/cisco-cdp-tlv-hdr-pure-gs/`.
Distinct from `lldp-cdp-pure-gs/` (which covers IEEE 802.1AB LLDP TLV framing). Zero edits to `std/`.

## Artifacts
- `cisco_cdp_tlv_hdr_pure_gs_gate.gs` — strict linear `s:ints` S1 source (flat `iterate(...)`, zero recursion, no bit-31 signed shifts).
- `cisco_cdp_tlv_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`15866` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Validation Rules
- Fixed 4-byte BE header: `version` in `{1, 2}`, `ttl` `0..255`, BE16 `checksum` verifying RFC 1071 16-bit ones-complement sum over entire frame equals `0xFFFF` (with odd-length high-byte padding).
- Flat TLV walk: `BE16 type` in `0x0001..0x001F` or `0x1000..0x1003`, `BE16 length >= 4`, `offset + length <= buf_len`, exact consumption of `buf_len`.
- Device ID (`0x0001`) printable ASCII (`0x20..0x7E`) enforcement when present.

## Verification
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/cisco-cdp-tlv-hdr-pure-gs/cisco_cdp_tlv_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/cisco-cdp-tlv-hdr-pure-gs/cisco_cdp_tlv_hdr_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- Runtime (`env -i PATH=""`): `44/44 PASS` (`overall_ok=1, total=44, pass=44, fail=0, grpA=16, grpB=14, grpC=14, magic=0x43445031`)
- ELF64 SHA-256 (2x det-compile): `b95de8af27232820182162ce7e957d250dcb3b6260a38a644dc5f5c4af411c6f`
- 2-run output SHA-256 parity (`32,768 B`): `6bc20f47989bb21d9edcc7d05beb0bcd23f0591a1a9bee74ac7de328dc35d2af`
