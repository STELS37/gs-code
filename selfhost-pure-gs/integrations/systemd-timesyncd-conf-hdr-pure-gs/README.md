# systemd-timesyncd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `timesyncd.conf(5)` `[Time]` NTP daemon INI files.

## Rules Verified
- `[Time]` section (required, no duplicates).
- Allowlisted keys (no duplicates): `NTP`, `FallbackNTP` (non-empty printable ASCII), `RootDistanceMaxSec`, `PollIntervalMinSec`, `PollIntervalMaxSec`, `ConnectionRetrySec`, `SaveIntervalSec` (non-zero positive duration with optional `s|sec|m|min|h` suffix).
- Rejects duplicate sections/keys, unknown sections/keys, empty keys/values, missing `=`, control bytes (incl. NUL/DEL), bare CR, trailing junk after `]`, and invalid durations.
- Accepts `#` and `;` comments, `LF` and `CRLF` line endings, blank lines, and optional trailing newline.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-timesyncd-conf-hdr-pure-gs/systemd_timesyncd_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-timesyncd-conf-hdr-pure-gs/systemd_timesyncd_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `86010` bytes
- SHA-256: `6f12e6a04e2cbf295f86be950d87bc3712dd563967d67e432c464ba379c78178`
- Self-tests: `46/46 PASS` (22 valid, 24 invalid), `MAGIC=0x5453594E`
- Runtime 2-run parity under `env -i PATH=""`: `9df81ed960b504f06bf31120d5e8a65d90b64498b9f7df945cec5233fdbbb066`
