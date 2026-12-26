# dec-std144-bad-tbl-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the **DEC STD 144** 512-byte Bad Block Table (`0x00..0x1FF`) used on PDP-11 and VAX disks.

## Scope

Validates the little-endian 512-byte DEC STD 144 sector descriptor layout:

- `0x00..0x03`: LE32 `bt_csn` (cartridge serial number)
- `0x04..0x05`: LE16 `bt_mbz` (must be `0`)
- `0x06..0x07`: LE16 `bt_flag` (`0x0000` or `0x0001`)
- `0x08..0x1FF`: up to 126 4-byte bad-sector entries (`LE16 cyl`, `u8 sec`, `u8 trk`) in strictly ascending `(cyl, trk, sec)` order, terminated by the `0xFFFFFFFF` end-of-table sentinel (checked byte-wise without signed bit-31 `i32` overflow)

Rejects truncated buffers, non-zero `bt_mbz`, invalid `bt_flag`, unsorted or duplicate entries, and missing `0xFFFFFFFF` sentinel.

## Build & Verification

Built deterministically with `gs_driver_p3.elf --det-compile`:

```text
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dec-std144-bad-tbl-pure-gs/dec_std144_bad_tbl_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dec-std144-bad-tbl-pure-gs/dec_std144_bad_tbl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Verified metrics:

- Binary: `dec_std144_bad_tbl_pure_gs_gate.elf` (13,338 B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- SHA-256: `e2850199a23d6962c8c47b9945e27f60aa6941aa04fd9ded0784547d260a9a3b`
- Source: `dec_std144_bad_tbl_pure_gs_gate.gs` (7,771 B, SHA-256 `99a560ac21c390b7b32f1b3fdb0e4443b534c85559a610726f35fab2a671cc41`)
- Self-test: `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity under `env -i PATH=""`: `bfe324eb22b0e380fd9e00cc49d3913c2c5823c1947b368d5c52fe1ad4da5a7f`

## Files

- `dec_std144_bad_tbl_pure_gs_gate.gs`
- `dec_std144_bad_tbl_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
