# ibm-os2-mkmsg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for IBM OS/2 and DOS `.MSG` message files (`0xFF "MKMSGF\0"` 32-byte header and message offset index table).

## Validation Rules
- `buf_len >= 32`
- Magic (`0x00..0x07`): `0xFF "MKMSGF\0"`
- `component_id` (`0x08..0x0A`): 3 uppercase ASCII letters (`'A'..'Z'`)
- `num_msgs` (`0x0B..0x0C`, LE16): `1..256`
- `first_msg_num` (`0x0D..0x0E`, LE16): any 16-bit value
- `offset_size` (`0x0F`): `0` (16-bit LE offsets) or `1` (32-bit LE offsets)
- `version` (`0x10..0x11`, LE16): `0` or `2`
- `index_off` (`0x12..0x13`, LE16): `>= 32`, index table fits within `[index_off, buf_len]`
- Index table walk (flat `iterate`, zero nested loops, no bit-31 signed shifts): each message offset lies in `[32, buf_len)` and is monotonically non-decreasing

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ibm-os2-mkmsg-hdr-pure-gs/ibm_os2_mkmsg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ibm-os2-mkmsg-hdr-pure-gs/ibm_os2_mkmsg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Self-test: `48/48 PASS` (`magic_tag=0x4D4D5347` `"MMSG"`)
- Linkage: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Deterministic build parity: `DET=true`
