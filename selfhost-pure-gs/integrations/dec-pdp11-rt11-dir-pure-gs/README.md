# dec-pdp11-rt11-dir-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for **DEC PDP-11 RT-11** directory segment headers and `(14 + extra_bytes)` directory entries.

## Validation Rules

### 10-byte Directory Segment Header (`0x00..0x09`)
| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `>= 10` | `1` (truncated header) |
| `0x00..0x01` | `total_segs` | LE16 in `1..31` | `2` (bad total_segs) |
| `0x02..0x03` | `next_seg` | LE16 `<= total_segs` | `3` (bad next_seg) |
| `0x04..0x05` | `highest_seg` | LE16 in `1..total_segs` | `4` (bad highest_seg) |
| `0x06..0x07` | `extra_bytes` | LE16 even and `<= 64` | `5` (bad extra_bytes) |
| `0x08..0x09` | `data_start_block` | LE16 `>= 6` | `6` (bad data_start_block) |

### Directory Entry Walk (flat `iterate`, cap `32`)
- `status` allowlist `0x8F00` (`0x0100` tentative, `0x0200` empty, `0x0400` permanent, `0x0800` end-of-seg, `0x8000` protected); rejects invalid bits/zero status/mixed end marker (err `8`).
- `length_blocks` non-negative signed-16 safe check (hi bit clear, err `9`).
- Packed RT-11 date word: `month` (bits `10..14`) in `0..12`, `day` (bits `5..9`) in `0..31` (err `10`).
- Mandatory `0x0800` end-of-segment marker (err `7` on truncation, err `11` if step cap reached without end marker).

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile dec_pdp11_rt11_dir_pure_gs_gate.gs dec_pdp11_rt11_dir_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `67930` bytes
- ELF SHA-256: `f7848945ddb123b1db263ef1498bcff4134f9f6ebfeef1385dc7ce426eb136df` (2x reproducible deterministic build parity)
- Self-test vectors: `44/44 PASS` (`22` valid/boundary Group A + `22` rejection Group B), summary magic `0x52543131` (`"RT11"`).
