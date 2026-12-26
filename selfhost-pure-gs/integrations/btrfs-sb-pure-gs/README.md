# Linux Btrfs Superblock Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the Linux Btrfs superblock (`btrfs_sb_pure_gs_gate.{gs,elf}`).

- **Header & magic:** exact 8-byte magic `"_BHRfS_M"` at offset `0x40`, non-zero `generation`, `bytenr`, `root`, and `chunk_root`.
- **Geometry & checksums:** `sectorsize` power of 2 in `4096..65536`, `nodesize` power of 2 in `4096..65536` with `nodesize >= sectorsize`, `stripesize == 4096`, `csum_type` allowlist `0..3` (`CRC32C`/`XXHASH`/`SHA256`/`BLAKE2`), `sys_chunk_array_size <= 2048`.
- **Security & anti-bomb guards:** `1 <= num_devices <= 1024`, `total_bytes > 0`, `bytes_used <= total_bytes` (64-bit safe via 16-bit halves, zero bit-31 shifts), `root_level`/`chunk_root_level`/`log_root_level <= 7`, printable ASCII volume label (`<= 256 B`, NUL-terminated without trailing non-NUL garbage).
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x42545246` `"BTRF"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `50/50 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
