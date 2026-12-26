# mp3-id3v2-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for ID3v2.3 / ID3v2.4 tag headers and frame walkers.

## Enforced Guards
- Header: exact 3-byte magic `"ID3"`, `major` in `{3, 4}`, `revision != 0xFF`, reserved flag bits `== 0` (`0x1F` for v2.3, `0x0F` for v2.4), strict synchsafe 28-bit tag size (`< 0x80` per byte), exact bounds (`10 + tag_size <= buf_len`).
- Frame walker: strictly `[A-Z0-9]` 4-byte frame IDs, v2.3 BE32 (overflow-guarded) vs v2.4 synchsafe frame size, `frame_size > 0` within `tag_end`, trailing zero-only padding verification, frame count cap `<= 32`, rejects duplicate `TIT2` / `TPE1`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mp3-id3v2-hdr-pure-gs/mp3_id3v2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mp3-id3v2-hdr-pure-gs/mp3_id3v2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
