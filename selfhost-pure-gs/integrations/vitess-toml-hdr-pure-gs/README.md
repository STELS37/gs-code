# vitess-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Vitess `[tool.vitess]` TOML configuration.

- Allowlisted keys (12): `tls`, `strict`, `vtgate_addr`, `port`, `keyspace`, `tablet_type`, `cell`, `username`, `password`, `pool_size`, `timeout`, `app_name`
- Validates `#` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending slot, control-byte/bare-CR rejection, and boolean values (`tls`, `strict`).
- Magic: `0x56545353` (`1448366931`, `VTSS`)
- Deterministic self-tests: 48/48 PASS under `env -i PATH=""` (`nw=8192`, `--region-result`).
