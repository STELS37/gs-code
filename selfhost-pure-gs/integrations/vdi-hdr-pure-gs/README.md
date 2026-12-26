# VirtualBox VDI v1.1 Disk Image Header Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security/geometry verifier for VirtualBox VDI v1.1 disk image headers (`0xBEDA107F` LE).

## Artifacts
- `vdi_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts, zero external imports).
- `vdi_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`15,098 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **Header framing**: exact LE signature `0x7F 0x10 0xDA 0xBE` (`0xBEDA107F`) at offset `0x40` (64), version `0x00010001` (minor=1, major=1), `header_size` in `400..512`, `image_type` allowlist `{1, 2, 3, 4}` (Dynamic, Fixed, Undo, Diff), `sector_size == 512`, `block_size` exact power-of-2 in `65536..67108864`.
2. **Security & geometry guards**: `disk_size > 0` (upper 32 bits zero, multiple of `512`), `blocks_in_hdd > 0` (`<= 134217728` anti-overflow cap for `*4`), `blocks_allocated <= blocks_in_hdd`, `offset_blocks >= 512` and 512-byte aligned, `offset_data >= offset_blocks + blocks_in_hdd * 4` (no overlap, anti-overflow), non-zero `uuid_create`.

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vdi-hdr-pure-gs/vdi_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vdi-hdr-pure-gs/vdi_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1447315761)` (`"VDI1"`).
2-run SHA-256 parity: `5cbd01b8703c30257976ffa8ac80a75dcdfb53f372e5d1d3aa32004448731d4a`.
