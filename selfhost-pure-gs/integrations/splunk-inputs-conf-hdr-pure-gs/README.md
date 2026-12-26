# splunk-inputs-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `inputs.conf` INI stanza headers (pivoted from `logstash-conf-hdr-pure-gs`, since `logstash-conf-hdr-pure-gs`, `logstash-yaml-cfg-hdr-pure-gs`, and `syslog-ng-conf-hdr-pure-gs` already exist on `origin/main`).

## Scope

Validates `[stanza]` / `[stanza://...]` headers, `key = value` lines, and structural hygiene:
- Allowlisted stanza types: `default`, `monitor`, `batch`, `tcp`, `udp`, `script`, `http`, `splunktcp`, `WinEventLog`, `perfmon`, `fschange`, `fifo`
- `#` and `;` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate stanza type rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/splunk-inputs-conf-hdr-pure-gs/splunk_inputs_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-inputs-conf-hdr-pure-gs/splunk_inputs_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `splunk_inputs_conf_hdr_pure_gs_gate.elf` (`65,930` B)
- SHA-256: `94100bbdc11a7a96e973bdd60621992e8405d3e72c2194128d23c4d89ac74557`
- Source SHA-256 (`splunk_inputs_conf_hdr_pure_gs_gate.gs`): `38237220d20be65687eff73f1cbdac58c553a16fd2748f2da9544d9b625b5c7f`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1397771339]` (`MAGIC=0x53504C4B` / `"SPLK"`)
- Self-tests: `44/44 PASS` (`7.42 ms` / `23.34 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `ac57c194a1fd81fb01aec499bb5b18cc8aa5083f2397629a924c764d26f4a35c`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
