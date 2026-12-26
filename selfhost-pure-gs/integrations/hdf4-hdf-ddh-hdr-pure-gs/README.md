# hdf4-hdf-ddh-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for NCSA HDF4 (`.HDF`) `0x0E031301` headers and Data Descriptor Header/Block (DDH/DD) chains.

## Validation Rules
- `buf_len >= 10`, exact big-endian magic `0x0E 0x03 0x13 0x01` at `0x00..0x03`
- DDH chain starting at offset `4` walked in a single flat `iterate` loop (zero nested loops, bit-31 safe):
  - `BE16 num_dd` in `1..64`
  - `BE32 next_ddh` either `0` or strictly forward past the current DD table within `[off + 6 + num_dd * 12, buf_len)` (cycle-free)
  - 12-byte DD entries (`BE16 tag`, `BE16 ref`, `BE32 data_off`, `BE32 data_len`): for `tag != 0x0001 && data_len > 0`, validates bit-31 safety and `data_off + data_len <= buf_len`

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hdf4-hdf-ddh-hdr-pure-gs/hdf4_hdf_ddh_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hdf4-hdf-ddh-hdr-pure-gs/hdf4_hdf_ddh_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-test: `44/44 PASS` (`magic_tag=0x48444634` `"HDF4"`)
- Linkage: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Deterministic build parity: `DET=true`
