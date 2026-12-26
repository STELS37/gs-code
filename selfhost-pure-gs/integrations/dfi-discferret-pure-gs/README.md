# dfi-discferret-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for DiscFerret `.dfi` (`DFE2`) floppy flux image headers and track chunk framing.

## Checks
- Exact 4-byte ASCII magic `"DFE2"` (`44 46 45 32`).
- Flat iterative walk of `1..16` track blocks (10-byte BE header each):
  - BE16 `cylinder` in `0..85`.
  - BE16 `head` in `0..1`.
  - BE16 `sector` in `0..1`.
  - BE32 `data_len >= 1`, bit-31 clear, `pos + 10 + data_len <= buf_len`.
- Exact `pos == buf_len` termination with zero trailing garbage.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  dfi_discferret_pure_gs_gate.gs dfi_discferret_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
