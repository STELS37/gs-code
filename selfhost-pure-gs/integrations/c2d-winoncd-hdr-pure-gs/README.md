# c2d-winoncd-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **WinOnCD (`.c2d`)** CD image headers and track descriptor tables.

## Checks Enforced

- 16-byte ASCII signature allowlist: `"Adaptec CeQuadra"` or `"CeQuadrat WinOnC"`.
- `hdr_size` (LE16): `64 <= hdr_size <= buf_len`, `buf_len <= 4096`.
- `num_tracks` (LE16): `1..99`; bounded flat walk of `min(num_tracks, 16)` 12-byte track descriptors starting at offset `64`, verifying `64 + walk_count * 12 <= hdr_size`.
- `data_offset` (LE32): high-bit clear (`b3 < 128`), `hdr_size <= data_offset <= buf_len`.
- `data_len` (LE32): high-bit clear (`b3 < 128`), `data_offset + data_len <= buf_len` (overflow-safe subtraction).
- Per-track descriptor checks:
  - `track_num` in `1..99`, strictly increasing across entries
  - `track_mode` in `0..2`
  - `sector_size` (LE16) in `{2048, 2336, 2352}`
  - `first_lba <= last_lba` (both LE32 with `b3 < 128`)

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/c2d-winoncd-hdr-pure-gs/c2d_winoncd_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/c2d-winoncd-hdr-pure-gs/c2d_winoncd_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/c2d-winoncd-hdr-pure-gs/c2d_winoncd_hdr_pure_gs_gate.elf > out.bin
```

- Binary: `c2d_winoncd_hdr_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x43324421` / `1127367713`, `all_ok=1`)
