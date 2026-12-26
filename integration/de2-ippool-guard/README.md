# de2-ippool-guard pure-GS

Canonical pure-GS zero-libc replacement for legacy `ippool_gs_guard.c` (`salts=133761..133780`).

- Commands: `--selftest`, `check-gost <p>`, `hash-gost <p>`, `count-routes <p>`.
- Exact FNV-1a 64-bit parity, `O_NOFOLLOW` (`131072`), zero libc, zero forks.
