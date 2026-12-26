# Microsoft VHD 512-byte Footer Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security/integrity verifier for Microsoft VHD (Virtual Hard Disk) 512-byte footers (`"conectix"` BE).

## Artifacts
- `vhd_footer_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts, zero external imports).
- `vhd_footer_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`17,354 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **VHD Footer framing**: `buf_len >= 512`, exact 8-byte cookie `"conectix"`, `file_format_version == 0x00010000`, `disk_type` allowlist `{2, 3, 4}` (Fixed, Dynamic, Differencing), `data_offset == 0xFFFFFFFFFFFFFFFF` for Fixed (`2`), or `512 <= data_offset < 0x10000000` for Dynamic/Differencing (`3`/`4`).
2. **Security & integrity guards**: exact 32-bit one's-complement checksum over bytes `0..511` with checksum field `64..67` zeroed, `original_size > 0` (upper 32 bits zero, multiple of 512), `current_size == original_size`, non-zero 16-byte Unique ID (`68..83`), `saved_state` in `{0, 1}`, CHS sanity (`cylinders > 0`, `heads in 1..16`, `sectors in 1..255`).

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vhd-footer-pure-gs/vhd_footer_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vhd-footer-pure-gs/vhd_footer_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1447576625)` (`"VHD1"`).
2-run SHA-256 parity: `7a3afeee608b7539f41754447ac9c89752acd800d9a8a861d4c0b649bb9c0877`.
