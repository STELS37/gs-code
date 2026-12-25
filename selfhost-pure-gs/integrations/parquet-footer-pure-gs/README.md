# parquet-footer-pure-gs

Standalone deterministic Pure-GS zero-libc Apache Parquet (`PAR1`) footer parser and Thrift Compact Protocol `FileMetaData` security verifier.

## Artifacts & Verification

- Source: `parquet_footer_pure_gs_gate.gs`
- Binary: `parquet_footer_pure_gs_gate.elf`
  - Size: `38602` bytes
  - SHA-256: `a6dac43b6342697eb79733253b9feb6e4d68cf330c9fb8cb3462cae131d18867`
  - Build: `gs_driver_p3.elf --det-compile parquet_footer_pure_gs_gate.gs parquet_footer_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
  - `DET=true` (identical SHA-256 across 2 builds)
  - `INTERP=0 DYNAMIC=0 NEEDED=0`
- Execution (`env -i PATH=""` on 8192-word zero region):
  - `PASS/TOTAL`: `42/42` (`20` positive/codec/structural + `22` fail-closed security guards)
  - 2-run output SHA-256 parity: `true` (`32768` bytes, `2fb14d4a34b73d00c891988245cc7649f98e22a9fd4573a380ad33907956326c`)
  - Summary words `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1347441201)` (`magic = 0x50514631 = "PQF1"`)

## Coverage

- **Parquet Container Framing**: `PAR1` header and footer magic verification, 4-byte LE `footer_len` bounds (reject `0`, overflow/high-bit, truncation, overlap with header).
- **Thrift Compact Protocol**: bounded uvarint (max 10 bytes, overflow check on 10th byte), zigzag decode (no XOR), field-delta and long-form `delta=0` headers, types `BOOLEAN_TRUE`/`BOOLEAN_FALSE`/`BYTE`/`I16`/`I32`/`I64`/`DOUBLE`/`BINARY`/`LIST`/`SET`/`MAP`/`STRUCT`, explicit bounded iterative skip stack (`max_depth = 8`), list/map length limit (`max_list = 64`), binary length limit (`max_str = 128`).
- **`FileMetaData` Structural Checks**: `version` in `{1, 2}`, `schema` non-empty (`<= 32`), `num_rows >= 0`, `RowGroup` non-negative `total_byte_size`/`num_rows`/`total_compressed_size`, `ColumnChunk` `file_offset` and `ColumnMetaData.data_page_offset` within `[4, data_end)`, fail-closed on missing `STOP` or trailing bytes.
- **Strict Linear `s:ints`**: zero recursion, zero multi-use `let` bindings on `ints`, zero modifications to `std/`.

## Region ABI (`8192` `i32` words / `32768` B LE)

- `s[0..511]`: input file byte buffer (1 byte per `i32` word, masked `& 255`)
- `s[1024..1071]`: parser state and error code (`s[1024]`: `0` OK, `1..16` fail-closed error codes)
- `s[1600..1695]`: iterative Thrift skip stack (up to 16 frames × 4 words)
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, codec_ok, guard_ok, abi_ver=1, magic=1347441201)`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`
