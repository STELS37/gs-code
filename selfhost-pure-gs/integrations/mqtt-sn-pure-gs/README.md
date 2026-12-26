# mqtt-sn-pure-gs

Autonomous deterministic Pure-GS zero-libc MQTT-SN v1.2 packet framing parser and security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings; zero modifications to `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, or `mqtt5-pure-gs/`.
- **MQTT-SN v1.2 Variable Length Header**:
  - 1-byte length (`2..255`), reject `0` and truncated buffers (`< 2` B).
  - 3-byte extended length (`0x01 + u16_be >= 256`), reject non-canonical (`< 256`), truncated (`< 4` B), and amplification frames (`> 1024` B).
  - Exact packet length match (reject truncated body and trailing bytes).
- **MsgType Allowlist (`0x00..0x1D`)**:
  - Reject reserved `0x03`, `0x19`, and unknown `>= 0x1E`.
  - Framing checks for `ADVERTISE`, `SEARCHGW`, `GWINFO`, `CONNECT`, `CONNACK`, `REGISTER`, `REGACK`, `PUBLISH`, `PUBACK`, `PUBREC`/`PUBREL`/`PUBCOMP`/`UNSUBACK`, `SUBSCRIBE`, `SUBACK`, `PINGREQ`, `PINGRESP`, `DISCONNECT`.
- **Security & Protocol Guards**:
  - `CONNECT` `ProtocolId == 0x01`, reserved flag bit check, `Duration` bounds (`1..36000`), `ClientId` printable ASCII (`1..23` B).
  - `TopicIdType` (`0=normal`, `1=predefined`, `2=short`, reject reserved `3`).
  - `QoS -1` (`3`) allowed only for `TopicIdType` `1|2` and `MsgId == 0`; rejected in `SUBSCRIBE`.
  - `QoS 1|2` and `*ACK`/`PUB*`/`REG*` require `MsgId != 0`; `DUP=1` rejected for `QoS 0` and `QoS -1`.
  - Return code allowlist `0x00..0x03`; printable ASCII checks for `TopicName` (`1..64` B) and short topic names.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  mqtt_sn_pure_gs_gate.gs \
  mqtt_sn_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, hdr_ok, proto_ok, guard_ok, magic=1297175635)` (`0x4D515453`, `"MQTS"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `mqtt_sn_pure_gs_gate.elf` (`16538` bytes, SHA-256 `4e1f3d2e97a0be1d5d4bcc3a2e3afed647607afa46c465b067d1d6c477c4665c`)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, `SUMMARY=(1, 44, 44, 0, 1, 1, 1, 1297175635)`, `0.9 ms`
- 2-run stdout SHA-256 parity: `b13a19660fa93c9003b0c30a3b738773677268c1ac76b0c5ddadb21a9ecdd836`
