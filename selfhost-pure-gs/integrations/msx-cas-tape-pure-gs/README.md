# msx-cas-tape-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for MSX `.cas` tape image 8-byte sync headers and typed block streams.

## Scope & Validation Rules

Validates single MSX `.cas` header frames and flat iterative multi-block streams:

- 8-byte alignment check (`(pos & 7) == 0`) for block headers and stride
- Exact 8-byte sync header: `1F A6 DE BA CC 13 7D 74`
- 10-byte homogeneous typed sub-header:
  - `0xEA * 10` (`ASCII`)
  - `0xD0 * 10` (`BIN`)
  - `0xD3 * 10` (`BASIC`)
- 6-byte printable ASCII/space filename (`0x20..0x7E`)
- Bounds verification for every block header (`pos + 24 <= buf_len`) and block stride (`pos + stride <= buf_len`)
- Rejects truncation, sync byte mutations, unknown/mixed block types, non-printable filenames, misaligned starts/strides, zero blocks, and out-of-bounds blocks

## Build & Verification Artifacts

- Source: `msx_cas_tape_pure_gs_gate.gs`
- Binary: `msx_cas_tape_pure_gs_gate.elf` (`35,210` bytes, static zero-libc ELF64)
- Flags: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true` (2x reproducible build parity)
- Binary SHA-256: `d94a72aba52855e28aedd54b3db10a197864b1e7c83289ea742f157715f4d7a5`
- Self-test: `44/44 PASS` (`FAILS=[]`) under `env -i PATH=""`
- Output header: `magic=0x43415331` (`"CAS1"`)
- 2-run output parity SHA-256 (`32,768` bytes): `5d9cb4de9a65339510993a50073fdbf6aa6a77daf83ece1448a79dfc47e98f79`

## Deterministic Build Command

```sh
gs_driver_p3.elf --det-compile \
  msx_cas_tape_pure_gs_gate.gs \
  msx_cas_tape_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 \
  --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Stdin Format

`struct.pack('<II', 8192, 0) + b'\x00' * 32768`
