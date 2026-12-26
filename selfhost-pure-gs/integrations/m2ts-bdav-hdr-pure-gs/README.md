# m2ts-bdav-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for Blu-ray BDAV MPEG-2 Transport Stream (`.m2ts`, 192-byte packet framing).

## Coverage

- Framing: `buf_len >= 192`, `buf_len % 192 == 0`, anti-bomb packet cap `<= 16` (`3072` B).
- `TP_extra_header` (4 B): `copy_permission_indicator` (2-bit) and 30-bit `arrival_timestamp` decoded safely via `(hi16, lo16)`.
- MPEG-2 TS header (188 B): sync byte `0x47` at packet offset `4`, `transport_error_indicator == 0`, `adaptation_field_control` in `{1, 2, 3}`, `transport_scrambling_control` rejects reserved `1`.
- Adaptation & PID guards: `afc == 2` requires `adaptation_field_length == 183`; `afc == 3` requires `0 <= adaptation_field_length <= 182`; PAT (`0x0000`) and null (`0x1FFF`) PIDs must be unscrambled.
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/m2ts-bdav-hdr-pure-gs/m2ts_bdav_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/m2ts-bdav-hdr-pure-gs/m2ts_bdav_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4D325453)`.
