# `src-adapters-stdlib-zero-libc/phase3`

Phase 3 deterministic standalone zero-libc ELF64 pure-logic replacements for `src/adapters/`:

- `ts_type_scanner_gate.elf` — zero-dependency TypeScript type-expression scanner from `src/adapters/typescript-types.mjs` (comments, quoted/template strings with `${...}`, balanced `()`, `[]`, `{}`, `<>`, `=>` arrow handling, `extends`/`in` keyword boundary checks, top-level union counting).
- `cache_residency_utf16_gate.elf` — cache residency estimator from `src/adapters/typescript-cache.mjs` (`sourceUtf16Bytes + syntaxNodes*192 + lexicalDeclarations*256 + compilerInputs*4096 + dependencyBytes`) and strict UTF-8 to UTF-16 code unit length calculator matching `src/adapters/python_ast.py` (`len(text.encode("utf-16-le")) // 2`).

## Build & Verify
```sh
./build.sh
./verify_gate.sh
```
