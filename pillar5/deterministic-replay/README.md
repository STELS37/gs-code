# Pillar 5 Deterministic Replay Verifier (`GS-P5-DETERMINISTIC-REPLAY`)

Standalone pure-GS zero-libc deterministic replay trace verifier (`p5_deterministic_replay.{gs,elf}`) built with `scripts/gs-selfhost-compile.sh` (`C-FREEZE`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, seccomp-BPF, `env -i PATH=""`).

## Contract
```text
p5_deterministic_replay.elf <expected_trace.tsv> <actual_trace.tsv>
```
- Opens both traces with `sys_openat(AT_FDCWD, path, O_RDONLY|O_NOFOLLOW|O_CLOEXEC, 0)` into two `sys_mmap_rw(4096)` buffers.
- Scans byte-for-byte via an acyclic binary-doubling DAG (`cmp4096`) and computes a deterministic 31-bit rolling hash (`h4096`).
- On exact match: prints `P5_REPLAY=PASS`, `ACTION=COMMIT`, `BYTES=<n>`, `HASH=<h>`, exits `0`.
- On byte divergence or truncation: prints `P5_REPLAY=FAIL`, `ACTION=ROLLBACK`, `FIRST_DIVERGENCE_OFFSET=<off>`, `FIRST_DIVERGENCE_LINE=<line>`, `EXP_BYTE=<eb>`, `ACT_BYTE=<ab>`, `EXP_BYTES=<na>`, `ACT_BYTES=<nb>`, exits `13`.
- Fail-closed errors: `rc=22` (missing args), `rc=2` (`ENOENT`), `rc=40` (`ELOOP` symlink rejected), `rc=14` (read/close error).

## Verification
```bash
bash ./run_p5_deterministic_replay_gate.sh
```
