# Owner-Window Master Runbook (GS Core v2)

Status: Ready for owner maintenance window (isolated verification complete; zero live VPN restarts performed).

## Live Xray / Hysteria2 vs Pure-VPN 4.4 Read-Only Snapshot (2026-12-26)

Read-only snapshot (zero restarts of live VPN services):

| Node | Live Xray Procs | Live Xray RSS (MB) | Live Xray CPU | Live Hysteria2 Procs |
|---|---:|---:|---:|---:|
| `de2` | 18 | 381.6 | 16.8% | 0 |
| `de3` | 5 | 32.9 | 11.1% | 0 |
| **Combined `de2+de3`** | **23** | **414.5** | **27.9%** | **0** |

Pure-VPN 4.4 (`vpn_transport_proto.gs` + `vpn_chacha_quic_x509.gs`, zero-libc, static, `env={}`) verified metrics on `de2` kernel (`Linux 6.12.121+deb13-amd64`):

- Loopback TCP burst (`16` reconnects x `32` frames x `4,096 B` = `2.00 MiB`, `TCP_NODELAY`): **40.8 MB/s** (`0.049 s`), p50 **0.067 ms**, p95 **0.151 ms**, p99 **0.433 ms**.
- Loopback UDP QUIC-like burst (`500/500` x `1,200 B`): **14,679 pps** (`0.034 s`), p50 **0.067 ms**, p95 **0.096 ms**, p99 **0.127 ms**.
- Footprint & leaks: child max RSS **12,560 KB** (`~12.3 MB` vs `414.5 MB` live Xray across `de2+de3`), **FD_DELTA=0**.
- Full-PASS crypto pairs (`vpn_transport_proto.gs selftest` + `vpn_chacha_quic_x509.gs`): `2/2` PASS (`0` fails, `10.649 s` under `nice -n 10`).
- Prior `de3 <-> de2` (`wg-de3`) 128 MiB transport soak reference: **129.7 MB/s** (`~1.04 Gbit/s`), `14.40 ms` avg handshake, `20.0 MB` peak RSS, ALPN h2 decoy `HTTP/1.1 200 OK`, `FD_DELTA=0`.
- Fleet reclamation target (incl. `ru1`/`ru2` prior snapshot): **643.9 MB / 95.2%** projected RAM reduction.

## `gsd` Socket Activation & `gssr_lru_dispatch` Readiness

- `std/gsd_sock.gs`, `tools/gs-swarm-daemon/gsd_sock_status.gs`, and `tools/gs-swarm-daemon/gsd_cutover_canary_cli.gs` track `LISTEN_FDS=1` socket activation readiness in `origin/main`.
- `std/gssr_worker_dispatch.gs`, `tools/gs-compute-worker/gssr_lru_dispatch.gs`, and `tools/gs-compute-worker/systemd/gssr-worker.service` track the 4-worker LRU fanout dispatcher in `origin/main`.
