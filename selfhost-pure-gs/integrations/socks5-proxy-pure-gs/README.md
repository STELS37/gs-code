# Pure-GS Zero-Libc RFC 1928/1929 SOCKS5 Proxy & Anti-SSRF Guard

Standalone deterministic Pure-GS zero-libc SOCKS5 protocol validator and anti-SSRF destination guard under `selfhost-pure-gs/integrations/socks5-proxy-pure-gs/`.

## Scope
- **Greeting / Method Negotiation**: `VER=5`, `NMETHODS` bounds, reject `NO ACCEPTABLE (0xFF)`.
- **RFC 1929 Auth**: `VER=1`, non-empty username/password bounds, reject control bytes and CRLF.
- **Request / Reply Framing**: `CMD` (`1=CONNECT`, `2=BIND`, `3=UDP ASSOCIATE`), `RSV=0`, `ATYP` (`1=IPv4`, `3=DOMAIN`, `4=IPv6`), exact packet length check, reject port `0`.
- **Anti-SSRF Policy Guard**: reject loopback (`127.0.0.0/8`, `::1`), unspecified (`0.0.0.0/8`, `::`), link-local/metadata (`169.254.0.0/16`, `fe80::/10`), RFC1918/ULA in strict public mode, IPv4-mapped bypass (`::ffff:127.0.0.1`, `::ffff:169.254.169.254`), domain trailing-dot/empty/control/CRLF smuggling.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/socks5-proxy-pure-gs/socks5_proxy_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/socks5-proxy-pure-gs/socks5_proxy_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- `stdin`: `uint64(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`s[0..8191]`).
- Summary at `s[7936..7943]` (byte offset `31744`): `(err=0, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x534F4335 "SOC5", det_ok)`.
- Per-check flags at `s[7001..7044]`: **44/44 PASS**.
