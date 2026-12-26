# flatbuf-wire-pure-gs

Autonomous deterministic Pure-GS zero-libc FlatBuffers binary wire format parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings, zero signed bit-31 shifts; zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **Root & vtable verification**:
  - 4-byte LE root offset within buffer bounds and 4-byte aligned, rejecting zero/MSB overflow/out-of-bounds.
  - Optional 4-byte printable ASCII `file_identifier`.
  - Signed vtable offset (`pos - soffset`, supporting both positive backwards and negative forwards offsets via overflow-safe two's complement decoding).
  - `vtable_len >= 4` (even), `object_len >= 4`, vtable/object non-overlap, field bounds, 4-byte alignment, and pairwise duplicate/overlap rejection.
- **Strings, Vectors & Anti-DoS**:
  - String length prefix + trailing NUL (`0x00`) terminator, rejecting control bytes, embedded NUL, truncation, and MSB overflow.
  - Vector offset alignment and overflow-safe length bounds checking.
  - Iterative DFS nesting depth cap (`<= 8`) and table visit budget cap (anti-DAG-explosion).
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  flatbuf_wire_pure_gs_gate.gs \
  flatbuf_wire_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, root_vtable_ok, str_vec_ok, dos_depth_ok, magic=1178752326)` (`0x46425546`, `"FBUF"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `flatbuf_wire_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, ` ms`
- 2-run stdout SHA-256 parity: ``
