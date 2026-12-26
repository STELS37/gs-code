# OpenZFS Uberblock & Ring Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for OpenZFS Uberblocks, `blkptr_t rootbp`, and ring selection (`zfs_uberblock_pure_gs_gate.{gs,elf}`).

- **Uberblock framing:** exact 8-byte magic `0x0000000000BAB10C` (LE and BE detection), `version` allowlist (`28` or `5000`), non-zero `txg`, `guid_sum`, and `timestamp`, slot bounds (`>= 128 B` slot, `>= 168 B` with `rootbp`).
- **`rootbp` & ring security:** `DVA[0]` non-zero `asize`, `vdev <= 255`, `grid <= 16`, non-zero 4K-aligned (8-sector) offset, `compression` allowlist (`0..16`), `checksum` allowlist (`0..13`), `1 <= birth_txg <= ub_txg`; 4-slot ring selector chooses highest valid `txg`, skips corrupted/zeroed slots, detects split-brain (same `txg`, different `guid_sum`), and enforces rollback floor.
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x5a465355` `"ZFSU"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `47/47 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
