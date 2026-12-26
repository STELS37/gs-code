# tidb-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for TiDB `[tool.tidb]` TOML configuration.

- Allowlisted keys (12): `tls`, `strict`, `host`, `port`, `database`, `username`, `password`, `charset`, `collation`, `pool_size`, `timeout`, `app_name`
- Validates `#` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending slot, control-byte/bare-CR rejection, and boolean values (`tls`, `strict`).
- Magic: `0x54494442` (`1414087746`, `TIDB`)
- Deterministic self-tests: 48/48 PASS under `env -i PATH=""` (`nw=8192`, `--region-result`).
