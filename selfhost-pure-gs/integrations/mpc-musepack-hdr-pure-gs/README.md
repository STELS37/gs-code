# mpc-musepack-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for Musepack SV8 (`.mpc`) packet streams and the SH (Stream Header) packet.

## Checks Enforced

- `buf_len >= 12` and exact 4-byte ASCII magic `"MPCK"` (`4D 50 43 4B`)
- Iterative packet walk (cap `<= 16` packets, exact consumption, no trailing garbage)
- 2-byte uppercase ASCII packet keys (`'A'..'Z'`)
- Strict SV8 7-bit varint packet size (1..4 bytes, rejects leading `0x80` and `> 4` bytes, requires `pkt_size >= 2 + varint_len`)
- First packet must be `"SH"` with payload `>= 10` bytes, `stream_version == 8`, `sample_rate_idx` in `0..3` (`44100/48000/37800/32000`), `max_band` in `0..31`, `channels_minus_1` in `0..7` (1..8 channels)

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mpc-musepack-hdr-pure-gs/mpc_musepack_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mpc-musepack-hdr-pure-gs/mpc_musepack_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/mpc-musepack-hdr-pure-gs/mpc_musepack_hdr_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 1, 1297105739, 1)` (`0x4D50434B` = `"MPCK"`).
