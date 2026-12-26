# udi-zxspectrum-disk-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for ZX Spectrum `.udi` Ultra Disk Image 16-byte headers and track framing.

## Checks
- 16-byte header (`0x00..0x0F`): exact ASCII magic `"UDI!"` (`55 44 49 21`), LE32 `file_size >= 16` (bit-31 clear, `file_size + 4 == buf_len`), `version == 0`, `max_cyl` (`0..85`), `max_head` (`0..1`), `unused == 0`, LE32 `ext_hdr_len <= file_size - 16` (bit-31 clear).
- Flat iterative walk of `1..16` track descriptors starting at `16 + ext_hdr_len`: `type == 0`, LE16 `tlen >= 1`, `pos + 3 + tlen + (tlen + 7) / 8 <= file_size`.
- Exact `pos == file_size` termination before trailing 4-byte CRC32.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  udi_zxspectrum_disk_pure_gs_gate.gs udi_zxspectrum_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
