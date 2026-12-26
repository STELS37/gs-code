# kss-msx-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc MSX `.kss` (`KSCC` & `KSSX`) sound file header parser and security verifier (`BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- Common 16-byte header (`KSCC` & `KSSX`): magic validation, LE16 `load_addr`/`data_size`/`init_addr`/`play_addr` bounds without 16-bit wrap (`load_addr + data_size <= 65536`), `bank_start` & `bank_mode` (8 KB/16 KB mode flag + count), `extra_hdr_size` (`0` for `KSCC`; `0` or `16` for `KSSX`), `device_flags` (rejecting reserved bit 7).
- Optional `KSSX` 16-byte extended header: LE32 `data_size_ext` (anti-bomb upper-16-bit check + exact buffer bounds), zeroed reserved bytes `0x14..0x17`, `track_start`/`track_end` (`0..255`, `track_end >= track_start`), chip volume bounds (`0..15` for PSG/SCC/OPLL/OPL).
- Self-test gate: `kss_msx_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1263751988` / `0x4B535334` `"KSS4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kss-msx-hdr-pure-gs/kss_msx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kss-msx-hdr-pure-gs/kss_msx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
