# splunk-authorize-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Splunk `authorize.conf` role and capability configuration headers (`nw=8192`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Allowlisted Keys (12)

| Bit | Key |
|-----|-----|
| 1 | `importRoles` |
| 2 | `srchIndexesAllowed` |
| 4 | `srchIndexesDefault` |
| 8 | `srchFilter` |
| 16 | `srchTimeWin` |
| 32 | `srchMaxTime` |
| 64 | `srchJobsQuota` |
| 128 | `rtSrchJobsQuota` |
| 256 | `srchDiskQuota` |
| 512 | `cumulativeSrchJobsQuota` |
| 1024 | `cumulativeRTSrchJobsQuota` |
| 2048 | `grantableRoles` |

## Validation Rules

- Stanza headers (`[...]`), `#` and `;` full-line/inline comments, `LF` and `CRLF` line endings.
- Duplicate key rejection via staged pending bit slot (`s[207]`) flushed into the seen bitmask (`s[203]`).
- Rejects tab (`0x09`, err `2`), control bytes (`<0x20` except `LF`/`CR` and `0x7F`, err `1`), invalid leading/key char (err `3`), missing `=` or unclosed `[` (err `4`), unknown/non-allowlisted key (err `5`), duplicate key (err `6`), lone/trailing `CR` (err `7`), and empty/no-key input (err `8`).
- Magic header word: `0x53504155` (`"SPAU"` = `1397768533`).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/splunk-authorize-conf-hdr-pure-gs/splunk_authorize_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/splunk-authorize-conf-hdr-pure-gs/splunk_authorize_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: 8-byte little-endian `nw=8192` followed by 32,768 zero bytes. Output: 32,768 bytes (`8192` signed `i32` LE words); header at words `0..7` is `[1, 44, 44, 999, 1, 1, 1, 1397768533]`.
