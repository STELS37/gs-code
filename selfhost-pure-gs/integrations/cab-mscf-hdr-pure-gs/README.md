# cab-mscf-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Microsoft Cabinet (CAB) `CFHEADER` (`"MSCF"`, 36-byte little-endian) and `CFFOLDER` compression type validation.

## Coverage

- Framing: `buf_len >= 36`, exact signature `"MSCF"` (`0x4D 0x53 0x43 0x46`), `reserved1 == reserved2 == reserved3 == 0`.
- Sizes & version: `cbCabinet == buf_len` (`>= 36`, bit 31 clear), `versionMajor == 1`, `versionMinor == 3`, `36 <= coffFiles < cbCabinet`.
- Anti-bomb & flags: `1 <= cFolders <= 64`, `1 <= cFiles <= 1024`, `flags` allowlist `0x0007` (`PREV_CABINET | NEXT_CABINET | RESERVE_PRESENT`).
- Compression: when `flags == 0` and `cFolders > 0`, checks `CFFOLDER` length (`>= 44 B`) and `typeCompress & 0x0F` allowlist `{0: NONE, 1: MSZIP, 2: QUANTUM, 3: LZX}`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cab-mscf-hdr-pure-gs/cab_mscf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cab-mscf-hdr-pure-gs/cab_mscf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4D534346)`.
