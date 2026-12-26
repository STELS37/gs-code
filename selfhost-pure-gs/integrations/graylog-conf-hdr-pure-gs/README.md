# graylog-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Graylog `server.conf` configuration files (pivoted from `fluent-bit-conf-hdr-pure-gs`, since `fluentbit-ini-cfg-hdr-pure-gs` and `fluentd-conf-hdr-pure-gs` already exist on `origin/main`).

## Scope

Validates `key = value` configuration keys and structural hygiene:
- Allowlisted keys: `is_leader`, `node_id_file`, `password_secret`, `root_password_sha2`, `http_bind_address`, `http_external_uri`, `mongodb_uri`, `elasticsearch_hosts`, `allow_leading_wildcard_searches`, `allow_highlighting`, `message_journal_enabled`, `message_journal_dir`
- `#` comments and blank lines
- `LF` and `CRLF` line endings
- Duplicate key rejection (pending bit staged in `s[207]` before flushing to seen bitmask `s[203]`)
- Tab and control-byte rejection

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/graylog-conf-hdr-pure-gs/graylog_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/graylog-conf-hdr-pure-gs/graylog_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- Binary: `graylog_conf_hdr_pure_gs_gate.elf` (`97,242` B)
- SHA-256: `7e81ec27f1d33fc0dcfce6115f24b82eb45d75d2639d3991d5eff0dfc1ef9315`
- Source SHA-256 (`graylog_conf_hdr_pure_gs_gate.gs`): `a83d976909df99bd219aa83a094a5d2ae9fdc496d5972f41f97e46fc224a4fa3`
- Determinism: `DET=true` (2× `--det-compile` under `env -i PATH=""`)
- Zero-libc: `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Header: `[1, 44, 44, 999, 1, 1, 1, 1196579148]` (`MAGIC=0x4752594C` / `"GRYL"`)
- Self-tests: `44/44 PASS` (`6.37 ms` / `6.55 ms` at `nw=8192`, `timeout=3s`)
- 2-run stdout parity (`env -i PATH=""`): `1b07809a0db1038aafd711ce276236b583029bfe79bfe84770c8e58f4f2b9ff9`
- Helper scripts added (`.sh`/`.py`/`.mjs`/`.c`): `0`
