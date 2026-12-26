# hemera-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Node Hemera YAML Microservices YAML configuration (pivoted from existing `hemera-json-cfg-hdr-pure-gs/`, `sails-json-cfg-hdr-pure-gs/`, `koa-json-cfg-hdr-pure-gs/`).

## Properties
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result`
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Grammar: top-level YAML allowlist, `#` comments, `LF`/`CRLF` (bare `CR` rejected), tab & control-byte rejection
- Duplicate top-level key rejection via staged pending slot (`572 -> 560`) and 12-bit mask
- Allowlisted top-level keys: `name, logLevel, timeout, maxRecursion, childLogger, tag, prettyLog, crashOnFatal, load, circuitBreaker, bloomrun, errors`
- Self-test suite: 48 embedded vectors (20 valid, 28 invalid)
