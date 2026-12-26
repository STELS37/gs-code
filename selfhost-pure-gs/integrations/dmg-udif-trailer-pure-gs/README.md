# dmg-udif-trailer-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Apple macOS `.dmg` UDIF 512-byte `"koly"` trailer.

## Checks
- Exact 4-byte ASCII magic `"koly"` (`6B 6F 6C 79`) and minimum trailer length (`>= 512` bytes).
- BE32 `version == 4` and `header_size == 512`.
- BE32 `segment_number >= 1` and `segment_count >= segment_number` (bit-31 clear).
- Bounded BE64 `data_fork_offset`/`length`, `rsrc_fork_offset`/`length`, `xml_offset`/`length`, and `sector_count` (`>= 1`): upper 32 bits zero, bit-31 clear.
- Non-overlapping fork and XML regions within declared `file_size`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  dmg_udif_trailer_pure_gs_gate.gs dmg_udif_trailer_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
