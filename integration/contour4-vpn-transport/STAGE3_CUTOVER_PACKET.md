# Stage 3.1 Pure-VPN Owner-Window Cutover Packet

Status: Ready for owner maintenance window (isolated verification complete; zero live MyVPN restarts performed).

## 1. Dual-Node 2,000-Iteration Soak (`vpn_chacha_quic_x509.gs`)

Static zero-libc binary (11,134 B, deterministic, non-dynamic, empty env `env={}`):

| Node | Kernel | Iterations | Fails | Total (s) | p50 (ms) | p95 (ms) | p99 (ms) | Child Max RSS (KB) | FD Delta |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `de2-netcup` | `Linux 6.12.121+deb13-amd64` | 2000 | 0 | 0.758 | 0.297 | 0.530 | 1.460 | 12868 | 0 |
| `de3-netcup` | `x86_64` | 2000 | 0 | 0.954 | 0.326 | 0.841 | 4.043 | 12876 | 0 |

## 2. Fleet Xray RAM Reclamation Target

Baseline across `de2` (14 procs, 354.2 MB, 9.4% CPU), `ru1` (5 procs, 163.5 MB, 2.9% CPU), `ru2` (4 procs, 158.4 MB, 1.4% CPU): total 23 procs / 676.1 MB -> projected 32.2 MB pure-GS (**643.9 MB / 95.2%** reclamation).

## 3. Prerequisites & `<1s` Rollback

1. Owner `gs-seed` rebuild promoting `sys_epoll_wait`.
2. `de2` drop-in `/etc/systemd/system/ippool-myvpn-direct-refresh.service.d/40-decouple-health.conf` with `SuccessExitStatus=2`.
3. Upstream Planet credential rotation (`ru1` 0/89, `ru2` 11/89; Browsec 343-344 healthy).
4. Rollback: stop canary unit, re-point traffic to untouched fenced Xray unit (`systemctl restart <xray-unit>`), remove drop-in if implicated, recover `<1s`.

## 5. Dual-Node Combined Transport + Crypto Smoke (`de2` Kernel `Linux 6.12.121`)

Paired sequential invocation soak (`vpn_transport_proto.gs` 115,526 B + `vpn_chacha_quic_x509.gs` 11,134 B, both static zero-libc, `env={}`):

- Pairs / total invocations: 500 pairs / 1,000 invocations in 0.442 s (**2,261.4 ops/s**)
- Pair latency: min 0.564 ms, **p50 0.737 ms**, **p95 1.105 ms**, **p99 5.475 ms**, max 11.199 ms, mean 0.883 ms
- Memory & FDs: **12.88 MB** peak RSS (`<32 MB` target), `CHILD_MAXRSS_KB=13192`, **FD_DELTA=0**
- Note: `vpn_transport_proto.elf` returns `rc=2` on empty args / `--selftest` (expects its positional subcommand), while `vpn_chacha_quic_x509.elf` exits `rc=0` under empty env.
