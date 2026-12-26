# psf-playstation-hdr-pure-gs

Autonomous deterministic Pure-GS zero-libc parser and security verifier for **PlayStation Sound Format (`.psf` / `.minipsf`)** 16-byte headers and optional `[TAG]` blocks.

## Enforced Checks
- Framing: `buf_len >= 16`, exact 3-byte ASCII magic `"PSF"`
- Version allowlist: `{0x01, 0x02, 0x11, 0x12, 0x21, 0x22, 0x23, 0x41}`
- Size & bounds: zero upper-word/bit-31 overflow on LE32 `reserved_size` and `exe_size`, `16 + reserved_size + exe_size <= buf_len`
- Optional trailing `[TAG]` block: exact `"[TAG]"` prefix followed by one or more `\n`-terminated printable ASCII `key=value\n` entries (rejects missing `=`, empty keys, control/non-ASCII bytes, bare `[TAG]`, trailing garbage)

## Verification
- Strict single-use linear `s:ints` (no recursion, no nested `iterate`, no `record` keyword, no bit-31 signed shifts)
- Compiled with `gs_driver_p3.elf --det-compile ... --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`, `zero_libc=1`)
- Run under `env -i PATH=""` with 8-byte LE `8192` header + `32768` zero bytes on stdin
- `44/44` checks passing (12 positive, 32 negative), summary magic `0x50534631` (`"PSF1"`)
