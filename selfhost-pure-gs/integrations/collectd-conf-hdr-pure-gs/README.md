# collectd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `collectd` (`/etc/collectd/collectd.conf`) directive configuration files. (Pivoted from existing `auditd-rules-hdr-pure-gs` and `monit-rc-cfg-hdr-pure-gs`.)

## Rules Verified
- Global directives (unique, no duplicates): `Hostname`, `FQDNLookup` (`true|false`), `BaseDir`, `PIDFile`, `PluginDir`, `TypesDB`, `Interval`, `Timeout`, `ReadThreads`, `WriteThreads`, `WriteQueueLimitHigh`, `WriteQueueLimitLow` (31-bit safe unsigned integers), `CollectInternalStats` (`true|false`), `AutoLoadPlugin` (`true|false`).
- Repeatable directive: `LoadPlugin` (`[A-Za-z0-9_.-]+`).
- Supports `#` comments, `LF`/`CRLF` line endings, blank lines, and optional trailing newline.
- Rejects empty configs, unknown directives, duplicate global keys, missing values, invalid booleans/integers (incl. overflow), invalid plugin names, control bytes (incl. DEL), and bare CR.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/collectd-conf-hdr-pure-gs/collectd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/collectd-conf-hdr-pure-gs/collectd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `76682` bytes
- SHA-256: `1f19813cd9b817324131b4b7311db3da0b55c6ce724cc68f8d2af217e8f9cddb`
- Self-tests: `46/46 PASS` (22 valid, 24 invalid), `MAGIC=0x434F4C44`
- Runtime 2-run parity under `env -i PATH=""`: `9c854934c55744dea6584b9752f98b473c3dfa54cf7658e0b94f203da8ba6e83`
