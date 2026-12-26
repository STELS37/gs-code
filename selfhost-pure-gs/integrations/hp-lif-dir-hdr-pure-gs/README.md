# hp-lif-dir-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **HP Logical Interchange Format (`.LIF`)** 256-byte big-endian volume header and 32-byte directory entries.

## Validation Rules

### 256-byte Volume Header (`0x00..0xFF`)
| Offset | Field | Rule | Error |
| --- | --- | --- | --- |
| — | `buf_len` | `>= 256` | `1` (truncated header) |
| `0x00..0x01` | `lif_id` | Exact BE16 `0x8000` | `2` (bad lif_id) |
| `0x02..0x07` | `volume_label` | 6-byte uppercase `A-Z`, `0-9`, or space | `3` (bad label) |
| `0x08..0x0B` | `dir_start` | BE32 overflow-safe (`hi16 == 0`), `>= 2` | `4` (bad dir_start) |
| `0x0C..0x0D` | `sys_id` | Exact BE16 `0x1000` | `5` (bad sys_id) |
| `0x10..0x13` | `dir_length` | BE32 overflow-safe (`hi16 == 0`), `>= 1`, `dir_start + dir_length < 65536` | `6` (bad dir_length) |
| `0x14..0x15` | `version` | BE16 in `{0, 1}` | `7` (bad version) |

### Optional 32-byte Directory Entries (`0x100..`, flat `iterate`, cap `8`)
- Alignment: `(buf_len - 256) % 32 == 0` (err `8`).
- `0x00..0x09`: 10-byte space-padded uppercase `A-Z`, `0-9`, or space filename (err `9`).
- `0x0A..0x0B`: BE16 `file_type` (`0xFFFF` sentinel skipped).
- `0x0C..0x0F`: BE32 `start_sector` overflow-safe (`hi16 == 0`) and `>= dir_start + dir_length` (err `10`).
- `0x10..0x13`: BE32 `num_sectors` overflow-safe (`hi16 == 0`) and `>= 1` (err `10`).

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile hp_lif_dir_hdr_pure_gs_gate.gs hp_lif_dir_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `26650` bytes
- ELF SHA-256: `2dbae91cc2eac8d83c8675627e8587dd30b7e6b611dc610613071c2882004929` (2x reproducible deterministic build parity)
- Self-test vectors: `44/44 PASS` (`22` valid/boundary Group A + `22` rejection Group B), summary magic `0x4C494631` (`"LIF1"`).
