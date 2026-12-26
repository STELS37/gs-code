# NEC PC-88/PC-98 .d88 Disk Image 688-Byte Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for the 688-byte NEC PC-88/PC-98 `.d88` floppy disk image header (`0x000..0x2AF`) and 164-entry track offset table.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Header framing & metadata:
  - `buf_len >= 688`, 17-byte printable ASCII / NUL-padded `disk_name` (`0x00..0x10`).
  - 9 reserved zero bytes (`0x11..0x19`).
  - `write_protect` in `{0x00, 0x10}` (`0x1A`), `media_flag` in `{0x00, 0x10, 0x20, 0x30, 0x40}` (`0x1B`).
  - LE32 `disk_size` (`0x1C..0x1F`): reject bit-31, require `>= 688` and `== buf_len`.
- Track offset table (`0x20..0x2AF`, 164 × LE32 flat walk):
  - Reject bit-31 on every entry.
  - Each non-zero offset must satisfy `688 <= offset < disk_size` and be strictly increasing relative to the previous non-zero offset.

## Artifacts
- `d88_pc88_disk_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/name/reserved + 14 flags/disk_size/bit-31 + 14 track bounds/ordering/sparse).
- `d88_pc88_disk_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x44383831)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/d88-pc88-disk-pure-gs/d88_pc88_disk_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/d88-pc88-disk-pure-gs/d88_pc88_disk_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/d88-pc88-disk-pure-gs && sha256sum -c SHA256SUMS)
```
