# cas-trs80-tape-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 parser and security verifier for **TRS-80 (`.cas`)** low-speed cassette tape sync leaders and System/BASIC framing.

## Checks Enforced

- Leader & sync: `1..256` bytes of `0x00` followed by exact sync byte `0xA5`.
- **System tape (`0x55`)**:
  - 6-byte printable ASCII filename (`32..126`).
  - Bounded flat walk of data blocks (`0x3C`, `len` where `0` encodes `256`, LE16 `load_addr`, `len` payload bytes, 8-bit additive checksum mod 256 over `load_addr + payload`).
  - Terminated exactly at `buf_len` by EOF block `0x78` + LE16 `entry_addr`.
- **Level II BASIC (`0xD3 0xD3 0xD3`)**:
  - 1-byte printable ASCII filename (`32..126`).
  - Exact `0x00 0x00` terminator at `buf_len - 2 .. buf_len - 1`.
- Anti-bomb buffer cap: `8 <= buf_len <= 512`.

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cas-trs80-tape-pure-gs/cas_trs80_tape_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cas-trs80-tape-pure-gs/cas_trs80_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } | \
  env -i PATH="" ./selfhost-pure-gs/integrations/cas-trs80-tape-pure-gs/cas_trs80_tape_pure_gs_gate.elf > out.bin
```

- Binary: `cas_trs80_tape_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- ELF SHA-256: ``
- Output SHA-256 (2-run parity): ``
- Self-tests: `48/48 PASS` (`magic_tag=0x43415321` / `1128354593`, `all_ok=1`)
