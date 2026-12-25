# Pure-GS Zero-Libc BGP-4 (RFC 4271) & AS_PATH / ROA Guard

Standalone deterministic Pure-GS zero-libc BGP-4 framing parser, 4-byte ASN `AS_PATH` loop/bogon guard, and ROA-style route-origin policy engine under `selfhost-pure-gs/integrations/bgp4-guard-pure-gs/`.

## Scope
- **Framing**: 16-byte all-`0xFF` marker, length bounds (`19..4096`), valid message types (`1=OPEN`, `2=UPDATE`, `3=NOTIFICATION`, `4=KEEPALIVE`).
- **OPEN**: version=4, holdTime (`0` or `>=3`), non-bogon AS, non-zero/non-broadcast BGP-ID, `optParmLen` consistency.
- **UPDATE**: `withdrawnRoutesLen` / `pathAttributesLen` / NLRI bounds consistency, IPv4 prefix length (`0..32`) and truncation checks.
- **AS_PATH Guard**: loop detection against `own_asn`, 2-byte/4-byte private/bogon ASN reject (`0`, `64512..65534`, `65535`, `4200000000..4294967294`, `4294967295`), max path length (`<=64`).
- **IPv6 prefix-len bounds**: `0..128` validator.
- **ROA policy engine**: `(prefix, maxLen, originASN)` -> `ROA_VALID (1)`, `ROA_INVALID (2)`, `ROA_UNKNOWN (0)`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bgp4-guard-pure-gs/bgp4_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bgp4-guard-pure-gs/bgp4_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- `stdin`: `uint64(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`s[0..8191]`).
- Summary at `s[7936..7943]` (byte offset `31744`): `(err=0, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x42475034 "BGP4", det_ok)`.
- Per-check flags at `s[7001..7042]`: **42/42 PASS**.
