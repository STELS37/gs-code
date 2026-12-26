# voc-audio-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for **Creative Voice File (`.voc`)** headers and blocks.

## Security & Framing Coverage (`42/42 PASS`)

- **Group A — Header Framing, Magic, Version & Checksum (21 checks)**:
  - Accepts v1.10 (`0x010A`, checksum `0x1129`) and v1.20 (`0x0114`, checksum `0x111F`) with exact 20-byte magic `"Creative Voice File\x1a"` and LE16 `header_size == 26`.
  - Rejects empty/short/oversized buffers, malformed magic / missing `0x1A`, invalid `header_size`, invalid versions, and mismatched validity checksums.
- **Group B — Block Types `0..9`, Truncation, Trailing Garbage & Anti-Bomb Cap (21 checks)**:
  - Accepts all block types `1..9` and multi-block chains ending in mandatory terminator `0x00`.
  - Rejects unknown block types (`10`, `255`), truncated 24-bit sizes/payloads, huge/0xFFFFFF sizes, missing terminator `0x00`, trailing garbage/duplicate terminator after `0x00`, and enforces anti-bomb cap (`32` data blocks PASS, `33` rejected).

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/voc-audio-hdr-pure-gs/voc_audio_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/voc-audio-hdr-pure-gs/voc_audio_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Strict linear single-use `s:ints`**: no recursion, no nested `iterate`, no signed bit-31 shifts, no reserved `record` keyword.
- **Zero-libc ELF64**: `` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **SHA-256**: ``.
- **2-run parity (`env -i PATH=""`)**: ``.
- **Region summary (`s[16000..16006]`)**: `OVERALL=1`, `PASS=42/42`, `FIRST_FAIL=0`, `A_PASS=21`, `B_OK=1`, `MAGIC=0x564f4331`.
- Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
