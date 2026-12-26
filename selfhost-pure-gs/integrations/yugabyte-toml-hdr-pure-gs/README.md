# yugabyte-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for YugabyteDB `[tool.yugabyte]` TOML configuration.

- Allowlisted keys (12): `ssl`, `strict`, `host`, `port`, `database`, `username`, `password`, `topology_keys`, `load_balance`, `pool_size`, `timeout`, `app_name`
- Validates `#` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending slot, control-byte/bare-CR rejection, and boolean values (`ssl`, `strict`).
- Magic: `0x59554742` (`1498761026`, `YUGB`)
- Deterministic self-tests: 48/48 PASS under `env -i PATH=""` (`nw=8192`, `--region-result`).
