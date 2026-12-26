# Pure-GS Zero-Libc RFC 9293 TCP Segment, Options & Flag-Combo Guard

Standalone deterministic Pure-GS zero-libc TCP header parser, RFC 1071 IPv4 pseudo-header checksum verifier, TCP Options TLV validator, and anomaly/flag-combo guard under `selfhost-pure-gs/integrations/tcp-opts-guard-pure-gs/`.

## Scope
- **RFC 9293 Header**: data offset bounds (`5..15`), `doff * 4 <= tcp_len`, truncated header guard (`<20`), `src_port`/`dst_port` non-zero check, land-attack reject (`src_ip == dst_ip && src_port == dst_port`).
- **RFC 1071 Checksum**: IPv4 pseudo-header + TCP segment one's-complement checksum (handles odd/even payloads).
- **Flag-Combo Guards**: reject XMAS (`FIN+PSH+URG`), NULL (`0`), `SYN+FIN`, `SYN+RST`.
- **TCP Options TLV**: `EOL` (0), `NOP` (1), `MSS` (`kind=2, len=4, >=536`), `WScale` (`kind=3, len=3, <=14`), `SACK-Permitted` (`kind=4, len=2`), `SACK` (`kind=5, len=4n+2 >=6`), `Timestamp` (`kind=8, len=10`); reject infinite-loop `len=0`, `len=1`, and option header overflow.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tcp-opts-guard-pure-gs/tcp_opts_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tcp-opts-guard-pure-gs/tcp_opts_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- `stdin`: `uint64(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`s[0..8191]`).
- Summary at `s[7936..7943]` (byte offset `31744`): `(err=0, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x5443504F "TCPO", det_ok)`.
- Per-check flags at `s[7001..7042]`: **42/42 PASS**.
