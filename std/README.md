# GS Standard Library Registry (`std/`)

Canonical ABI v1 registry (`std/manifest.tsv`) of reusable pure-GS modules verified for zero-dependency compilation with `scripts/gs-build.sh`.

- List modules: `scripts/gs-build.sh --list-std`
- Resolve transitive deps only: `scripts/gs-build.sh --list-deps main.gs`
- Build zero-libc ELF64 in one command: `scripts/gs-build.sh main.gs out.elf [--scalars N ...]`
- Scaffold a new project: `scripts/gs-init.sh path/to/my-app`
