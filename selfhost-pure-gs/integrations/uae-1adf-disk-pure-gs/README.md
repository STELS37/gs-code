# uae-1adf-disk-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for Amiga Extended ADF (`UAE-1ADF`) 12-byte headers and 12-byte track descriptor tables.

## Coverage
- Header validation (`>= 12` bytes): exact ASCII signature `"UAE-1ADF"`, BE16 `reserved == 0`, BE16 `num_tracks` in `1..164`.
- Flat single-`iterate` track descriptor walk (`12 + num_tracks * 12 <= buf_len`):
  - BE32 `reserved == 0`
  - BE32 `track_type` in `{0 (AmigaDOS standard), 1 (raw MFM sync)}`
  - BE32 `track_bytes_or_bits >= 1`, bit-31 clear (`< 0x80000000`)
  - Overflow-safe cumulative payload bounds (`track_len <= avail - cum_payload`).
- `44/44` self-test suite (14 positive + 30 negative).

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/uae-1adf-disk-pure-gs/uae_1adf_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/uae-1adf-disk-pure-gs/uae_1adf_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
