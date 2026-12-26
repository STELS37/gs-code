# Pure-GS Zero-Libc OpenVPN Control & Data Framing Guard

Autonomous deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/openvpn-ctrl-pure-gs/` (no edits to `std/`, no duplication of `wg-handshake-pure-gs/`).

## Components
- **OpenVPN Framing Guard**: Top-5-bit opcode allowlist (`1..10`), 3-bit `key_id` bounds, `P_DATA_V2` 3-byte `peer-id` validation (non-zero in strict mode), TCP 2-byte big-endian length prefix exact match (`<=1500` MTU cap), UDP MTU cap, strict `tls-crypt` rejection of legacy `P_DATA_V1`, `V1` hard resets, and unwrapped control packets.
- **Session & Anti-Replay Guard**: Non-zero 8-byte `session_id`, `msg_packet_id_array_len <= 8` bounds, ACK array & `remote_session_id` truncation checks, non-empty `P_CONTROL_V1` payload, O(1) 64-entry ring buffer sliding window on `packet_id` (zero bit-31 signed i32 shifts), and strict timestamp regression rejection.

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openvpn-ctrl-pure-gs/openvpn_ctrl_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openvpn-ctrl-pure-gs/openvpn_ctrl_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Gate suite: **44/44 PASS**, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity under `env -i PATH=""`.
