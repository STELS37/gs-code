# tabular-codec-pure-gs

Deterministic Pure-GS zero-libc tabular analytical formats validator gate (`tabular_codec_pure_gs_gate.{gs,elf}`):

- **RFC 4180 CSV/TSV strict parser**: quoted fields, escaped `""`, embedded newline inside quotes, CRLF/LF/no-trailing-NL handling, strict column-count equality, formula-injection guard (`=`, `+`, `-`, `@` warning flag/count), reject unclosed quote (`-2`), stray quote (`-3`), column mismatch (`-4`), unsupported delimiter (`-5`), bare CR (`-6`).
- **Apache Parquet `PAR1` & Thrift Compact validator**: head/tail `PAR1` magic check (`-11`, `-12`), 4-byte LE footer length bounds (`-10`, `-13`, `-14`), Thrift Compact Protocol struct/delta field ID/varint/zigzag header validator (`-15`..`-19`).
- **Apache Arrow IPC stream message header validator**: continuation token `0xFFFFFFFF` (`-21`), 4-byte LE metadata length bounds and non-negative check (`-22`, `-24`, `-25`), 8-byte alignment check on metadata and body (`-23`, `-26`), EOS marker `0xFFFFFFFF 0x00000000`, multi-message stream walk (`-20`, `-27`).

## Guarantees

- **Zero libc / pure static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`37,642` bytes, SHA-256 `8807efe686533d63e283d3e53187de271af2df176bbd371676977e543088fad2`).
- **Pure-GS / zero `.sh`**: only `.gs`, `.elf`, `SHA256SUMS`, and `README.md`.
- **Strict linear `s:ints` & `iterate`**: single-use `ints` bindings (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion. `std/` untouched.

## Verification

Compiled with `gs_driver_p3.elf --det-compile tabular_codec_pure_gs_gate.gs tabular_codec_pure_gs_gate.elf --regions 1 --scalars 0 --geo 8192,0,0 --region-result`:

- **Gate summary (`s[7936..7947]`)**: `ok=1`, `32/32` PASS, `first_fail_id=0`, `marks=(1, 1, 1)` (CSV/TSV 1..12, Parquet/Thrift 13..22, Arrow IPC 23..32), `csv_formula_flag=1`, `parquet_footer_len=6`, `arrow_eos=1`, `total_checks=32`.
- **2-run output parity under `env -i PATH=""`** (`<Q 8192` + 32,768 zero bytes): SHA-256 `4302de79c79577326c963084c2d3f1df3221a110498248870b554721a712f2a3` (`32,768` bytes, identical across both runs).
