# ASF / WMV Header Object Pure-GS Guard (`BL-051`)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for **Microsoft ASF / WMV Header Object**.

## Checks Covered (43/43)
- Exact 16-byte `ASF_Header_Object` GUID (`30 26 B2 75 8E 66 CF 11 A6 D9 00 AA 00 62 CE 6C`)
- LE64 `header_obj_size` anti-overflow (`high32 == 0`, bit-31 guard, `30 <= hdr_size <= buf_len`)
- LE32 `number_of_header_objects` anti-bomb cap (`1..16`)
- `reserved1 == 0x01`, `reserved2 == 0x02`
- Flat iterative child object walker (no nested `iterate`, no recursion):
  - `pos + 24 <= hdr_size` truncation guard
  - Non-zero 16-byte child GUID guard
  - LE64 `obj_size` anti-overflow (`high32 == 0`, bit-31 guard, `obj_size >= 24`)
  - Overflow-safe bounds (`obj_size <= hdr_size - pos`)
  - Known GUID tagging (`ASF_File_Properties_Object`, `ASF_Stream_Properties_Object`, `ASF_Content_Description_Object`, `ASF_Header_Extension_Object`)
  - Exact fit enforcement (`pos == header_obj_size`)
- All error codes `0..14` covered by 25 positive + 18 negative security checks.

## Files
- `asf_wmv_hdr_pure_gs_gate.gs` — strict linear `s:ints` source
- `asf_wmv_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`--det-compile`)
- `SHA256SUMS` — artifact checksums

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/asf-wmv-hdr-pure-gs/asf_wmv_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/asf-wmv-hdr-pure-gs/asf_wmv_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
