# splunk-telemetry-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `telemetry.conf` instrumentation and license/usage telemetry configuration headers.

## Contract
- **Format:** INI-style `[stanza]` headers, `key = value` pairs, `#` and `;` comments, `LF` and `CRLF` line endings.
- **Allowlisted keys (12):** `sendAnonymizedUsage`, `sendSupportUsage`, `sendLicenseUsage`, `optInVersion`, `optInRequiredVersion`, `showOptInModal`, `prePopulated`, `on_demand_opt_in`, `deployment_id`, `telemetry_endpoint`, `batch_interval`, `max_retries`.
- **Rejections:** unknown keys (`err=5`), duplicate keys via staged pending slot (`err=6`), tabs (`err=2`), control bytes including `0x7F` (`err=1`), bare `CR` without `LF` (`err=7`), empty or comment/stanza-only input (`err=8`), unclosed stanza / incomplete line (`err=4`), invalid syntax (`err=3`).
- **Magic header:** `0x5350544C` (`"SPTL"` = `1397773388`).

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  splunk_telemetry_conf_hdr_pure_gs_gate.gs \
  splunk_telemetry_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification
- Static zero-libc ELF64: `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- Self-tests: `44/44 PASS` under `timeout 3s env -i PATH=""`.
- Zero `.sh`, `.py`, `.mjs`, or `.c` scripts added.
