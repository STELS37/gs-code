# RTMP Chunk Stream & FLV Container Guard (Pure-GS zero-libc)

Autonomous deterministic Pure-GS zero-libc parser and security verifier for RTMP chunk stream framing and FLV container headers/tags.

## Scope
- **RTMP Chunk Stream**: `fmt` in `0..3`, canonical 1/2/3-byte basic header (`csid` `2..63`, `64..319`, `320..65599`), extended 4-byte timestamp when `ts == 0xFFFFFF` (MSB=0), `msg_type_id` allowlist (`1..6`, `8`, `9`, `18`, `20`), `chunk_size` bounds (`1..65536`), SetChunkSize payload check, exact framing (reject truncation & trailing garbage).
- **FLV Container**: exact `"FLV\x01"` magic, reserved flag bits `== 0`, exact `DataOffset == 9`, `PreviousTagSize0 == 0`, Tag `type` allowlist (`8` Audio, `9` Video, `18` ScriptData), reserved filter/top bits rejected, `DataSize <= 16 MB` cap, `StreamID == 0`, exact `PreviousTagSize == 11 + DataSize` match.

## Build & Gate
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rtmp-flv-pure-gs/rtmp_flv_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rtmp-flv-pure-gs/rtmp_flv_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
```

## Summary ABI
- Input: `u64_le(8192)` + 32,768 zero bytes.
- Output: 32,768 bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, rtmp_ok, flv_hdr_ok, flv_tag_ok, magic=0x52544D50 "RTMP")`.
- `s[7944..7987]`: per-check PASS flags (`0..43`).
