# splunk-outputs-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `outputs.conf` forwarder configuration files.

## Scope

Validates `[tcpout]` / `[tcpout:<group>]` stanza headers, `key = value` directives, and structural hygiene:
- Allowlisted stanzas/keys: `tcpout`, `defaultGroup`, `server`, `compressed`, `sslCertPath`, `sslPassword`, `sslRootCAPath`, `sslVerifyServerCert`, `maxQueueSize`, `autoLB`, `autoLBFrequency`, `dropEventsOnQueueFull`
- `#` and `;` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate key/stanza rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/splunk-outputs-conf-hdr-pure-gs/splunk_outputs_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-outputs-conf-hdr-pure-gs/splunk_outputs_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `splunk_outputs_conf_hdr_pure_gs_gate.elf` (`125,930` B)
- SHA-256: `c55dfa025ea409ee31a7ae1184d790876e69bbedf6dcd21ad91f3513797e34d6`
- Source SHA-256 (`splunk_outputs_conf_hdr_pure_gs_gate.gs`): `ac3d531c3ffac9124df3a65f95633f742496abb41a92abfd3c8a7e5845906e26`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1397772117]` (`MAGIC=0x53504F55` / `"SPOU"`)
- Self-tests: `44/44 PASS` (`6.87 ms` / `6.34 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `ededa171ae0646509c38d2a17c66eee43bca1298acbf0804a5b949d2ae9dd5d4`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
