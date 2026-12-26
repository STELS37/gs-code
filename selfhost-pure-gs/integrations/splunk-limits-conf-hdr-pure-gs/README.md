# splunk-limits-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `limits.conf` search and indexing resource limit headers (`nw=8192`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Allowlisted Keys (12)

| Bit | Key |
|-----|-----|
| 1 | `max_searches_per_cpu` |
| 2 | `base_max_searches` |
| 4 | `max_rt_search_multiplier` |
| 8 | `max_macro_depth` |
| 16 | `max_subsearch_results` |
| 32 | `max_result_rows` |
| 64 | `max_mem_usage_mb` |
| 128 | `ttl` |
| 256 | `search_process_mode` |
| 512 | `enable_lookups` |
| 1024 | `max_rawsize_perchunk` |
| 2048 | `allow_batch_mode` |

## Validation Rules

- Stanza headers (`[...]`), `#` and `;` full-line/inline comments, `LF` and `CRLF` line endings.
- Duplicate key rejection via staged pending bit slot (`s[207]`) flushed into the seen bitmask (`s[203]`).
- Rejects tab (`0x09`, err `2`), control bytes (`<0x20` except `LF`/`CR` and `0x7F`, err `1`), invalid leading/key char (err `3`), missing `=` or unclosed `[` (err `4`), unknown/non-allowlisted key (err `5`), duplicate key (err `6`), lone/trailing `CR` (err `7`), and empty/no-key input (err `8`).
- Magic header word: `0x53504C4D` (`"SPLM"` = `1397771341`).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-limits-conf-hdr-pure-gs/splunk_limits_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-limits-conf-hdr-pure-gs/splunk_limits_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: 8-byte little-endian `nw=8192` followed by 32,768 zero bytes. Output: 32,768 bytes (`8192` signed `i32` LE words); header at words `0..7` is `[1, 44, 44, 999, 1, 1, 1, 1397771341]`.
