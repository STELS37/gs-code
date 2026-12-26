# netgroup-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/netgroup` NIS/NSS netgroup tables.

## Scope

- Validates `<groupname> <member>...` entries with `#` comments (full-line and inline), blank lines, and `LF`/`CRLF` line endings.
- `<groupname>`: length `1..32`, `[A-Za-z0-9_.-]`, must not start with `-` or `.`.
- `<member>` (1..3 per line): either a triple `(host,user,domain)` with exactly 2 commas and field chars in `[A-Za-z0-9_.*-]`, or a nested netgroup name (`1..32`, `[A-Za-z0-9_.-]`, not starting with `-` or `.`).
- Rejects duplicate group names (up to 16 groups per document).
- Rejects empty/oversized input (`1..512` B), control bytes (`<32`, `DEL`, bare `CR`), missing members, malformed triples, and comment-only documents.

## Error Codes

- `0`: valid
- `1`: empty or oversized (`len == 0` or `len > 512`)
- `2`: control byte, `DEL`, or bare `CR`
- `3`: missing member (only groupname on line)
- `4`: invalid groupname
- `5`: invalid member (malformed triple, invalid ref name, or >3 members)
- `6`: duplicate groupname
- `7`: no valid entries

## Build & Verify

Compiled deterministically with `selfhost-pure-gs/bin/gs_driver_p3.elf`:

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/netgroup-etc-linux-hdr-pure-gs/netgroup_etc_linux_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/netgroup-etc-linux-hdr-pure-gs/netgroup_etc_linux_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- Binary size: `19754` bytes
- ELF SHA-256: `7ca52879729dd537d53d537f2ea85d99664e36bc93f38ddf40986301a7c3b51e`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (20 positive, 24 negative), magic `1314146130` (`"NTGR"`)
