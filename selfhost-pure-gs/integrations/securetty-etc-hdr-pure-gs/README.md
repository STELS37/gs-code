# securetty-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Linux `/etc/securetty` allowed root login TTY tables.

## Rules
- One TTY device name per line (`[A-Za-z0-9/._-]+`, length `1..32`).
- No leading or trailing `/`, no `//`, max depth 2 (at most 1 `/`).
- Optional leading/trailing horizontal whitespace (` ` / `\t`), full-line and inline `#` comments, blank lines allowed.
- Line endings: `LF`, `CRLF`, or EOF without trailing newline.
- Rejects bad control bytes (`0..8`, `11`, `12`, `14..31`, `127`), bare `CR`, and non-ASCII (`>127`).
- Rejects extra tokens on a line and duplicate TTY entries (case-sensitive, up to 16 entries/doc, O(1) gen-stamped).
- Document length bounds: `1..512` bytes.

## Error Codes
`0=OK`, `1=DOC_LEN`, `2=CTRL_BAD`, `3=BAD_TTY`, `4=EXTRA_TOK`, `5=DUP_ENTRY`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/securetty-etc-hdr-pure-gs/securetty_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/securetty-etc-hdr-pure-gs/securetty_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```
44 deterministic self-tests (`20` positive + `24` negative), magic `1398035545` (`"STTY"`).
