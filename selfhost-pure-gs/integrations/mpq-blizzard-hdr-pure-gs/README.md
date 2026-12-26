# Blizzard MoPaQ (.mpq v1/v2) Header Pure-GS Zero-Libc Guard Gate

Standalone deterministic Pure-GS zero-libc parser and security verifier for Blizzard MoPaQ (`.mpq`) v1 (32-byte) and v2 (44-byte) archive headers, table bounds, and anti-bomb guards.

## Scope & Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, single-use bindings via `fn __l_*` helpers).
- Framing: `buf_len >= 32`, exact 4-byte magic `"MPQ\x1A"` (`4D 50 51 1A`), `format_version` in `{0, 1}`, `header_size == 32` (v1) or `44` (v2, `buf_len >= 44`), `header_size <= archive_size <= buf_len`, `block_size <= 15`.
- Table & security guards:
  - Bit-31 rejection on all u32 header fields (`header_size`, `archive_size`, `hash_table_pos`, `block_table_pos`, `hash_table_size`, `block_table_size`).
  - `hash_table_size` power of 2 in `[1, 4096]`; `block_table_size` in `[1, 4096]`.
  - Anti-overflow bounds: `hash_table_pos >= header_size`, `hash_table_pos + hash_table_size * 16 <= archive_size`, `block_table_pos >= header_size`, `block_table_pos + block_table_size * 16 <= archive_size`.
  - v2 extended high offset guards (`hi_block_table_pos64` high dword, `hash_table_pos_hi`, `block_table_pos_hi`).

## Artifacts
- `mpq_blizzard_hdr_pure_gs_gate.gs` — Pure-GS source (44 self-tests: 16 framing/magic/bit-31/version + 14 header_size/archive_size/block_size/hash_table_size + 14 block_table_size/bounds/v2-hi).
- `mpq_blizzard_hdr_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- Summary ABI at `s[7936..7943]`: `(1, 44, 44, 0, 16, 14, 14, 0x4D505131)`.
- 2-run SHA-256 parity under `env -i PATH=""`: ``.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mpq-blizzard-hdr-pure-gs/mpq_blizzard_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mpq-blizzard-hdr-pure-gs/mpq_blizzard_hdr_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
(cd selfhost-pure-gs/integrations/mpq-blizzard-hdr-pure-gs && sha256sum -c SHA256SUMS)
```
