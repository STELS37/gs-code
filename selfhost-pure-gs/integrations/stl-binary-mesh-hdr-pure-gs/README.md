# stl-binary-mesh-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Binary STL (`.STL`) 80-byte header, LE32 triangle count `N`, exact `84 + 50 * N` file length, IEEE-754 float finiteness, and attribute-byte-count bounds.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile stl_binary_mesh_hdr_pure_gs_gate.gs stl_binary_mesh_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./stl_binary_mesh_hdr_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827085907)` (`"STL1"`).

## Validation Coverage (`44/44`)

- Header (`0x00..0x4F`): `buf_len >= 84`, rejects ASCII `"solid "` header collision.
- Count & framing (`0x50..0x53`): bit-31-safe LE32 `N`, overflow guard `N <= 40000000`, exact length `buf_len == 84 + 50 * N`.
- Flat facet walk (`iterate`): validates all 12 IEEE-754 binary32 floats per 50-byte facet have exponent `!= 0xFF` (rejecting NaN and +/-Inf) while accepting max finite floats and `-0.0`, and sums LE16 attribute byte counts.
- Rejects truncation, ASCII `"solid "` prefix, bit-31/overflow `N`, length mismatches/trailing garbage, and NaN/Inf floats across normal/v1/v2/v3.
