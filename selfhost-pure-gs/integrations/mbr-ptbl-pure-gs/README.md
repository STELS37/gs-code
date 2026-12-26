# mbr-ptbl-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for Master Boot Record (MBR) 512-byte sectors and 4-entry primary partition tables (`BL-051`).

## Scope & Guarantees
- **MBR framing (`512` bytes exact):**
  - Rejects any sector length `!= 512`.
  - Boot signature strictly `0x55 0xAA` at offsets `510..511`.
  - Reserved copy-protect marker at offsets `444..445` strictly in `{0x0000, 0x5A5A}` (`copy_prot` flag set on `0x5A5A`).
  - 4 primary partition entries at offsets `446..509` (`16` bytes each).
- **Entry & Geometry security guards:**
  - Status byte strictly in `{0x00, 0x80}`.
  - Empty entry (`type == 0x00`) must have `status == 0x00`, `lba_start == 0`, and `num_sectors == 0`.
  - Non-empty entry (`type != 0x00`) must have `lba_start >= 1` and `num_sectors >= 1`.
  - Full unsigned 32-bit `(hi16, lo16)` arithmetic: zero signed `i32` bit-31 shifts, exact LBA end overflow rejection (`lba_start + num_sectors > 2^32`).
  - At most 1 active bootable (`0x80`) partition.
  - Protective GPT (`0xEE`) exclusivity rule: `lba_start == 1` and no other non-empty entries.
  - Pairwise overlap rejection across all 6 entry pairs.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `mbr_ptbl_pure_gs_gate.gs`
- Binary: `mbr_ptbl_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, geo_ok, abi_ver=1, magic=0x4D425231)`)
