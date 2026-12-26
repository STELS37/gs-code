# External Repository Project Passport Specification (`gs.project.json`)

Schema version: `gs-project-passport/v1`  
Validator: `scripts/verify-gs-projects-passport.py`  
Platform capability source of truth: `ci/platform-capabilities.json`

## Purpose

External GS-enabled repositories (for example on `de2`: `databases`, `slteshka-front`, `office-managers-*`) expose a single root-level `gs.project.json` using the exact same contract as entries in `gs.projects.jsonl` inside `STELS37/gs-code`.

## Minimal Example

```json
{
  "schema": "gs-project-passport/v1",
  "id": "databases",
  "title": "Databases Pure-GS Runtime",
  "kind": "service",
  "version": "v1",
  "source": "gs-zero-libc/db_zero_libc_suite_gate_p1.gs",
  "entry_fn": null,
  "targets": {
    "x86_64-linux-elf64": "verified",
    "aarch64-linux-elf64": "emit_only",
    "wasm32-mvp": "emit_only"
  },
  "capabilities": ["compute", "fs_ro"],
  "state_schema": {
    "version": "databases-gs/v1",
    "format": "zero-libc-elf64",
    "deterministic": true
  },
  "migration": {
    "policy": "strict_schema_match",
    "from_versions": ["v1"],
    "rule": "Verify SHA256SUMS and parity suite on every kernel update."
  },
  "exam": {
    "path": "scripts/ci_databases_gate.py",
    "cmd": ["python3", "scripts/ci_databases_gate.py"],
    "independent": true
  }
}
```

## Validation Rules

- Only targets with `exec_verified: true` in `ci/platform-capabilities.json` may claim `"verified"`.
- Targets with `emitter_status: "exec_slice_pure_scalar"` (`aarch64-linux-elf64`, `wasm32-mvp`) may be marked `"verified"` **only** when `capabilities` is strictly `["compute"]`.
- Any `partial` capability (`net_tcp`, `frame_budget_ms`) requires explicit `partial_ack`.
- Any `planned` capability (`audio`) requires explicit `deferred_capabilities` (fail-closed, no silent fallback).
- Validate any project or `(project, target)` pair with:
  ```bash
  python3 scripts/verify-gs-projects-passport.py --project <id>
  python3 scripts/verify-gs-projects-passport.py --check-target <id> <target> --json
  python3 scripts/verify-gs-projects-passport.py --project <id> --check-live-exams
  ```
