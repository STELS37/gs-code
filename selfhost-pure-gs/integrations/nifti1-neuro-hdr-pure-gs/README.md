# nifti1-neuro-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 gate validating the NIfTI-1 (`.nii`/`.hdr`) 348-byte neuroimaging header format.

## Scope

- **Framing & endianness:** requires length `>= 348` bytes; detects little-endian vs big-endian strictly by safe byte match on `sizeof_hdr` (`0x5C, 0x01, 0x00, 0x00` vs `0x00, 0x00, 0x01, 0x5C`, avoiding bit-31 signed `i32` shifts).
- **Dimensions (`0x28..0x37`):** `dim[0]` in `1..7`; active `dim[1..dim[0]]` in `1..32768` (inactive slots ignored).
- **Datatype & bitpix (`0x46..0x49`):** `datatype` in `{2, 4, 8, 16, 64, 256, 512, 768, 1024, 1280}` with exact matching `bitpix` (`8`, `16`, `32`, `64`).
- **Transforms (`0xFC..0xFF`):** `qform_code` and `sform_code` in `0..4`.
- **Magic (`0x158..0x15B`):** exact `"n+1\0"` (`.nii`) or `"ni1\0"` (`.hdr`/`.img`).
- **Pure-GS S1 constraints:** strict single-use linear `s:ints`, flat `iterate(...)` (no nested `iterate`), zero recursion, zero signed bit-31 shifts, zero reserved keyword `record`, zero eager `ints_set` inside nested ternaries.
- **Zero-libc static ELF64:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, reproducible deterministic build via `gs_driver_p3.elf --det-compile --geo 8192,0,0,0,0,0,0,0 --region-result`.

## Self-Test

- `44/44 PASS` under `env -i PATH=""`
- Summary tuple at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, fmt_ok, abi_ver=1, magic=0x4E494931)`
- Per-test PASS/FAIL flags at `s[7944..7987]`
