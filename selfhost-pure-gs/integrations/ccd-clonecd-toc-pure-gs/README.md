# CloneCD `.ccd` Text Disc Descriptor & TOC Entry Validator (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc validator gate for CloneCD (`.ccd`) INI-style text disc descriptors and TOC entries under `selfhost-pure-gs/integrations/ccd-clonecd-toc-pure-gs/`.

## Validated Invariants
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, zero nested `iterate`, zero eager `ints_set` inside ternaries, no signed i32 bit-31 shifts.
- Character allowlist: printable ASCII (`0x20..0x7E`), CR (`0x0D`), and LF (`0x0A`) only; rejects NUL, TAB, DEL, BEL, and high/control bytes.
- Mandatory sections and keys: `[CloneCD]` with `Version=3`, `[Disc]` with `TocEntries=` (`1..99`), `Sessions=` (`1..9`), `DataTracksScrambled=` (`0`/`1`), and `[Session 1]`.
- `[Entry N]` validation: entry index `0..99`, `Session=` (`1..9`), `Point=` (`0x00..0xFF` or `0..255`), `Control=` (`0x00..0x0F` or `0..15`), `ADR=` (`0x00..0x0F` or `0..15`), `PMin=` (`0..99`), `PSec=` (`0..59`), `PFrame=` (`0..74`).
- Rejects empty/truncated input, malformed/empty section headers, missing `=`, invalid hex/decimal digits, out-of-range counts, and invalid MSF bounds.

## Gate Layout
- `ccd_clonecd_toc_pure_gs_gate.gs`: 44 deterministic self-test vectors (14 valid descriptors incl. CRLF, blank lines, no trailing newline, MSF max, hex/dec bounds; 30 rejection vectors).
- `ccd_clonecd_toc_pure_gs_gate.elf`: deterministic zero-libc ELF64 (`--det-compile`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- Summary written to `s[7936..7943]` (`(all_ok, total, passed, failed, 1, 1, 1, 0x43434431)`), pass flags at `s[7944..7987]`, error codes at `s[7988..8031]`.

## Verification
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ccd-clonecd-toc-pure-gs/ccd_clonecd_toc_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ccd-clonecd-toc-pure-gs/ccd_clonecd_toc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
