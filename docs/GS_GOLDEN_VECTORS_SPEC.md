# GS Golden Vectors Spec (Layer 4)

Canonical replacement for committed Python/Node/C "oracle" scripts inside `gs-code`.

## Policy
1. **No committed oracle scripts**: `NEW_PY=0`, `NEW_SH=0`, `NEW_MJS=0`, `NEW_C=0` for verification vectors.
2. **One-shot external oracle isolation**: when bootstrapping a new domain, any temporary comparison against an external reference runs strictly under `.gs-cache/.oracle/` (outside git, never committed).
3. **What lives in git**:
   - Frozen input/output vectors in `tests/vectors/<domain>.tsv` (tab-separated, UTF-8, LF).
   - Pure-GS zero-libc verifier in `tests/vectors/verify_<domain>.gs` (compatible with `std/test`, `gs test`, and `scripts/gs-selfhost-compile.sh` into `/tmp/*.elf`, preserving `ELF=7`).
4. **Determinism & fail-closed contract**:
   - Every verifier must compile deterministically (`DET=2/2`), produce a zero-libc ELF64 (`PT_INTERP=0 / PT_DYNAMIC=0 / DT_NEEDED=0`), exit `0` with 8-byte LE scalar `0` under `env -i`, and return distinct non-zero error codes on vector mismatch.

## TSV Schema (`tests/vectors/<domain>.tsv`)
Header row:
```
domain	case_id	input_spec	expected	targets	notes
```
- `domain`: logical subsystem (`kv_fnv`, `gsf1_io`, `game_1200`, `gsc1_replay`, `target_abi`, `frame_abi`).
- `case_id`: unique stable identifier within the file.
- `input_spec`: canonical deterministic inputs (no timestamps, randomness, or host paths).
- `expected`: exact expected output or fail-closed return code.
- `targets`: comma-separated verified targets (`x86_64-linux-elf64,aarch64-linux-elf64,wasm32-mvp`).
- `notes`: concise provenance or invariant summary.

## Reference Example
- Vectors: `tests/vectors/multi_target_golden.tsv`
- Pure-GS verifier: `tests/vectors/verify_multi_target_golden.gs`
- Catalog entry: `verify-golden-vectors-multi-target` in `ci/mandatory-checks.json`
