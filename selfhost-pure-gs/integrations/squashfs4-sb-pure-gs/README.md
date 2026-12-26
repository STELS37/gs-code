# SquashFS 4.0 Superblock Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the SquashFS 4.0 96-byte superblock (`squashfs4_sb_pure_gs_gate.{gs,elf}`).

- **Header & version:** exact LE32 magic `0x73717368` (`hsqs`), exact `s_major == 4 && s_minor == 0`, 96-byte minimum buffer length.
- **Compression & block geometry:** compression allowlist `1..6` (`gzip`/`lzma`/`lzo`/`xz`/`lz4`/`zstd`), `block_size` exact power of 2 in `4096..1048576` with matching `block_log` (`12..20`).
- **Anti-bomb & bounds guards:** `1 <= inode_count <= 1000000`, `fragments <= 1000000`, `no_ids >= 1`, reserved `flags` bits `== 0`, `bytes_used` in `[96, img_size]` (upper 32 bits `== 0`), mandatory table offsets (`inode`/`directory`/`id`) in `[96, bytes_used)`, optional table offsets (`xattr_id`/`fragment`/`lookup`) either sentinel `0xFFFFFFFFFFFFFFFF` or in `[96, bytes_used)`.
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x53514653` `"SQFS"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `48/48 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
