# sgi-irix-snoop-cap-pure-gs

Standalone deterministic Pure-GS zero-libc validator for **SGI / Sun snoop (RFC 1761)** 16-byte big-endian capture file headers and 24-byte packet record streams.

## Scope & Error Codes

File header (`0x00..0x0F`, 16 bytes, big-endian):
- `0x00..0x07`: exact 8-byte signature `"snoop\0\0\0"`
- `0x08..0x0B`: BE32 `version == 2`
- `0x0C..0x0F`: BE32 `datalink_type` in `{0..10, 16, 17, 26}`

Packet records (24-byte BE header each, flat walk):
- `orig_len`, `incl_len <= orig_len`
- `pkt_rec_len >= 24 + incl_len` and `pkt_rec_len % 4 == 0`
- `cum_drops`, `ts_sec`, `ts_usec < 1000000`
- `pkt_rec_len <= buf_len - off` (no bit-31 overflow)

| Code | Meaning |
| --- | --- |
| `0` | Valid RFC 1761 snoop capture |
| `1` | Truncated file header (`buf_len < 16`) |
| `2` | Bad magic (expected `"snoop\0\0\0"`) |
| `3` | Bad `version` (`!= 2`) or invalid `datalink_type` |
| `4` | Truncated packet header (`0 < remaining < 24`) |
| `5` | Bit-31 overflow in packet BE32 field |
| `6` | `incl_len > orig_len` |
| `7` | `pkt_rec_len < 24 + incl_len` or unaligned (`% 4 != 0`) |
| `8` | `ts_usec >= 1000000` |
| `9` | Out-of-bounds `pkt_rec_len` |
| `10` | Record cap exceeded / unconsumed bytes |

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sgi-irix-snoop-cap-pure-gs/sgi_irix_snoop_cap_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sgi-irix-snoop-cap-pure-gs/sgi_irix_snoop_cap_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + b"\x00" * 32768` under `env -i PATH=""`.
Output summary at `s[0..4]`: `(0x534E4F50, 44, 0, 44, 1)` (`"SNOP"`).
