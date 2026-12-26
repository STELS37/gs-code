# Stage 3.1 Pure-VPN Owner-Window Cutover Packet

Status: Ready for owner maintenance window (isolated verification complete; zero live MyVPN restarts performed).

## 1. Dual-Node 2,000-Iteration Soak (`vpn_chacha_quic_x509.gs`)

Static zero-libc binary (11,134 B, deterministic, non-dynamic, empty env `env={}`):

| Node | Kernel | Iterations | Fails | Total (s) | p50 (ms) | p95 (ms) | p99 (ms) | Child Max RSS (KB) | FD Delta |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `de2-netcup` | `Linux 6.12.121+deb13-amd64` | 2000 | 0 | 0.758 | 0.297 | 0.530 | 1.460 | 12868 | 0 |
| `de3-netcup` | `x86_64` | 2000 | 0 | 0.954 | 0.326 | 0.841 | 4.043 | 12876 | 0 |

Verified crypto/policy coverage: ChaCha20-Poly1305 (RFC 8439 + tamper reject), UDP/QUIC seccomp-BPF allow/deny filter, and X.509 CA chain validation policy.

Prior cross-node `de3 <-> de2` (`wg-de3`) transport soak reference: 128 MiB bidirectional transfer at 129.7 MB/s (~1.04 Gbit/s), 14.40 ms avg handshake, 20.0 MB peak RSS, ALPN h2 decoy HTTP/1.1 200 OK, FD_DELTA=0.

## 2. Fleet Xray RAM Reclamation Target

Read-only baseline snapshot across `de2`, `ru1`, and `ru2`:

| Node | Live Xray Procs | Live Xray RSS (MB) | Steady-State CPU |
|---|---:|---:|---:|
| `de2` | 14 | 354.2 | 9.4% |
| `ru1` | 5 | 163.5 | 2.9% |
| `ru2` | 4 | 158.4 | 1.4% |
| **Total** | **23** | **676.1** | **13.7%** |

Projected pure-GS VPN client footprint: **32.2 MB** (**643.9 MB / 95.2%** RAM reclamation).

## 3. Remaining Prerequisites & Owner-Window Checklist

1. **Compiler prerequisite**: Owner `gs-seed` rebuild promoting `sys_epoll_wait` for the in-binary epoll server loop.
2. **Decouple refresh exit status (`de2`)**: Install systemd drop-in `/etc/systemd/system/ippool-myvpn-direct-refresh.service.d/40-decouple-health.conf`:
   ```ini
   [Service]
   SuccessExitStatus=2
   ```
   Then run `systemctl daemon-reload && systemctl restart ippool-myvpn-direct-refresh.service`.
3. **Upstream Planet credential rotation (`ru1`, `ru2`)**: Local Planet files are freshly synced, yet live health stands at `ru1` 0/89 and `ru2` 11/89 (floor 0.7000). Rotate upstream Planet credentials/endpoints and confirm path recovery before switching ingress traffic (Browsec remains healthy at 343-344 paths).
4. **Canary switch**: Roll out pure-GS transport binary to `de2` canary first, confirm handshake, ALPN h2 decoy HTTP/1.1 200 OK, RSS < 35 MB, and FD_DELTA=0 before expanding to `ru1` and `ru2`.

## 4. Sub-Second (`<1s`) Rollback Procedure

If any post-cutover health check fails (exit non-zero, handshake latency regression, decoy mismatch, or FD growth):

1. Stop canary unit and immediately re-point traffic symlink/unit to the untouched fenced Xray unit (`systemctl restart <xray-unit>`).
2. Remove `/etc/systemd/system/ippool-myvpn-direct-refresh.service.d/40-decouple-health.conf` if the drop-in itself is implicated and run `systemctl daemon-reload`.
3. Verify live egress probes recover inside 1 second and preserve logs for triage.
