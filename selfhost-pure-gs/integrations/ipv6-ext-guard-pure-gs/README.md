# IPv6 Extension-Header & UDP Guard (`ipv6-ext-guard-pure-gs`)

Standalone deterministic Pure-GS zero-libc RFC 8200 IPv6 segment/extension-header chain parser, security verifier, and RFC 768 UDP framing/checksum guard.

## Guarantees
- Strict linear `s:ints`, zero recursion, zero libc (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- **IPv6 RFC 8200**: `version=6`, exact `payload_len` match (`40 + payload_len == pkt_len`), bounded extension-header walk (`max_hops <= 4`), Hop-by-Hop (`next_hdr=0`) permitted only immediately after the base header, reject deprecated Routing Header Type 0 (`RH0`, RFC 5095), reject duplicate Fragment headers (`next_hdr=44`), reject non-zero Fragment reserved bits, atomic (`off=0, m=0`), tiny/unaligned (`m=1` and `rem < 8` or `rem % 8 != 0`), overflow (`off*8 + rem > 65535`), and overlapping fragments, plus truncated/unknown header chains.
- **UDP RFC 768 & RFC 8200 §8.1**: 8-byte header bounds, exact `length == remaining`, strict-mode rejection of `src_port==0` or `dst_port==0`, rejection of zero UDP checksum over IPv6, and full RFC 1071 IPv6 pseudo-header checksum verification (including odd-length payloads).
- **ABI**: `region=8192` int32 words (`32768 B`), summary tuple at `s[7936..7943]` (`magic=0x49563645` `"IV6E"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ipv6-ext-guard-pure-gs/ipv6_ext_guard_pure_gs_gate.gs \
  /tmp/ipv6_ext_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/ipv6-ext-guard-pure-gs/SHA256SUMS
```
