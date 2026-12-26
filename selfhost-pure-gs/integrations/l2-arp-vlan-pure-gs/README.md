# l2-arp-vlan-pure-gs

Standalone deterministic **Pure-GS zero-libc** subsystem implementing:
- **Ethernet II / IEEE 802.1Q & 802.1ad (QinQ)** parser & security guard (`>=14`/`>=18`/`>=22` B frame bounds, EtherType allowlist `0x0800`/`0x0806`/`0x86DD`/`0x8100`/`0x88A8`, `PCP`/`DEI`/`VID`, reject reserved `VID=4095`, strict `VID=0` guard, double-`0x8100` guard, >2 VLAN tag QinQ bypass guard, bogon src MAC guard).
- **RFC 826 ARP** validator & **DAI / static IP-to-MAC binding** guard (`HTYPE=1`, `PTYPE=0x0800`, `HLEN=6`, `PLEN=4`, `OPER=1|2`, gratuitous detection, Ethernet src MAC vs ARP SHA consistency, strict bogon `SPA`/`TPA` rejection for `0.0.0.0`/loopback/`255.255.255.255`, fail-closed static binding table).

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/l2-arp-vlan-pure-gs/l2_arp_vlan_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/l2-arp-vlan-pure-gs/l2_arp_vlan_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/l2-arp-vlan-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)
- `s[0..127]`: input Ethernet frame bytes (1 byte per `i32` word, masked `& 255`)
- `s[512..541]`: static IP-to-MAC binding table (up to 3 entries × 10 words: 4B IP + 6B MAC)
- `s[1024..1038]`: error code, EtherType, VLAN count/TPID/PCP/DEI/VID, `l3_offset`, ARP `oper`/gratuitous, `dai_ok`, `bind_count`
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, l2_ok, arp_ok, abi_ver=1, magic=0x4C324150 "L2AP")`
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`)

## Checks Breakdown (`40/40 PASS`)
- `1–18`: Ethernet II, 802.1Q, 802.1ad (QinQ), VID guards, truncation & bogon src MAC
- `19–40`: Bogon src MAC, RFC 826 ARP framing, DAI MAC match, bogon SPA/TPA & static IP-to-MAC binding
