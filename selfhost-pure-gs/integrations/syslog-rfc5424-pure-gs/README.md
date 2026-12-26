# syslog-rfc5424-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 5424 Syslog parser/serializer with fail-closed secret redaction and log-injection sanitization (`GS-CODE-PURE-GS-SYSLOG-RFC5424-AND-REDACTION-CLOSURE`).

Built with strict single-use linear `s:ints` (no recursion, no multi-use `ints` bindings) and zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Artifacts

- `syslog_rfc5424_pure_gs_gate.gs` — Pure-GS source (36 checks: parser positive/negative, serializer/round-trip, secret redaction, log-injection sanitization, combined pipeline)
- `syslog_rfc5424_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`40,570 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for `README.md`, `syslog_rfc5424_pure_gs_gate.elf`, and `syslog_rfc5424_pure_gs_gate.gs`

## Build

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 755 selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.elf
```

## Verify

```sh
sha256sum -c selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/SHA256SUMS
readelf -l selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.elf | grep -c INTERP || true
readelf -d selfhost-pure-gs/integrations/syslog-rfc5424-pure-gs/syslog_rfc5424_pure_gs_gate.elf | grep -cE 'Dynamic section|\(NEEDED\)' || true
```

Run twice under `env -i PATH=""` with stdin `struct.pack("<Q", 8192) + bytes(32768)`:

- Expected exit code: `0`
- Expected stdout length: `32768` bytes (`8192` little-endian `i32` words)
- Expected summary `s[7936..7943]`: `(1, 36, 36, 0, 1, 1, 1, 1398362933)` (`magic = 0x53595335`, `"SYS5"`)
- Expected per-check flags `s[7944..7979]`: `36/36` equal to `1`
- Expected 2-run SHA-256 parity: `faa1f89b0b2b038936a9dbedb5eefa9cc16350b493d9f8a069682ae835535621`

## Region ABI (`8192` `i32` words)

- `s[0..1023]` — raw input message / fixture byte buffer
- `s[1024..2047]` — serialized / scrubbed output byte buffer
- `s[2048..3071]` — secondary expected / round-trip byte buffer
- `s[3080..3117]` — parser/serializer/scrubber state registers (`ok`, `err`, `pri`, `facility`, `severity`, `version`, header/SD/msg offsets & lengths, `sd_count`, `sd_param_count`, `has_bom`, `ser_len`, `scrub_len`, `redacted_count`, `sanitized_count`, `match_flag`, `ser_ok`)
- `s[7936..7943]` — summary `(overall_ok, passed, total, last_fail, parse_ok, ser_ok, scrub_ok, magic)`
- `s[7944..7979]` — per-check `PASS(1)/FAIL(0)` flags for checks `1..36`

## Coverage (36 Checks)

- **Checks 1–16 (RFC 5424 Parser):** strict `PRI` (`<0..191>`), `facility`/`severity` derivation, `VERSION==1`, `NILVALUE` (`-`), `SD-ID`/`SD-PARAM` escaping (`\"`, `\\`, `\]`), UTF-8 BOM/MSG; rejects malformed `PRI` (including leading zeros), bad version, unclosed SD, invalid SD escape, and invalid control characters.
- **Checks 17–22 (Serializer & Round-Trip):** canonical RFC 5424 serialization and parse-serialize-reparse round-trip verification; rejects invalid facility/severity bounds.
- **Checks 23–36 (Secret Redactor, Log-Injection Sanitizer & Combined Pipeline):** masks `Authorization: Bearer ...`, `api_key=...`, `password=...`, `token=...`, `X-API-Key: ...`, and private-key headers (`-----BEGIN PRIVATE KEY-----`); neutralizes `\r`, `\n`, `\x1b[` (ANSI escape), and raw control characters in `MSG`; validates end-to-end parse/scrub/serialize/re-parse pipeline.
