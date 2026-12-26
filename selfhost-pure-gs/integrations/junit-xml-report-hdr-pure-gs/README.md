# junit-xml-report-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for JUnit XML test reports (`<testsuites>`, `<testsuite>`, `<testcase>`, `<failure>`, `<error>`, `<skipped>`).

## Scope

- Optional `<?xml ...?>` declaration and XML comments `<!-- ... -->`
- Root `<testsuite ...>` or `<testsuites ...>` with balanced tag nesting (depth `<= 16`)
- Control-byte rejection outside `\t`, `\n`, `\r`
- XXE / DTD rejection (`<!ENTITY`, `<!DOCTYPE`, case-insensitive)
- Non-negative integer attribute parsing (`tests`, `failures`, `errors`, `skipped`, capped at `1000000`)
- Count consistency (`failures + errors + skipped <= tests`, and declared `tests` matching counted `<testcase>` children inside `<testsuite>`)
- Required non-empty `name` attribute on `<testcase>`

## Error Codes

- `0`: OK
- `1`: Malformed XML (empty, unbalanced/mismatched tags, unclosed quote/PI/comment, bad root, trailing data, control byte)
- `2`: Forbidden XXE / DTD (`<!ENTITY`, `<!DOCTYPE`)
- `3`: Invalid count attribute (negative, non-digit, empty, or overflow > `1000000`)
- `4`: Count inconsistency (`failures + errors + skipped > tests`, or `tests !=` counted `<testcase>` elements)
- `5`: Missing or empty required `name` attribute on `<testcase>`

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  junit_xml_report_hdr_pure_gs_gate.gs \
  junit_xml_report_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Result header at words `7936..7943`: `(1, 44, 44, 0, 1, 1, 1, 0x4A554E31)`.
