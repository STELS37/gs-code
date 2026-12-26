# dbm-digibooster-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for DigiBooster Pro (`.dbm`) IFF-style chunk streams (big-endian).

## Coverage

- Framing: `buf_len >= 8`, exact `"DBM0"` magic (`44 42 4D 30`), `ver_major` in `{2, 3}`, `ver_minor <= 99`, iterative chunk walk capped at 24 chunks with uppercase ASCII 4CC IDs, BE32 size bit-31 overflow guard, exact `pos + 8 + size <= buf_len`, and trailing-garbage rejection.
- Security guards: mandatory unique `"INFO"` chunk (`size == 10`, BE16 `instruments <= 255`, `samples <= 255`, `songs >= 1`, `patterns <= 256`, `channels` in `[1, 128]`), optional `"NAME"` chunk (`size == 44`, printable ASCII NUL-padded), plus recognition of `"SONG"`, `"INST"`, `"PATT"`, `"SMPL"` chunks.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dbm-digibooster-hdr-pure-gs/dbm_digibooster_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dbm-digibooster-hdr-pure-gs/dbm_digibooster_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x44424D30)`.
