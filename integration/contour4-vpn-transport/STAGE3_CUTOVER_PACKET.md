# Stage 3.1 Pure-VPN Owner-Window Cutover Packet

Status: Ready for owner maintenance window (isolated verification complete; zero live MyVPN restarts performed).

## 7. Completed `de2` Kernel (`Linux 6.12.121`) Loopback TCP/UDP & Full-PASS Proof

Completed in 11.145 s total under `nice -n 10` (`DE2_FAST_TMP_CLEAN=1`, zero live MyVPN restarts):

- Full-PASS crypto pairs (`vpn_transport_proto.elf selftest` + `vpn_chacha_quic_x509.elf`, `env={}`): 2/2 PASS (0 fails), 10.649 s total (~5.4 s/pair under `nice -n 10`).
- Loopback TCP burst (16 reconnects x 32 frames x 4,096 B = 2.00 MiB, `TCP_NODELAY`): **0.049 s**, **40.8 MB/s**, **p50 0.067 ms**, **p95 0.151 ms**, **p99 0.433 ms**.
- Loopback UDP QUIC-like burst (500/500 packets x 1,200 B): **0.034 s**, **14,679 pps**, **p50 0.067 ms**, **p95 0.096 ms**, **p99 0.127 ms**.
- Memory & FDs: child max RSS **12,560 KB**, **FD_DELTA=0**.
