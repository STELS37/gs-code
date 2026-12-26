# apple-hfs-mdb-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **Classic Apple HFS (1985) `"BD"` 162-byte Master Directory Block** (distinct from HFS+ `"H+"`/`"HX"` `hfsplus-vh-pure-gs/`).

## Validation Rules (`0x00..0xA1`)

| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `>= 162` | `1` (truncated) |
| `0x00..0x01` | `drSigWord` | Exact BE16 `0x4244` (`"BD"`) | `2` (bad signature) |
| `0x0E..0x0F` | `drVBMSt` | BE16 `>= 1` | `3` (zero VBM start) |
| `0x12..0x13` | `drNmAlBlks` | BE16 `>= 1` | `4` (zero alloc blocks) |
| `0x14..0x17` | `drAlBlkSiz` | BE32 `>= 512`, multiple of `512`, `b[20] < 128` | `5` (bad block size) |
| `0x18..0x1B` | `drClpSiz` | BE32 `>= drAlBlkSiz` (unsigned), `b[24] < 128` | `6` (bad clump size) |
| `0x1C..0x1D` | `drAlBlSt` | BE16 `>= 1` | `7` (zero alloc start) |
| `0x22..0x23` | `drFreeBks` | BE16 `<= drNmAlBlks` | `8` (free > total) |
| `0x24` | `drVN len` | `1..27` | `9` (bad name length) |
| `0x25..0x3F` | `drVN chars` | First `drVN len` bytes printable ASCII (`32..126`) | `10` (non-printable name) |

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile apple_hfs_mdb_hdr_pure_gs_gate.gs apple_hfs_mdb_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `20714` bytes
- ELF SHA-256: `c3d5036ae3653cc10179fe0ab60263fbe959d6195cffc2e0e3b750202966da71` (2x reproducible deterministic build parity)
- Self-test vectors: `44/44 PASS` (`22` valid/boundary Group A + `22` rejection Group B), summary magic `0x48465331` (`"HFS1"`).
