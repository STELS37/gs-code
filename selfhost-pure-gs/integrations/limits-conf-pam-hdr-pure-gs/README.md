# limits-conf-pam-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Linux PAM `/etc/security/limits.conf` resource limits tables.

## Rules Validated
- ASCII-only input (`LF`/`CRLF`; rejects bare `CR`, control bytes `< 0x20` except `HT`/`LF`/`CR`, `0x7F`, and non-ASCII `>= 0x80`).
- Blank lines and `#` comments skipped; requires at least 1 valid entry.
- Exactly 4 whitespace-separated fields: `<domain> <type> <item> <value>`.
- `<domain>`: `*`, `@group`, or `[a-z_][a-z0-9_-]*` (including `root`).
- `<type>`: `soft`, `hard`, or `-`.
- `<item>`: 18 standard PAM items (`core`, `data`, `fsize`, `memlock`, `nofile`, `rss`, `stack`, `cpu`, `nproc`, `as`, `maxlogins`, `maxsyslogins`, `priority`, `locks`, `sigpending`, `msgqueue`, `nice`, `rtprio`).
- `<value>`: `unlimited`, bit-31-safe non-negative integer (`0..2147483647`), or signed `-20..19` for `nice`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/limits-conf-pam-hdr-pure-gs/limits_conf_pam_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/limits-conf-pam-hdr-pure-gs/limits_conf_pam_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x4C494D43` (`"LIMC"`)
- Output: `32768` bytes (`8192` `i32` words): `[MAGIC, PASS, FAIL, TOTAL, ALL_OK, v0..v45]`
- Self-test: `46/46 PASS` (`v0..v45`)
