# ofr-optimfrog-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for OptimFROG (`.ofr`) lossless audio headers (23-byte little-endian).

## Coverage

- Framing: `buf_len >= 23`, exact 4-byte ASCII magic `"OFR "` (`4F 46 52 20`), LE32 `hdr_size >= 15` with `8 + hdr_size <= buf_len`.
- Field & security bounds: rejects bit-31 negative-like `hdr_size`, `length`, and `sample_rate`; enforces `sample_type` in `0..9`, `channel_mode` in `{0, 1}`, LE32 `sample_rate` in `[8000, 192000]`, and `compression` in `0..15`.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ofr-optimfrog-hdr-pure-gs/ofr_optimfrog_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ofr-optimfrog-hdr-pure-gs/ofr_optimfrog_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4F465220)`.
