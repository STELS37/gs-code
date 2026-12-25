# `native_compiler_net_p4_gate` (Cluster P4 — 52 retired `test/*.mjs`)

Replaces **52** unreferenced `native-*.test.mjs` files (`package.json`/`.github`/`src`/`scripts` refs `0`, cumulative P1–P4: **-155 files**, `test/*.mjs: 264 -> 109`):

- **Compiler, Opt & Algebra**: `arithmetic-feedback`, `arithmetic-opt`, `bootstrap`, `choice`, `commutative-congruence`, `condition-opt`, `emitter`, `interprocedural-opt`, `lexer`, `link`, `parser`, `polynomial`, `quadratic`, `recurrence-cycle`, `recurrence`
- **Collections, Records, Memory & Indexing**: `collection-observation`, `collection-opt`, `collections`, `graph-builder`, `index-search`, `memory-expressions`, `memory-fragments`, `ordered-page`, `record-constants`, `record-continuations`, `records`
- **Ownership, State & Publication**: `context-membership-machine`, `context-source-retry`, `joint-repair`, `knowledge`, `layer-pipeline`, `merge`, `model-source`, `object-ownership`, `owned-state-cut`, `ownership-publication`, `primary-directory`, `publication`
- **Host, Net, I/O & Crypto**: `active-goals`, `behavior-impact`, `collaboration`, `contract-compat`, `desktop`, `device-placement`, `dns-stream`, `http-codec`, `http-machine`, `linux-mapped-file`, `linux-stream`, `net-address`, `pbkdf2`, `presentation`

Preserved: `native-zero-dependency-audit.test.mjs`, `native-relations*.test.mjs`, `native-event-cases.mjs`, `native-raster-geometry.test.mjs`, `native-png*.test.mjs`, and all referenced tests.

ABI: `--regions 0 --scalars 8 --scalar-result` (8 little-endian `int64` inputs on stdin, 1 little-endian `int64` result on stdout), deterministic zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
