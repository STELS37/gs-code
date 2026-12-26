# stubby-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Stubby DNS-over-TLS stub resolver (`stubby.yml`) YAML configuration files.

## Rules Verified
- 12 allowlisted top-level keys (`resolution_type`, `dns_transport_list`, `tls_authentication`, `tls_query_padding_blocksize`, `edns_client_subnet_private`, `round_robin_upstreams`, `idle_timeout`, `tls_connection_retries`, `tls_backoff_time`, `timeout`, `listen_addresses`, `upstream_recursive_servers`)
- Duplicate top-level key rejection via bitmask tracking
- Unknown key, uppercase/hyphen key char, missing `:`, and empty key rejection
- `#` full-line and inline comments, blank lines, indented sequence/mapping child lines
- Orphan indented line rejection before first top-level key
- `LF` and `CRLF` line endings; bare `CR` rejection
- Tab (`0x09`), control byte (`< 0x20` except `LF`/`CR`), and `DEL` (`0x7f`) rejection
- Empty / whitespace-only / comment-only document rejection

## Build & Verify
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Output magic: `0x53544259` (`STBY`)
- Self-tests: `44/44 PASS` (22 positive, 22 negative) under `env -i PATH=""`
