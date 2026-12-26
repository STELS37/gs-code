# splunk-workload-pools-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Splunk `workload_pools.conf` workload management pool INI config headers.

## Allowlisted Keys (12)

`cpu_weight`, `mem_weight`, `category`, `enabled`, `default_category_pool`, `description`, `disabled`, `owner`, `app`, `sharing`, `priority`, `version`

## Validation Rules

- Supports `[stanza]` headers, `#` and `;` full-line/inline comments, `LF` and `CRLF` line endings, and ASCII key whitespace.
- Rejects control bytes / `NUL` / `DEL` (`err=1`), tab bytes (`err=2`), empty keys (`err=3`), missing `=` / unclosed `[` / space in key (`err=4`), unknown or wrong-case keys (`err=5`), duplicate keys via staged pending slot `s[207]` (`err=6`), bare `CR` (`err=7`), and comments-only / empty payloads (`err=8`).
- Strict linear `s:ints`, flat `iterate(...)`, pure `int` classifiers separated from `ints` mutation handlers, unconditional `wr()`.
- Magic header: `0x53505750` (`"SPWP"` = `1397774160`).

## Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/splunk-workload-pools-conf-hdr-pure-gs/splunk_workload_pools_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-workload-pools-conf-hdr-pure-gs/splunk_workload_pools_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0` (zero-libc static ELF64)
- `44/44 PASS` self-tests under `timeout 3s env -i PATH=""`
- `SHA256SUMS` covers `splunk_workload_pools_conf_hdr_pure_gs_gate.gs`, `splunk_workload_pools_conf_hdr_pure_gs_gate.elf`, and `README.md`
