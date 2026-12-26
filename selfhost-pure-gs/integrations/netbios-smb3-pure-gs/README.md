# NetBIOS Direct-Host & MS-SMB2/3 Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security guard for:

- **RFC 1002 / MS-SMB2 §2.1 Direct-Host Session Framing**: 4-byte header (`type == 0x00`, 24-bit big-endian length bounds, rejects non-zero types, zero length, oversized frames, and truncation).
- **MS-SMB2 §2.2.1 64-byte SMB2/3 Header & Compound Chain Guard**: exact `\xFE SMB` magic (rejects legacy SMBv1 `\xFF SMB` downgrade), `StructureSize == 64`, bounded `CreditCharge` (`<= 64`) and `CreditRequest` (`<= 1024`), strict `Command` allowlist (`0x0000..0x0012`), `SMB2_FLAGS_SIGNED` (`0x00000008`) enforcement, `NextCommand` 8-byte alignment, bounds, high-byte anti-overflow, anti-self-loop (`>= 64`), and iterative compound chain depth cap (`<= 8`).
- **MS-SMB2 §2.2.3 / §2.2.4 Negotiate Policy**: strict SMB3 dialect allowlist (`0x0300`, `0x0302`, `0x0311`), mandatory `SMB2_NEGOTIATE_SIGNING_REQUIRED` (`0x0002`), optional strict encryption capability check (`SMB2_GLOBAL_CAP_ENCRYPTION = 0x00000040`), rejection of SMB 2.0.2 / 2.1 / `0x02FF` wildcard downgrades and mixed downgrade lists.

## Build & Gate

Compiled with `gs_driver_p3.elf --det-compile` (strict linear `s:ints`, no recursion, no signed i32 bit-31 shifts, zero libc):

```text
gs_driver_p3.elf --det-compile netbios_smb3_pure_gs_gate.gs netbios_smb3_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- `DET=true`
- `INTERP=0 DYNAMIC=0 NEEDED=0`
- Executed under `env -i PATH=""` with 2-run SHA-256 output parity
- 42/42 checks PASS (Direct-Host framing, SMB2/3 header, SMBv1 downgrade rejection, compound `NextCommand` anti-loop, Negotiate Request/Response dialect/signing/encryption policy, end-to-end tamper rejection)
- `SHA256SUMS` verified via `sha256sum -c SHA256SUMS`

## Files

- `netbios_smb3_pure_gs_gate.gs` — Pure-GS linear `s:ints` source (42 self-tests + negative/tamper cases)
- `netbios_smb3_pure_gs_gate.elf` — deterministic static zero-libc ELF64 gate binary
- `SHA256SUMS` — SHA-256 checksums for all artifacts
- `README.md` — this document
