# scp-supercard-pro-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for the **SuperCard Pro `.scp`** 16-byte flux disk image header and track offset table.

## Checks enforced
- Buffer framing: requires `buf_len >= 16` and `buf_len >= 16 + (end_track + 1) * 4`.
- 3-byte magic (`0x00..0x02`): exact ASCII `"SCP"`.
- `num_revolutions` (`0x05`): strictly in `1..5`.
- `start_track` (`0x06`) & `end_track` (`0x07`): `start_track <= end_track <= 167`.
- `flags` (`0x08`): reserved high bits check (`(flags & 0xC0) == 0`).
- `bit_cell_width` (`0x09`): allowlist `{0, 8, 16}` (`0` = 16-bit default).
- `heads` (`0x0A`): strictly in `0..2`.
- `resolution` (`0x0B`): strictly `<= 10`.
- LE32 track offset table (`0x10..`): flat `iterate` over `0..167` validating every non-zero offset within `start_track..end_track` has bit-31 clear (`high_byte < 128`), `>= tbl_end`, and `< buf_len`.

## Build & Run
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/scp-supercard-pro-pure-gs/scp_supercard_pro_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/scp-supercard-pro-pure-gs/scp_supercard_pro_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs a 32,768-byte little-endian `s:ints` region with `<8i` summary at word index `7936` and 44 per-check pass/fail flags at word indices `7944..7987`.
