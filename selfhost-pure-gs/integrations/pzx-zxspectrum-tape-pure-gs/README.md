# pzx-zxspectrum-tape-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for ZX Spectrum `.pzx` chunked pulse tape images.

## Scope & Validation Rules

Walks `.pzx` chunk streams (hard anti-DoS cap of `<= 16` chunks) over an 8-byte chunk header `{4-byte ASCII tag, LE32 payload size}`:

- First chunk must be `"PZXT"` with `size >= 2`, `major == 1`, `minor <= 0`.
- Allowed chunk tags: `"PZXT"`, `"PULS"`, `"DATA"`, `"PAUS"`, `"BRWS"`, `"STOP"`.
- Fixed payload sizes: `"PAUS"` requires `size == 4`; `"STOP"` requires `size == 2`.
- Rejects truncated headers, bad first chunk tag, invalid `PZXT` version/size, unknown chunk tags, bit-31 `LE32` size overflow (`b3 >= 128`), out-of-bounds payloads, bad fixed chunk sizes, exceeding the 16-chunk cap, and trailing garbage (`pos != len`).

## Build & Verification

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf`
- Flags: `--det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output ELF: `pzx_zxspectrum_tape_pure_gs_gate.elf` (72,970 bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF SHA-256: `c13bd17ef5a38cbc99ddc5e74c6e003b16e56a29c03e58eeb91a81f377cb306c`
- Self-test: `44/44 PASS`, summary `(1, 44, 44, 0, 1, 1, 1, 1348098097)` (`"PZX1"`)
- 2-run output SHA-256 parity under `env -i PATH=""`: `c6d18b6a7fe5d40be06d74d38db3d997f9f47392773036f0efe143a2e1720848`
- Pure-GS constraints: strictly linear `s:ints`, zero recursion, zero nested `iterate`, zero external imports, zero `.sh/.py/.mjs/.c` helper scripts.
