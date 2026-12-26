# openpgp-armor-pure-gs

Standalone deterministic Pure-GS zero-libc OpenPGP (RFC 4880 / RFC 9580) ASCII Armor parser, CRC-24 verifier, old/new-format packet header framer (including partial body lengths), and signature v4/v6 subpacket security guard.

## Files

- `openpgp_armor_pure_gs_gate.gs` — Pure-GS source (zero recursion, strict single-use linear `s:ints` passing, zero edits to `std/`).
- `openpgp_armor_pure_gs_gate.elf` — Deterministic zero-libc ELF64 gate (`399,034` B, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for `README.md`, `openpgp_armor_pure_gs_gate.gs`, and `openpgp_armor_pure_gs_gate.elf`.

## Scope & Checks (`40/40 PASS`)

1. **CRC-24 RFC 4880 §6.1 (1–5)**: init `0xB704CE`, poly `0x1864CFB` verified against `empty`, `\x00`, `"abc"`, `"hello"`, and `"OpenPGP!"`.
2. **Base64 Codec (6–9)**: decode `"TWFu"` -> `"Man"` and `"TQ=="` -> `"M"`, reject invalid character `'@'` and truncated `"TWF"`.
3. **ASCII Armor Framing & Guards (10–18)**: valid `MESSAGE` (LF), `PUBLIC KEY BLOCK` (CRLF), and `SIGNATURE` (with `Version:` header); reject missing BEGIN, mismatched BEGIN/END, truncated armor, bare CR smuggling, missing `=XXXX` CRC line, and corrupted CRC-24 checksum.
4. **Packet Header Framing (19–28)**: old-format 1/2/4-octet lengths, reject old indeterminate length (`lt=3`), new-format 1/2/5-octet and partial body length framing, reject reserved tag 0, non-CTB `0x42`, and truncated packets.
5. **Signature v4/v6 Subpackets & Security Guards (29–40)**: valid v4 (2-octet lengths) and v6 (RFC 9580 4-octet lengths); reject unsupported v3, truncated subpackets, unknown critical subpacket (`bit 7`), allow unknown non-critical subpacket, reject expired key, future `creation_time`, `revocation_key` (type 12), missing required `key_flags`, critical subpacket in unhashed area, and invalid `issuer` length.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openpgp-armor-pure-gs/openpgp_armor_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openpgp-armor-pure-gs/openpgp_armor_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 SHA-256: `a8f9c5afd9980cd336789ba944b5148409db4cd1dabdb8b95ffbee365426fbe4`
- `DET=true` (`610 ms`), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `3781f89c8ff37a2ba56bdee0aba229fb1f01afb0cbba9e689192afa6bcb6914c`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1346850896)` (`abi_ver=1`, magic `0x50475031` `"PGP1"`)
