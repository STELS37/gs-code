# flac-meta-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for FLAC metadata blocks.

## Enforced Guards
- Framing: exact 4-byte magic `"fLaC"`, mandatory first `STREAMINFO` block (`type == 0`, `length == 34`), block type allowlist `0..6` (rejects `7..126` reserved and `127` invalid), rejects duplicate `STREAMINFO`, single `last_flag == 1` at exact EOF, block count cap `<= 16`, rejects truncation and trailing garbage.
- `STREAMINFO`: `16 <= min_block_size <= max_block_size <= 65535`, `max_frame_size == 0 || max_frame_size >= min_frame_size`, `sample_rate` in `1..655350`, `channels` in `1..8`, `bits_per_sample` in `4..32`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/flac-meta-pure-gs/flac_meta_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/flac-meta-pure-gs/flac_meta_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
