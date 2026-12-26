# psid-c64-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Commodore 64 `PSID`/`RSID` music headers (118/124-byte big-endian).

## Coverage

- Framing: `buf_len >= 118`, exact `"PSID"` or `"RSID"` magic, BE16 `version` in `1..4` (`RSID` requires `>= 2`), `data_offset` `0x0076` (v1) or `0x007C` (v2..v4) with `data_offset <= buf_len`.
- 6502 & song bounds: `1 <= songs <= 256`, `1 <= start_song <= songs`, `load_addr == 0` requires `>= 2` payload bytes, `RSID` requires `play_addr == 0`.
- Metadata strings: printable ASCII NUL-padded 32-byte `name`, `author`, and `released` fields (no control bytes, non-ASCII, or trailing bytes after NUL).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/psid-c64-hdr-pure-gs/psid_c64_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/psid-c64-hdr-pure-gs/psid_c64_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x50534944)`.
