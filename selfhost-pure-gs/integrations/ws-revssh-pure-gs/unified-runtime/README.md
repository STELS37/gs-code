# `ws-revssh-pure-gs/unified-runtime`

Unified pure-GS zero-libc ELF64 runtime/replay harness combining:
- RFC 6455 upgrade & binary-frame codec (`../ws_revssh_codec_gate.{gs,elf}`, anchor `6f568fdb`)
- Bidirectional WS<->TCP bridge state-machine & backpressure controller (`../bridge-sm/ws_bridge_sm_gate.{gs,elf}`, anchor `95cf4ec8`)

End-to-end deterministic simulator of `myvpn-revssh-ws-bridge.service` lifecycle:
`INIT -> UPGRADE (HTTP/1.1 101) -> 41-byte SSH-2.0 banner relay -> bidirectional framed data & fragmentation/reassembly -> keepalive ping/pong -> backpressure (high_wm/low_wm) & Send-Q stall recovery -> half-close (TCP FIN / WS Close) -> CLOSED`.

## Build & Verification

- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf`
- Command:
  ```text
  gs_driver_p3.elf --det-compile ws_bridge_unified_gate.gs ws_bridge_unified_gate.elf \
    --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
  ```
- Binary: `ws_bridge_unified_gate.elf` (`710554` bytes, `+x`, `DET=true`, `ELF64_ZERO_LIBC=PASS`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Runtime SHA-256: `5a60b897676f981b930aa7a0ce752159abaa67ffc1e442d2b1e8f1f86886cd4d`
- Integrity: `sha256sum -c SHA256SUMS`

## Wire ABI (`--region-result`)

- Stdin: 8-byte header (`[8192 u32 LE, 0 u32 LE]`) + `8192` signed 32-bit LE ints (`32768` bytes).
- Stdout: raw `8192` signed 32-bit LE ints (`32768` bytes).
- Input header:
  - `s[2048]`: magic `1465078067` (`0x57535533`)
  - `s[2049]`: opcode (`1=init`, `2=upgrade`, `3=ws_wire_in`, `4=tcp_in`, `5=ws_tx_drain`, `6=tcp_tx_drain`, `7=tick`, `8=tcp_fin`, `9=close_ack`, `10=ef_net_tcp_check`, `11=guard_target`, `12=check_bounds`, `99=selftest 15/15`)
  - `s[2050]`: `lenA` (`0..2048`)
  - `s[2051..2057]`: opcode parameters
  - `s[2064..4111]`: Input A bytes
- Persistent state: `s[4400..4432]` (isolated from `std/sha1` + `std/base64` scratch at `s[0..2047]`).
- Fragment reassembly buffer: `s[4500..5523]` (max `1024` B).
- Output bytes: `s[6144..8175]` (max `2032` B).
- Result slots `s[8176..8183]`: `ok, err, out_len, aux0(act/pass), aux1(http/cc/tot), aux2(bp), aux3(state), aux4(cc)`.

## Covered Replay Scenarios

Verified under `env -i PATH=""` with 2-run SHA-256 parity:
- Internal selftest (`op=99`): `15/15 PASS`, `RUN_PARITY=true`, `res=[1, 0, 0, 15, 15, 0, 4, 0]`, output `sha256=6e4f3a1865ebf6cb...`
- External replay (`op=1..12`): `17/17 PASS`

Scenarios:
1. `HTTP/1.1 101` upgrade handshake with RFC 6455 `Sec-WebSocket-Accept` (`s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`).
2. TCP->WS exact 41-byte `SSH-2.0-OpenSSH_10.0p2 Debian-7+deb13u4\r\n` banner relay (`opcode=2`).
3. WS->TCP masked binary exact 41-byte `SSH-2.0` banner relay.
4. Multi-frame fragmentation & reassembly (3 frames -> 41-byte banner, buffer reset to `0`).
5. Keepalive ping/pong healthy cycle (ping received while `ping_pending`, intermediate tick before `pong_to`, pong restores `STREAM`).
6. TCP->WS `high_wm=262144` / `low_wm=65536` backpressure & `Send-Q` stall recovery (`resume_tcp=1024`).
7. WS->TCP `high_wm=262144` / `low_wm=65536` backpressure & drain recovery (`resume_ws=2048`).
8. Half-close TCP FIN -> close frame ACK (`1000`) -> `CLOSED`.
9. Ping/pong timeout (`20000 ms`) -> close code `1006` -> `close_ack` -> `CLOSED`.
10. Wrong upgrade path -> `HTTP 404`.
11. Malformed `Upgrade` header -> `HTTP 426`.
12. Unmasked client frame -> close code `1002`.
13. Text frame (`opcode=1`) -> close code `1003`.
14. Oversized frame (`1 MiB + 1 = 1048577`) -> close code `1009`; exact `1 MiB` (`1048576`) -> `PASS`.
15. Forbidden upstream IP (`10.0.0.1`) / port (`22`) and `EF_NET_TCP` capability gate (`req_caps=511` vs `510`).
16. External replay: orphan continuation frame (`opcode=0` without open fragment) -> close code `1002`.

## Cutover Checklist: `myvpn-revssh-ws-bridge.service` on `de2-netcup` (post-`EF_NET_TCP`)

Current live unit (read-only snapshot, untouched):
- Unit: `/etc/systemd/system/myvpn-revssh-ws-bridge.service`
- Current `ExecStart`: `/usr/local/sbin/python3 /usr/local/libexec/myvpn-revssh-ws-bridge.py`
- Hardening: `DynamicUser=yes`, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `PrivateDevices=true`, `ProtectKernelTunables=true`, `ProtectKernelModules=true`, `ProtectControlGroups=true`, `RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX`, `CapabilityBoundingSet=`, `AmbientCapabilities=`, `LockPersonality=true`, `MemoryMax=256M`, `LimitNOFILE=4096`.

Steps once native `EF_NET_TCP` socket syscalls + event loop land in pure-GS:
1. Verify `gs_driver_p3.elf` emits the native `EF_NET_TCP` binary with `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, and `req_caps` including `EF_NET_TCP` (`0x1FF`).
2. Back up `/etc/systemd/system/myvpn-revssh-ws-bridge.service` and `/usr/local/libexec/myvpn-revssh-ws-bridge.py` to `/var/backups/`.
3. Install the verified zero-libc ELF64 binary to `/usr/local/libexec/myvpn-revssh-ws-bridge.elf` (`0755`) and verify `sha256sum -c`.
4. Canary on a loopback staging port with a real `ssh` revssh client: confirm `HTTP/1.1 101`, 41-byte `SSH-2.0` banner relay, keepalive ping/pong across `>40s`, backpressure under bulk `scp`/port-forward, and clean `1000` close.
5. Verify fail-closed rejection on wrong path (`404`), bad `Upgrade` (`426`), unmasked frame (`1002`), text frame (`1003`), `>1 MiB` frame (`1009`), and non-`127.0.0.1:20023` targets.
6. Update `ExecStart` to `/usr/local/libexec/myvpn-revssh-ws-bridge.elf`, keeping all existing systemd hardening directives unchanged (optionally tightening `RestrictAddressFamilies=AF_INET AF_UNIX` if IPv6 is unused).
7. `systemctl daemon-reload && systemctl restart myvpn-revssh-ws-bridge.service`, verify `ActiveState=active`, `NRestarts=0`, live revssh tunnel reachability, and RSS well below `MemoryMax=256M`.
8. Keep the Python fallback backup for one full soak cycle before retiring `/usr/local/libexec/myvpn-revssh-ws-bridge.py`.
