# bufr-wmo-obs-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for WMO BUFR (`"BUFR"` Edition 3/4) meteorological observation messages.

## Checks
- **Section 0 (8 bytes):** ASCII magic `"BUFR"`, BE24 `total_len == buf_len` (`12..512`), edition in `{3, 4}`.
- **Section 1 (offset 8):** BE24 `s1_len >= 17` (Ed3) or `>= 22` (Ed4), within `end_off = buf_len - 4`, optional Section 2 flag bit 7 (`>= 128`) at byte `15` (Ed3) or `17` (Ed4).
- **Optional Section 2:** BE24 `s2_len >= 4`, within `end_off`.
- **Section 3:** BE24 `s3_len >= 7`, within `end_off`.
- **Section 4:** BE24 `s4_len >= 4`, exact boundary `s4_off + s4_len == end_off`.
- **End Section 5 (last 4 bytes):** ASCII magic `"7777"`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bufr-wmo-obs-hdr-pure-gs/bufr_wmo_obs_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bufr-wmo-obs-hdr-pure-gs/bufr_wmo_obs_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Stdin ABI: `u64(8192)` + `8192 * i32(0)`. Stdout ABI: `8192 * i32` (32,768 bytes).
Output header at `s[0..4]`: `MAGIC=0x42554652` (`"BUFR"`), `PASS=44`, `FAIL=0`, `TOTAL=44`, `ALL_OK=1`.
