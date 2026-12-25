# mqtt5-pure-gs

Deterministic Pure-GS zero-libc MQTT v5.0 wire codec, wildcard topic matcher, client state machine, and `seccomp-BPF` contract gate (`mqtt5_pure_gs_gate.{gs,elf}`).

## Guarantees

- **Zero libc / pure static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`51,626` bytes, SHA-256 `cb48cb90dbc7b988c7fd0d22ce187433074f7922c1fc35f304ab9946f638248c`).
- **Pure-GS / zero `.sh`**: only `.gs`, `.elf`, `SHA256SUMS`, and `README.md`.
- **Linear `s:ints` & `iterate`**: strictly single-use `ints` bindings (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`) and iterative matching/VBI loops with zero recursion.
- **Seccomp-BPF contract**: aligned with `effect_seccomp_plan.gs` (`7ec15ad` / unified `4f712df7` lattice, read-only) for `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`, `77` BPF instructions).

## Protocol Coverage

- **Fixed Header & VBI**: 1..4 byte Variable Byte Integer encode/decode (`0`, `127`, `128`, `16384`, `268435455`), fail-closed rejection of 4-byte continuation overflow, overlong non-canonical encodings, and truncated VBI; packet type `1..14` and reserved flag bits (`PUBREL`/`SUBSCRIBE`/`UNSUBSCRIBE` `flags=2`, `PUBLISH` QoS `0..2` and `DUP=0` for QoS `0`).
- **Packets**: `CONNECT`, `CONNACK`, `PUBLISH` (QoS 0/1/2), `PUBACK`, `PUBREC`, `PUBREL`, `PUBCOMP`, `SUBSCRIBE`, `SUBACK`, `UNSUBSCRIBE`, `UNSUBACK`, `PINGREQ`, `PINGRESP`, `DISCONNECT`.
- **Topic Filter & Wildcard Matcher**: exact, `+` single-level, `#` multi-level (including trailing `/#` matching zero sub-levels), MQTT v5.0 §4.7.2 `$SYS` leading-wildcard block, and fail-closed rejection of empty, NUL, misplaced `#`/`+` filters, and wildcards in publish topics.
- **Client State Machine**: full `DISCONNECTED -> CONNECTING -> CONNECTED -> SUBSCRIBED -> QOS1/QOS2 -> PING -> DISCONNECTED` lifecycle plus fail-closed invalid transition (`-20`).

## Verification

Compiled with `gs_driver_p3.elf --det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result`:

- **Gate summary (`s[7936..7947]`)**: `ok=1`, `36/36` PASS, `first_fail=0`, `sec_mask=72`, `sec_insns=77`, `proto_v5=5`.
- **2-run output parity under `env -i PATH=""`** (stdin: `<Q(8192)` + 32,768 zero bytes, stdout: 32,768 bytes): SHA-256 `e8cdb621f925be5ce3053b94fbccd20b6b700e8dee045666d1a2f41c56b74028` (identical across both runs).
