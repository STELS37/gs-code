# mosquitto-conf-mqtt-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Eclipse Mosquitto `mosquitto.conf` broker configuration validator (`MAGIC=0x4d515443` `"MQTC"`).

## Scope

Validates ASCII `mosquitto.conf` configuration snippets (`LF`/`CRLF`, blank lines, `#` comments, single/double-quoted tokens):

- **Allowlisted directives** (case-insensitive, `>=1` required):
  - `listener <1..65535> [bind_addr]`
  - `protocol <mqtt|websockets>`
  - `allow_anonymous <true|false>`
  - `persistence <true|false>`
  - `log_dest <stdout|stderr|syslog|none>`
  - `log_type <error|warning|notice|information|all>`
  - `max_connections <-1|1..65535>`
  - `max_queued_messages <0..65535>`
  - `persistence_location <absolute_path_starting_with_/_without_..>`
- **Rejections (fail-closed)**:
  - `err=1`: empty config (no active directives)
  - `err=2`: control byte outside printable ASCII / HT / LF / CR
  - `err=3`: unterminated quote (`"` or `'`)
  - `err=4`: unknown directive
  - `err=5`: missing argument or wrong arity
  - `err=6`: invalid numeric syntax or out-of-range value
  - `err=7`: invalid boolean or enum value
  - `err=8`: invalid path (empty, relative, or contains `..`) or token limit exceeded

## Build & Verify

Compiled deterministically with `gs_driver_p3.elf --det-compile`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mosquitto-conf-mqtt-hdr-pure-gs/mosquitto_conf_mqtt_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mosquitto-conf-mqtt-hdr-pure-gs/mosquitto_conf_mqtt_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `8192 x int32 LE` (`32768` B) on stdout under `env -i PATH=""`:
- Slot `0`: `0x4d515443` (`"MQTC"`)
- Slot `1`: `PASS` count
- Slot `2`: `FAIL` count
- Slot `3`: `TOTAL` count (`44`)
- Slot `4`: `ALL_OK` (`1` iff `FAIL==0 && PASS==TOTAL && TOTAL>=42`)
- Slots `300..343`: per-vector pass flag (`1=PASS, 0=FAIL`)
- Slots `400..443`: per-vector actual error code
