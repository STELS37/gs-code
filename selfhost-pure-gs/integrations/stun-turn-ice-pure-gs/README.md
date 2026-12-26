# stun-turn-ice-pure-gs

Standalone deterministic **Pure-GS zero-libc** security verifier for:
- **STUN (RFC 8489)**: 20-byte header (`top 2 bits == 00`), magic cookie `0x2112A442`, `messageLength` multiple of 4, exact framing bounds, 4-byte padded TLV attributes, unknown comprehension-required attribute rejection (`< 0x8000`), duplicate `USERNAME`/`REALM` rejection, `XOR-MAPPED-ADDRESS` XOR decoding, and `FINGERPRINT` CRC-32 XOR `0x5354554E` verification (split-16 IEEE 802.3 CRC-32 avoiding signed `i32` bit-31 shifts).
- **TURN ChannelData (RFC 8656)**: channel number `0x4000..0x7FFF` guard, truncation & trailing-byte rejection with 4-byte padding.
- **ICE Candidate & Priority (RFC 8445)**: `PRIORITY` bounds (`type_pref 0..126`, `local_pref 0..65535`, `comp_id 1..256`), strict external IPv4 policy rejecting unspecified (`0.0.0.0/8`), loopback (`127.0.0.0/8`), link-local (`169.254.0.0/16`), and multicast/reserved (`224.0.0.0/3`) peer/relay/mapped candidates.

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/stun-turn-ice-pure-gs/stun_turn_ice_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/stun-turn-ice-pure-gs/stun_turn_ice_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/stun-turn-ice-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 B LE)
- `s[0..511]`: input STUN/TURN packet buffer (1 byte per `i32` word, masked `& 255`)
- `s[1024..1048]`: error code, STUN header/attr counters, decoded `XOR-MAPPED-ADDRESS`, CRC-32 split-16, TURN channel & ICE priority outputs
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, stun_ok, turn_ice_ok, abi_ver=1, magic=0x5354554E "STUN")`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags (`1..42`)

## Checks Breakdown (`42/42 PASS`)
- `1–15`: STUN 20-byte header framing, magic cookie, length bounds, `XOR-MAPPED-ADDRESS` decoding & `FINGERPRINT` CRC-32
- `16–28`: TLV attribute padding, unknown comprehension-required reject, duplicate `USERNAME`/`REALM`, `MESSAGE-INTEGRITY`/`PRIORITY`/`USE-CANDIDATE`/`ICE-CONTROLLING` lengths
- `29–34`: strict external IPv4 policy (reject `0.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `224.0.0.0/3`, invalid address family)
- `35–42`: TURN ChannelData (`0x4000..0x7FFF`) framing/padding bounds & ICE `PRIORITY` validation
