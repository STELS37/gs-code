# pdb-msf-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **Microsoft PDB / MSF 7.00 SuperBlock** and directory block map.

## Verified Security Guards
- Exact 32-byte MSF 7.00 magic (`"Microsoft C/C++ MSF 7.00\r\n\x1aDS\x00\x00\x00"`).
- `block_size` allowlist: `512`, `1024`, `2048`, `4096`.
- `free_block_map_block` in `{1, 2}`.
- `num_blocks` bounds: `4..65536` (anti-bomb cap).
- `unknown == 0`.
- `num_directory_bytes > 0`, 4-byte aligned, capped at `16777216`.
- `block_map_addr` bounds: `3..num_blocks-1`.
- Directory block count consistency (`ceil(num_directory_bytes / block_size)` vs `num_blocks - 3` and single-page block map fit `dir_blocks * 4 <= block_size`).
- Block map pointer verification: truncation guard, reserved-block rejection (`< 3`), OOB rejection (`>= num_blocks`), self-reference rejection (`== block_map_addr`), and exact duplicate detection via a 30-bit/word collision-free bitset.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pdb-msf-hdr-pure-gs/pdb_msf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pdb-msf-hdr-pure-gs/pdb_msf_hdr_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

Zero-libc standalone ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), strict linear `s:ints`, zero recursion, zero nested `iterate`, `43/43 PASS` with 2-run SHA-256 parity under `env -i PATH=""`.
