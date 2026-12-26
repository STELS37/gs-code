# fast-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Fastify/Node JSON Server JSON configuration.

## Properties
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result`
- Binary: static zero-libc ELF64 (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- Grammar: strict RFC 8259 JSON root object (`>= 1` key), balanced `{}`/`[]` (depth `<= 16`), trailing-comma & control-byte (`< 0x20`, `>= 127`) rejection, strict string escapes & numbers
- Duplicate top-level key rejection via staged pending slot and 12-bit mask
- Allowlisted top-level keys: `host, port, logger, bodyLimit, keepAliveTimeout, connectionTimeout, requestTimeout, trustProxy, ignoreTrailingSlash, caseSensitive, https, http2`
- Self-test suite: 48 embedded vectors (20 valid, 28 invalid)
