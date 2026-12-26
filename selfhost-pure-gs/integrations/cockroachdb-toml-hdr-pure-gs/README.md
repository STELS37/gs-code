# cockroachdb-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for CockroachDB `[tool.cockroachdb]` TOML configuration.

- Allowlisted keys (12): `insecure`, `strict`, `certs_dir`, `store`, `listen_addr`, `advertise_addr`, `http_addr`, `join`, `locality`, `cache`, `max_sql_memory`, `log_dir`
- Validates `#` comments, `LF`/`CRLF` line endings, duplicate section/key rejection via staged pending slot, control-byte/bare-CR rejection, and boolean values (`insecure`, `strict`).
- Magic: `0x43524442` (`1129464898`, `CRDB`)
- Deterministic self-tests: 48/48 PASS under `env -i PATH=""` (`nw=8192`, `--region-result`).
