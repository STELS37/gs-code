# grafana-ini-cfg-hdr-pure-gs

Standalone pure-GS static zero-libc ELF64 validator for Grafana `/etc/grafana/grafana.ini` configuration files.

## Checks

- Allowlisted sections: `[server]`, `[database]`, `[security]`, `[log]`, `[auth.anonymous]`, `[metrics]`, `[paths]`, `[analytics]`, `[smtp]`, `[users]`
- Duplicate section and duplicate key rejection
- Allowlisted keys per section with value validation:
  - `protocol`: `http`, `https`, `h2`, `socket`
  - `http_port` / `interval_seconds`: integer `1..65535`
  - `domain`: non-empty domain string
  - `root_url`: `http://`, `https://`, or `%` prefix
  - `type`: `sqlite3`, `mysql`, `postgres`
  - `mode`: `console`, `file`, `syslog`
  - `level`: `debug`, `info`, `warn`, `error`, `critical`
  - Boolean keys (`cookie_secure`, `enabled`, `reporting_enabled`, `allow_sign_up`): `true`, `false`
- `#` and `;` full-line comments, blank lines, `LF` and `CRLF` line endings, whitespace trimming
- Rejects empty/oversized inputs, control bytes, unclosed/unknown/duplicate sections, keys outside sections, missing `=`, unknown/duplicate keys, invalid enums/booleans/ports

## Artifacts

- `grafana_ini_cfg_hdr_pure_gs_gate.gs` — pure-GS source (44 deterministic self-tests)
- `grafana_ini_cfg_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`40,986` B, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `MAGIC=0x47524146`)
- `SHA256SUMS` — SHA-256 verification manifest (`3/3 OK`)

## Verification

- `44/44 PASS` (`HDR=(1, 44, 44, 999, 1, 1, 1, 1196572998)`)
- Reproducible 2× build parity (`DET=true`): `89f318ba8b9c351b0c4147af956a7002adef06bf274775f07f66557f929c927a`
- 2-run stdout parity under `env -i PATH=""`: `03680158d9240900564e09fc3bbcb4f19c9d0609f19dc11e85dab42aa484498f`
