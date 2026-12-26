# shn-shorten-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Shorten (`.shn`) lossless audio header.

## Checks Enforced

- `buf_len >= 16` and exact 4-byte ASCII magic `"ajkg"` (`61 6A 6B 67`)
- `version` in `1..3`, `file_type` in `1..6`, `channels` in `1..8`, `max_lpc` in `0..32`
- `block_size` (BE32) in `1..65536` with high-bit (`>= 0x80000000`) anti-overflow rejection
- `mean` in `0..16`, `nwrap` in `0..32`
- `skip_bytes` (BE16) `<= buf_len - 16`
- Optional `"SEEK"` seek-table check at `16 + skip_bytes`: verifies header bounds, high-bit anti-overflow, and `seek_len <= buf_len - (off + 8)`

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/shn-shorten-hdr-pure-gs/shn_shorten_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/shn-shorten-hdr-pure-gs/shn_shorten_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/shn-shorten-hdr-pure-gs/shn_shorten_hdr_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 0, 1397247537, 1)` (`0x53484E31` = `"SHN1"`).
