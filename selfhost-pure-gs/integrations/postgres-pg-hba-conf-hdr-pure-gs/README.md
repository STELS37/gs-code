# postgres-pg-hba-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 PostgreSQL `pg_hba.conf` client authentication rules table validator (`MAGIC=0x50474842` `"PGHB"`).

## Scope

Validates ASCII `pg_hba.conf` authentication rule tables (`LF`/`CRLF`, blank lines, `#` comments, single/double-quoted tokens):

- **Rule types** (case-insensitive, `>=1` valid rule required):
  - `local <database> <user> <auth-method>` (`4` fields)
  - `host <database> <user> <ipv4-cidr> <auth-method>` (`5` fields)
  - `hostssl <database> <user> <ipv4-cidr> <auth-method>` (`5` fields)
  - `hostnossl <database> <user> <ipv4-cidr> <auth-method>` (`5` fields)
- **IPv4 CIDR bounds**: `a.b.c.d/p` with octets `0..255` and prefix `0..32` (exact 3 dots, 1 slash, 1–3 digits per octet, 1–2 digits for prefix).
- **Allowlisted auth methods**: `peer`, `scram-sha-256`, `md5`, `reject`, `cert`, `trust`, `ident`.
- **Rejections (fail-closed)**:
  - `err=1`: empty file (no active rule lines)
  - `err=2`: control byte outside printable ASCII / HT / LF / CR
  - `err=3`: unterminated quote (`"` or `'`)
  - `err=4`: unknown connection type
  - `err=5`: wrong field count
  - `err=6`: invalid IPv4 CIDR (bad octet, prefix `>32`, missing `/p`, non-digit)
  - `err=7`: unknown auth method
  - `err=8`: token limit exceeded (`>8` tokens on a line)

## Build & Verify

Compiled deterministically with `gs_driver_p3.elf --det-compile`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/postgres-pg-hba-conf-hdr-pure-gs/postgres_pg_hba_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/postgres-pg-hba-conf-hdr-pure-gs/postgres_pg_hba_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs `8192 x int32 LE` (`32768` B) on stdout under `env -i PATH=""`:
- Slot `0`: `0x50474842` (`"PGHB"`)
- Slot `1`: `PASS` count
- Slot `2`: `FAIL` count
- Slot `3`: `TOTAL` count (`44`)
- Slot `4`: `ALL_OK` (`1` iff `FAIL==0 && PASS==TOTAL && TOTAL>=42`)
- Slots `300..343`: per-vector pass flag (`1=PASS, 0=FAIL`)
- Slots `400..443`: per-vector actual error code
