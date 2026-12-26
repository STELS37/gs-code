# tzx-zxspectrum-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **ZX Spectrum (`.tzx`)** cassette tape image 10-byte headers and bounded block streams.

## Checks Enforced

- Exact 8-byte ASCII signature `"ZXTape!\x1a"` (`90, 88, 84, 97, 112, 101, 33, 26`).
- Version bounds: `major == 1`, `0 <= minor <= 21` (e.g. TZX 1.20).
- Anti-bomb buffer bounds: `10 <= buf_len <= 512` (header-only `buf_len == 10` accepted with 0 blocks).
- Bounded flat iterative block walk (max 64 blocks) over:
  - `0x10` Standard Speed Data (`1 + 2 pause + 2 len_le16 + data`)
  - `0x11` Turbo Speed Data (`1 + 12 timings + 1 used_bits[1..8] + 2 pause + 3 len_le24 + data`)
  - `0x20` Pause / Stop the Tape (`1 + 2 duration_le16`)
  - `0x21` Group Start (`1 + 1 name_len + name`)
  - `0x22` Group End (`1`)
  - `0x30` Text Description (`1 + 1 text_len + text`)
  - `0x32` Archive Info (`1 + 2 block_len_le16[>=1] + body`)
- Fail-closed rejection on unknown block IDs, truncation, trailing garbage, length overflow, invalid `used_bits`, empty Archive Info, and high-bit (`>= 128`) header byte mutations.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tzx-zxspectrum-hdr-pure-gs/tzx_zxspectrum_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tzx-zxspectrum-hdr-pure-gs/tzx_zxspectrum_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/tzx-zxspectrum-hdr-pure-gs/tzx_zxspectrum_hdr_pure_gs_gate.elf > out.bin
```

- Binary: `tzx_zxspectrum_hdr_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x545A5821` / `1415206945`, `all_ok=1`)
