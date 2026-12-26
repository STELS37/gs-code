# `tsconfig-json-ts-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for TypeScript `tsconfig.json` files.

## Scope

- Parses strict JSON objects with balanced `{}`/`[]` nesting (depth `<= 16`), quoted strings with backslash escapes, and rejects unescaped control bytes (`< 32`), trailing commas, and trailing data.
- Allows top-level keys `compilerOptions`, `include`, `exclude`, `files`, and `extends`; rejects unknown or duplicate top-level keys and requires at least `compilerOptions` (object) or `extends` (string).
- Inside `compilerOptions`, validates `target` in `{ES2020, ES2021, ES2022, ESNext}`, `module` in `{CommonJS, ESNext, NodeNext}`, `moduleResolution` in `{node, bundler, nodenext}`, boolean flags (`strict`, `noEmit`, `skipLibCheck`, `esModuleInterop`, `declaration`), and string options (`outDir`, `rootDir`).
- Validates `include`, `exclude`, and `files` as flat arrays of strings.

## Self-Test & Build

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Geometry: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: stdin `uint64(8192)` + `8192 * 4` zero bytes; stdout `8192` little-endian `i32` slots (`[0..43]` per-test flags, `[60]=passed`, `[61]=total=44`).
- Verification: `44/44 PASS` under `env -i PATH=""`, 2x deterministic build (`DET=1`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
