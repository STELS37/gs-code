# ecm-errcode-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **ECM (Error Code Modeler `.ecm`)** 4-byte header and block-type run stream framing.

## Checks enforced
- Buffer framing: requires `buf_len >= 9` (4-byte magic + 1-byte sentinel terminator + 4-byte trailing EDC/CRC32 slot).
- 4-byte magic (`0x00..0x03`): exact `"ECM\x00"` (`45 43 4D 00`).
- Flat iterative run descriptor walker (capped at 16 runs):
  - Low 2 bits: `type` in `0..3` (`0` raw `1` B/unit, `1` Mode 1 `2048` B/sector, `2` Mode 2 Form 1 `2052` B/sector, `3` Mode 2 Form 2 `2324` B/sector).
  - Base-128 continuation varint `count` with `0x80` bit (capped at 4 bytes / `count <= 65535` to prevent integer overflow).
  - Sentinel terminator `0x00` (`type == 0`, `count == 0`, no continuation).
- Exact payload bounds & trailing EDC/CRC32 check: verifies every run fits strictly within `buf_len` and `pos + 4 == buf_len` after the terminator (rejects truncation, missing terminator, and trailing garbage).

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ecm-errcode-hdr-pure-gs/ecm_errcode_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ecm-errcode-hdr-pure-gs/ecm_errcode_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 44 per-check pass/fail flags at word indices `7944..7987`.
