# Stage 3.1 Pure-VPN Owner-Window Cutover Packet

Status: Ready for owner maintenance window (isolated verification complete; zero live MyVPN restarts performed).

## 1. Dual-Node 2,000-Iteration Soak (`vpn_chacha_quic_x509.gs`)

- `de2` (`Linux 6.12.121`): 2000 iters, 0 fails, 0.758 s, p50 0.297 ms, p95 0.530 ms, p99 1.460 ms, RSS 12,868 KB, `FD_DELTA=0`.
- `de3`: 2000 iters, 0 fails, 0.954 s, p50 0.326 ms, p95 0.841 ms, p99 4.043 ms, RSS 12,876 KB, `FD_DELTA=0`.

## 2. Fleet Xray RAM Reclamation Target

Baseline across `de2` (14 procs, 354.2 MB, 9.4% CPU), `ru1` (5 procs, 163.5 MB, 2.9% CPU), `ru2` (4 procs, 158.4 MB, 1.4% CPU): 23 procs / 676.1 MB -> projected 32.2 MB pure-GS (**643.9 MB / 95.2%** reclamation).

## 3. Prerequisites & `<1s` Rollback

1. Owner `gs-seed` rebuild promoting `sys_epoll_wait`.
2. `de2` drop-in `/etc/systemd/system/ippool-myvpn-direct-refresh.service.d/40-decouple-health.conf` (`SuccessExitStatus=2`).
3. Upstream Planet credential rotation (`ru1` 0/89, `ru2` 11/89; Browsec 343-344 healthy).
4. Rollback: stop canary, re-point traffic to untouched fenced Xray unit (`systemctl restart <xray-unit>`), remove drop-in if implicated, recover `<1s`.

## 4. Real Loopback TCP/UDP Burst + Reconnect Stress (`de3`) & Blind Arena Launcher

- `de3` `vpn_transport_proto.elf selftest`: `rc=0`; `vpn_chacha_quic_x509.elf`: `rc=0` (static zero-libc, `env={}`).
- `de3` loopback TCP burst (16 reconnects x 32 frames x 4,096 B = 2.00 MiB, `TCP_NODELAY`): 0.116 s, 17.2 MB/s, p50 0.042 ms, p95 0.608 ms, p99 3.925 ms.
- `de3` loopback UDP QUIC-like burst (500/500 packets x 1,200 B): 0.051 s, 9,725 pps, p50 0.037 ms, p95 0.108 ms, p99 1.296 ms, child max RSS 13,488 KB, `FD_DELTA=0`.
- Pure-GS Blind Agent Arena launcher (`benchmarks/agentic-arena/blind_arena_launcher.gs`, 2,835 B, `<8q -> <q`, zero-libc, outside `std/`): 9/9 tests PASS (`DET=2/2`, `FD_DELTA=0`), fail-closed `201` (`UNCONFIGURED_NO_API_KEY`) when API key is absent, guards `baseline>=30`, `v2>=1000`, `panel==52`, `arms==5`, `checksum==809134000`, `std<=120`, `tracked<=800`.
