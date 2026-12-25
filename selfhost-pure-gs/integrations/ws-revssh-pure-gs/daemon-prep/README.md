# `ws-revssh-pure-gs/daemon-prep`

Pure-GS zero-libc ELF64 `EF_NET_TCP | EF_TIME` event-loop, classic `seccomp-BPF` allowlist, and systemd-canary contract harness (`ws_bridge_daemon_gate.{gs,elf}`), preparing replacement of Python `myvpn-revssh-ws-bridge.service` on `de2-netcup` (`127.0.0.1:20123 -> 127.0.0.1:20023`).

- Anchor: `1d4e3efb` (`../unified-runtime/ws_bridge_unified_gate.{gs,elf}`)
- Live `myvpn-revssh-ws-bridge.service` on `de2-netcup`: **untouched** (read-only snapshot).
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf`
- Build:
  ```text
  gs_driver_p3.elf --det-compile ws_bridge_daemon_gate.gs ws_bridge_daemon_gate.elf \
    --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
  ```
- Binary: `ws_bridge_daemon_gate.elf` (`55530` bytes, `+x`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- SHA-256: `d54e57f27640611d7d23b12c10dff1fd5727595f175bb7471ff23154a7af035b`
- Integrity: `sha256sum -c SHA256SUMS`

## Unified `4f712df7` Effect & Classic `seccomp-BPF` Contract

- Effect lattice: `EF_TIME=8`, `EF_NET_TCP=64`, required daemon mask `72` (`0x48 = EF_NET_TCP | EF_TIME`), valid subset of `504`.
- Default BPF verdict: `SECCOMP_RET_KILL_PROCESS` (`0x80000000`).
- Arch guard: `AUDIT_ARCH_X86_64` (`0xC000003E`).
- Emitted program: `24` `struct sock_filter` instructions (`192` bytes) in `s[6144..6191]`.
- Allowed base syscalls: `read(0)`, `write(1)`, `mmap(9)`, `exit(60)`, `exit_group(231)`.
- Allowed `EF_TIME(8)` syscall: `clock_gettime(228)`.
- Allowed `EF_NET_TCP(64)` daemon syscalls: `close(3)`, `poll(7)`, `socket(41)` (`SOCK_STREAM` only), `connect(42)`, `accept(43)`, `shutdown(48)`, `bind(49)`, `listen(50)`, `setsockopt(54)`, `getsockopt(55)`, `epoll_wait(232)`, `accept4(288)`.
- Fail-closed denials: `openat(257)`, `vfork(58)`, `execve(59)`, `wait4(61)`, `pipe2(293)`, `ptrace(101)`, `bpf(321)` -> `-101`; invalid masks (`7`, `512`, `73`) -> `-103`; non-`SOCK_STREAM` (`SOCK_DGRAM=2`, `SOCK_RAW=3`) -> `-105`.

## Wire ABI (`--region-result`)

- Stdin: 8-byte header (`[8192 u32 LE, 0 u32 LE]`) + `8192` signed 32-bit LE ints (`32768` bytes).
- Stdout: raw `8192` signed 32-bit LE ints (`32768` bytes).
- `s[2048]`: magic `1465078068` (`0x57534434` / `"WSD4"`).
- `s[2049]`: opcode (`1=bpf_emit`, `2=syscall_gate`, `3=guard_endpoints`, `4=daemon_init`, `5=accept_conn`, `6=poll_rw`, `7=sigterm`, `8=tick`, `9=health_check`, `99=selftest 16/16`).
- `s[4400..4424]`: daemon state block (`state`, `listen_ip/port`, `upstream_ip/port`, `max_sessions`, `active`, `total_accepted`, `total_rejected_limit`, `total_closed_clean`, `bytes_c2u`, `bytes_u2c`, `sigterm`, `drain_deadline_ms`, `drain_timeout_ms`, `now_ms`, `health_ready`, `bpf_loaded`, `bpf_insns`, `effect_mask`, `backlog`, `poll_events`, `half_closes`, `total_rejected_policy`, `last_action`).
- `s[4500..4563]`: 8 tracked session slots (8 words each).
- `s[8176..8183]`: `[ok, err, out_len, aux0(act/pass), aux1(http/code/tot), aux2(active), aux3(state), aux4(bpf_insns)]`.

## Systemd Canary Contract (`de2-netcup`)

Live unit snapshot (read-only, untouched): `/etc/systemd/system/myvpn-revssh-ws-bridge.service` (`DynamicUser=yes`, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, `ProtectKernelTunables=true`, `ProtectKernelModules=true`, `ProtectControlGroups=true`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `CapabilityBoundingSet=`, `AmbientCapabilities=`, `LockPersonality=true`, `MemoryMax=256M`, `LimitNOFILE=4096`).

Canary requirements preserved by this gate:
1. Exact endpoint binding `127.0.0.1:20123 -> 127.0.0.1:20023` (fail-closed reject on any other IP/port).
2. Active session cap enforced (`max_sessions` default `64`, hard ceiling `256`).
3. `health_check` returns `200` only when `READY`/`SERVING`, `bpf_loaded=1`, and `sigterm=0`; returns `503` immediately on `SIGTERM`/`DRAINING`/`STOPPED`.
4. `SIGTERM` triggers drain (`health_ready=0`, rejects new accepts with `20`/`503`), closes gracefully when active sessions reach `0`, or force-closes at `drain_deadline_ms` (`124`).

## Verification

Verified under `env -i PATH=""` with 2-run SHA-256 output parity:
- Internal selftest (`op=99`): `16/16 PASS`, `res=[1, 0, 0, 16, 16, 0, 4, 24]`, `parity=True`, output `sha256=ccfe77aee5c234183e9995967a1583666647ef8b0104e437cec281e8b39d68b4`.
- External replay (`op=1..9`): `16/16 PASS`.
