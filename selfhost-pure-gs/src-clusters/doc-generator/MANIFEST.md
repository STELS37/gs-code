# Cluster: doc-generator

Canonical zero-libc ELF64 port of `src/documentation.mjs` policy and Markdown formatter core.

- Binary: `gs_doc_generator.elf`
- Entrypoints: `selftest`, `escape <text>`, `is-generated <file>`, `render-provider <tsv>`, `render-index <tsv>`, `render-graph <tsv>`
- Security: `O_NOFOLLOW=0400000`, zero libc, zero libgcc, static `-nostdlib`, deterministic relink.
