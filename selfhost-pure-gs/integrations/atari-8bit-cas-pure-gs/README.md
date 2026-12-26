# atari-8bit-cas-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Atari 8-bit cassette image (`.cas`) chunk streams (`"FUJI"`, `"baud"`, `"data"`, `"pwms"`, `"pwmc"`, `"pwmd"`, `"pwml"`).

## Coverage

- Chunk header (8 B LE): 4-byte ASCII chunk type (`"FUJI"`, `"baud"`, `"data"`, `"pwms"`, `"pwmc"`, `"pwmd"`, `"pwml"`), LE16 `chunk_len`, LE16 `aux`.
- Stream rules (flat iterative walk, up to 16 chunks): requires `"FUJI"` as the first chunk, rejects duplicate `"FUJI"` chunks, validates `"baud"` (`chunk_len == 0` and `aux` in `[300, 12000]`), allows `"data"` `aux` gap in `[0, 65535]`, verifies `pos + 8 + chunk_len <= in_len`, and requires exact consumption to `in_len` (no trailing bytes or truncation).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, no reserved keyword `record`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/atari-8bit-cas-pure-gs/atari_8bit_cas_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/atari-8bit-cas-pure-gs/atari_8bit_cas_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x41384331)`.
