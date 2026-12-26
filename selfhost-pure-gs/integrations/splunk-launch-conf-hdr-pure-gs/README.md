# splunk-launch-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Splunk `splunk-launch.conf` runtime launch environment INI config headers.

## Allowlisted Keys (12)

`SPLUNK_HOME`, `SPLUNK_DB`, `SPLUNK_SERVER_NAME`, `SPLUNK_WEB_NAME`, `SPLUNK_OS_USER`, `SPLUNK_BINDIP`, `SPLUNK_FIPS`, `PYTHONUTF8`, `OPTIMISTIC_ABOUT_FILE_LOCKING`, `SPLUNK_IGNORE_SELINUX`, `SPLUNK_TOK_KEY`, `disabled`

## Validation Rules

- Supports `[stanza]` headers, `#` and `;` full-line/inline comments, `LF` and `CRLF` line endings, and ASCII key whitespace.
- Rejects control bytes / `NUL` / `DEL` (`err=1`), tab bytes (`err=2`), empty keys (`err=3`), missing `=` / unclosed `[` / space in key (`err=4`), unknown or wrong-case keys (`err=5`), duplicate keys via staged pending slot `s[207]` (`err=6`), bare `CR` (`err=7`), and comments-only / empty payloads (`err=8`).
- Strict linear `s:ints`, flat `iterate(...)`, pure `int` classifiers separated from `ints` mutation handlers, unconditional `wr()`.
- Magic header: `0x53504C4E` (`"SPLN"` = `1397771342`).

## Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/splunk-launch-conf-hdr-pure-gs/splunk_launch_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-launch-conf-hdr-pure-gs/splunk_launch_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0` (zero-libc static ELF64)
- `44/44 PASS` self-tests under `timeout 3s env -i PATH=""`
- `SHA256SUMS` covers `splunk_launch_conf_hdr_pure_gs_gate.gs`, `splunk_launch_conf_hdr_pure_gs_gate.elf`, and `README.md`
