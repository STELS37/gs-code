# Pure-GS Subsystem: `base64-url` (RFC 4648)

- **Source**: `base64_url.gs` (RFC 4648 Standard `+`/`/` + URL-safe `-`/`_`, padded & unpadded encode/decode, strict canonical trailing-bit validation).
- **Use Cases**: HTTP Basic Auth, JWT/OAuth2, encrypted envelope tokens (AES-GCM/Fernet), PEM/DER/WireGuard keys, webhook payloads.
- **Binary**: `bin/base64_url.elf` (`25,173 B`, `DET=true`, `ZERO_LIBC=true`, SHA-256 `cfbc4eddf45a8d59df21c26de253e66062b73b6d5692195a2f710cb44745238b`).
- **ABI**: `--ordinal -1 --regions 1 --geo 2048,0,0 --scalars 5 --bool-mask 0 --region-result` (`mode: 0=std_enc, 1=url_enc, 2=std_dec, 3=url_dec; in_len; flags: 0=padded, 1=unpadded; rsv0=0; rsv1=0`; input `s[0..1023]`, output `s[1024..2039]`, status `s[2040]=ok, s[2041]=out_len, s[2042]=err`).
- **Verification (`env -i PATH=""`)**: `67/67 PASS` (all RFC 4648 Section 10 vectors, binary `0x00..0xff`, padded & unpadded, fail-closed negative checks).
