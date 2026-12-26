# Pure-GS Zero-Libc Apple ProRes `icpf` Frame Header Validator

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/apple-prores-icpf-hdr-pure-gs/`.
Zero edits to `std/`.

## Artifacts
- `apple_prores_icpf_hdr_pure_gs_gate.gs` — strict linear `s:ints` S1 source (flat `iterate(...)`, zero recursion, no bit-31 signed shifts).
- `apple_prores_icpf_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`14954` B, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — SHA-256 digests for all files in this directory.

## Validation Rules
- BE32 `frame_size` (`>= 28 && <= buf_len`, bit-31 overflow guarded).
- Exact 4-byte ASCII magic `"icpf"`.
- BE16 `header_size` (`>= 20 && <= frame_size - 8`).
- BE16 `version` in `{0, 1}`.
- 4-byte printable ASCII `encoder_id` (`0x20..0x7E`).
- BE16 `horizontal_size` / `vertical_size` in `1..16384`.
- Flags byte (`0x14`): 2-bit `chroma_format` in `{2, 3}` (4:2:2 / 4:4:4), 2-bit `interlace_mode` in `{0, 1, 2}`.
- Picture metadata fields parsed: `aspect_ratio_info`, `frame_rate_code`, `color_primaries`, `transfer_char`, `matrix_coeffs`, `alpha_channel_type`.

## Verification
- Compile: `env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile selfhost-pure-gs/integrations/apple-prores-icpf-hdr-pure-gs/apple_prores_icpf_hdr_pure_gs_gate.gs selfhost-pure-gs/integrations/apple-prores-icpf-hdr-pure-gs/apple_prores_icpf_hdr_pure_gs_gate.elf --geo 8192,0,0 --region-result`
- Runtime (`env -i PATH=""`): `44/44 PASS` (`overall_ok=1, total=44, pass=44, fail=0, grpA=16, grpB=14, grpC=14, magic=0x49435046`)
- ELF64 SHA-256 (2x det-compile): `929953add1e5d9861ec39a07d4739f5a5e6704d5dfd4102a9786f1f04642845a`
- 2-run output SHA-256 parity (`32,768 B`): `b90bd7ed018dd58453f75d12e990332fa008b612de330ad4482314c814ee68af`
