# psion-epoc-mbm-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **Psion EPOC / Symbian `.mbm`** multi-bitmap store UID header and bitmap jump table.

## Validation Rules

| Field / Offset | Rule | Error |
| --- | --- | --- |
| `buf_len` | `>= 20` | `1` (truncated header) |
| `uid1` (`0x00..0x03`) | Exact LE32 `0x10000037` (direct file store) | `2` (bad UID1) |
| `uid2` (`0x04..0x07`) | Exact LE32 `0x10000042` (multi-bitmap store) | `3` (bad UID2) |
| `uid3` (`0x08..0x0B`), `uid_checksum` (`0x0C..0x0F`) | Parsed cleanly | — |
| `trailer_offset` (`0x10..0x13`) | `hi16 == 0`, `>= 20`, `trailer_offset + 4 <= buf_len` | `4` (OOB/overflowing trailer offset) |
| `count` (LE32 at `trailer_offset`) | `hi16 == 0`, `1 <= count <= 32` | `5` (zero/invalid/overflowing count) |
| Jump table bounds | `trailer_offset + 4 + count * 4 <= buf_len` | `6` (truncated jump table) |
| Entry offsets (flat `iterate`) | Each LE32 `hi16 == 0`, `20 <= offset < trailer_offset` | `7` (OOB/overflowing bitmap offset) |

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile psion_epoc_mbm_hdr_pure_gs_gate.gs psion_epoc_mbm_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `31130` bytes
- ELF SHA-256: `040fcfd781c0675ff645da36bccc61ef8d9358f705759de8fa8e20916869b959` (2x reproducible deterministic build parity)
- Self-test vectors: `44/44 PASS` (`22` valid/boundary Group A + `22` rejection Group B), summary magic `0x4D424D31` (`"MBM1"`).
