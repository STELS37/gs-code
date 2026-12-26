# AV1 OBU / HEVC NAL Unit Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier (`av1_hevc_nal_pure_gs_gate.{gs,elf}`) with strict linear `s:ints` and zero edits to `std/`.

## Coverage (44 checks)
- **AV1 OBU (22 checks)**: `obu_forbidden_bit == 0`, `obu_reserved_1bit == 0`, `obu_type` allowlist (`1..8`, `15`), extension header (`temporal_id`, `spatial_id`, `reserved_3bits == 0`), canonical unsigned LEB128 `obu_size` (1..4 bytes, rejects overlong/overflow/truncation/trailing garbage), optional unsized OBU, anti-DoS count cap (`<= 32`).
- **HEVC / H.265 NAL (22 checks)**: Annex-B (`00 00 01` / `00 00 00 01`) and 4-byte BE length-prefixed framing, `forbidden_zero_bit == 0`, `nuh_temporal_id_plus1 >= 1`, `nuh_layer_id`, `nal_unit_type` allowlist (`0..9`, `16..21`, `32..40`), overflow/truncation/zero-length guards, anti-DoS unit count cap (`<= 32`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/av1-hevc-nal-pure-gs/av1_hevc_nal_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/av1-hevc-nal-pure-gs/av1_hevc_nal_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
