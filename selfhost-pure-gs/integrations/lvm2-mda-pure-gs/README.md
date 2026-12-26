# Linux LVM2 Label/PV/MDA Pure-GS Zero-Libc Security Guard

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for Linux LVM2 Label Headers, PV Headers, and Metadata Area (MDA) headers (`lvm2_mda_pure_gs_gate.{gs,elf}`).

- **Label & PV header:** exact `"LABELONE"` ID (8 B), valid `sector_xl` (`<= 3`), `offset_xl` (`32..480`), exact `"LVM2 001"` type (8 B), `pv_size > 0`, terminated data/metadata area descriptor lists (`<= 8` entries each).
- **MDA header & `raw_locns`:** exact 16-byte magic `" LVM2 x[5A%r0N*>"`, `version == 1`, 512-byte-aligned `start`, `512 <= size <= 16777216`, `raw_locns` count cap `<= 4`, pairwise non-overlap, `offset >= 512` and `offset + size <= mda_size`, printable ASCII metadata text slice check (no NUL/control smuggling).
- **ABI:** `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`; summary tuple at `s[7936..7943]` (`magic = 0x4c564d32` `"LVM2"`).
- **Verification:** `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `45/45 PASS`, 2-run SHA-256 parity under `env -i PATH=""`.
