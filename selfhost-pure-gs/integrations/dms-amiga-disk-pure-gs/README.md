# Amiga DMS 56-Byte Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 56-byte Amiga Disk Masher System (`.dms`) archive header.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 56`, exact 4-byte ASCII magic `"DMS!"` (`44 4D 53 21`), BE32 `extra == 0`.
- Bit-31 guards: reject bit-31 on BE32 `general`, `timestamp`, `packed_size`, and `unpacked_size`.
- Bounds & anti-bomb guards:
  - BE16 `track_low <= 79`, `track_low <= track_high <= 79`.
  - BE32 `packed_size <= buf_len - 56`, `unpacked_size <= 1802240` (HD floppy anti-bomb cap).
  - BE16 `disk_type` in `[1, 7]`, `comp_mode` in `[0, 6]`, `ver_created` in `[1, 999]`, `ver_needed` in `[1, 999]` with `ver_needed <= ver_created`.

## Artifacts
- `dms_amiga_disk_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/magic/extra/bit-31 + 14 tracks/packed/unpacked/disk_type + 14 comp_mode/versions/bounds).
- `dms_amiga_disk_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x444D5331)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dms-amiga-disk-pure-gs/dms_amiga_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dms-amiga-disk-pure-gs/dms_amiga_disk_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/dms-amiga-disk-pure-gs && sha256sum -c SHA256SUMS)
```
