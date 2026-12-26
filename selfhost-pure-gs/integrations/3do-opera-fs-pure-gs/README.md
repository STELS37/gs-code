# 3DO Opera CD-ROM Filesystem 132-Byte Disc Label Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 132-byte 3DO Interactive Multiplayer Opera CD-ROM filesystem Disc Label header.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 132`, `rec_type == 0x01`, 5 sync bytes `0x5A 0x5A 0x5A 0x5A 0x5A`, `rec_version == 0x01`, `volume_flags` byte.
- Text fields: 32-byte `volume_comment` (`0x08..0x27`) and 32-byte `volume_label` (`0x28..0x47`) validated as printable ASCII (`0x20..0x7E`) or NUL (`0x00`).
- BE32 fields & security guards (bit-31 rejected on all 7 BE32 fields):
  - `volume_block_size == 2048`, `volume_block_count >= 1`.
  - `root_dir_blocks >= 1` and `root_dir_blocks <= volume_block_count`.
  - `root_dir_block_size == 2048`, `last_root_dir_copy <= 7`.

## Artifacts
- `3do_opera_fs_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/type/sync/version + 14 comment/label/bit-31 + 14 block sizes/counts/root_dir/copies).
- `3do_opera_fs_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x33444F31)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/3do-opera-fs-pure-gs/3do_opera_fs_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/3do-opera-fs-pure-gs/3do_opera_fs_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/3do-opera-fs-pure-gs && sha256sum -c SHA256SUMS)
```
