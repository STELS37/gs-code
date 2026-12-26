# tandy-coco-bin-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **Tandy TRS-80 Color Computer (CoCo) DECB `.bin`** segment stream format.

## Validation Rules

Flat iterative walk over sequential 5-byte-headed records (capped at 16 steps for anti-bomb bounds):

| Record | Byte `0` | Bytes `1..2` (BE16) | Bytes `3..4` (BE16) | Rules |
| --- | --- | --- | --- | --- |
| Preamble | `0x00` | `seg_len` | `load_addr` | `seg_len > 0` (err `3`), `load_addr + seg_len <= 65536` (err `4`), `off + 5 + seg_len <= buf_len` (err `5`) |
| Postamble | `0xFF` | `post_len` | `exec_addr` | `post_len == 0` (err `6`), `exec_addr` in `0..65535`, `off + 5 == buf_len` (err `7`) |

Additional error codes:
- `1`: empty buffer or truncated 5-byte record header (`off + 5 > buf_len`)
- `2`: invalid flag byte (not `0x00` and not `0xFF`)
- `8`: missing postamble (reached `buf_len` or step cap without `0xFF`)

## Build & Verification

- Compiler: `gs_driver_p3.elf --det-compile tandy_coco_bin_pure_gs_gate.gs tandy_coco_bin_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- ELF size: `45050` bytes
- ELF SHA-256: `a9fa903669874ab1c655826db0948112905b221832aec581991a1a9e5229e823` (2x reproducible deterministic build parity)
- Self-test vectors: `44/44 PASS` (`22` valid/boundary Group A + `22` rejection Group B), summary magic `0x44454342` (`"DECB"`).
