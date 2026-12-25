# GS Branchless / Worktree-Free Architecture for 1,000 Simultaneous Agents

Status: Canonical Architecture Directive (2026-12-25)
Scope: `gs-code` (`tools/gs-symbol-store`, `selfhost-pure-gs/runtime/gs_driver_p3.c`, `std/manifest.tsv`)

## 1. First-Principles Premise

Git branches and worktrees were designed for slow human workflows where developers clone entire repositories, diverge on coarse text files, and reconcile conflicts manually via `rebase`/`merge`. For 1,000 simultaneous AI agents operating on one project, that model fails structurally:

- **O(N) disk amplification**: 1,000 worktrees duplicate the entire source tree 1,000 times.
- **False conflicts**: two agents editing disjoint functions in the same file or touching a shared `manifest.json` collide even though their semantic graphs do not overlap.
- **Manual reconciliation tax**: `git fetch && git rebase` loops waste agent context, tokens, and wall-clock time on line-level text merges.

**GS Canon**: A GS project has **zero branches, zero worktrees, and zero duplicate source trees on disk**. Every top-level symbol is an independently addressed, immutable content-addressed object. One shared project store serves all 1,000 agents concurrently.

## 2. Core Data Model (Over `tools/gs-symbol-store/gs_symbol_store_core.elf`)

1. **Content-Addressed Symbol IDs**
   - Canonical identity: `sym_id = SHA-256(canonical_symbol_name || normalized_signature || canonical_ast_body)`.
   - Immutable object path: `.gs-store/objects/<hh>/<sym_id>.sym` (two-char fanout shard prevents single-directory contention).
   - Pure-GS zero-libc kernel primitives already live in `tools/gs-symbol-store/gs_symbol_store_core.elf` (`INTERP=0 DYN_SEC=0 NEEDED=0`, no malloc, no libc, no shell pipelines).

2. **Atomic Symbol-Level Lease & CAS Transactions**
   - Agents never lock a repo, branch, or whole file.
   - To modify symbol `S`, an agent performs a 2-step atomic transaction on the symbol shard:
     1. Acquire short-TTL advisory lease (`.gs-store/leases/<hh>/<sym_id_key>.lease`) via `openat(O_CREAT | O_EXCL | O_NOFOLLOW)`.
     2. Write the new immutable symbol blob to a temp path in the same filesystem, `fsync()`, then atomically swap the symbol pointer ref (`.gs-store/refs/<hh>/<sym_name_hash>.ref`) using **Compare-And-Swap (CAS)** against `expected_prev_sym_id`, followed by `fsync()` on the directory.
   - If `actual_prev_sym_id != expected_prev_sym_id`, the transaction fails closed with `GS_ERR|E_CAS_CONFLICT|<sym_name>|reload_symbol_and_retry` — zero silent overwrites, zero file-level merge markers.
   - Disjoint symbols `A` and `B` commit in parallel with **zero lock contention and zero retries**.

3. **Computed Index Instead of Conflicting `manifest.json`**
   - No central mutable `manifest.json` or hand-edited registry file.
   - Each module/symbol carries its own immutable header (`import std/<mod>` / dependency hashes) inside its content-addressed blob.
   - The active project view, dependency DAG, and `std/*` resolution table are **computed deterministically** by scanning sharded ref headers via `getdents64` inside `gs_driver_p3.elf` / `gs_symbol_store_core.elf`.
   - Zero-shell, zero-conflict addition of new symbols or modules by 1,000 concurrent agents.

4. **Automatic Transitive Invalidation Graph**
   - Every symbol record maintains a reverse-edge set derived from its `calls` / `imports` hashes.
   - When symbol `S` advances `old_hash -> new_hash`:
     - If `signature_hash(old) == signature_hash(new)`: **body-only edit** — only `S` is rebuilt/re-verified; callers remain cache-valid.
     - If `signature_hash(old) != signature_hash(new)`: **ABI change** — the invalidation graph marks direct callers and their transitive closure for incremental rebuild & parity check.
   - Unrelated subgraphs stay 100% warm in `.gs-cache/`.

5. **Single-Copy Disk Invariant**
   - Active source blobs exist **once** in `.gs-store/objects/`.
   - Compiled ELF64 outputs are content-addressed in `.gs-store/artifacts/<input_closure_sha256>.elf` and referenced via immutable symlinks/hardlinks.
   - Zero `.bak-*`, zero `.mcpbackup.*`, zero parallel worktree checkouts.

6. **Direct Zero-Shell Driver & Compact Diagnostics**
   - Agents invoke one command: `gs_driver_p3.elf --compile <entry.gs> <out.elf>` (with built-in transitive `import std/*` and local `import "./path.gs"` resolution).
   - Errors emit a single machine-parseable line:
     `GS_ERR|<code>|<file:line:col>|<hint>`
     (e.g., `E_IMPORT_MISSING`, `E_IMPORT_UNKNOWN`, `E_IMPORT_CYCLE`, `E_S1_PARSE` with exact lexical `line:col`, `E_S2_RESOLVE`, `E_S3_PROJECT`, `E_S4_EMIT`, `E_S5_LINK`, `E_CAS_CONFLICT`).

## 3. Transitional Bridge (Git Compatibility During Migration)

While external hosting and legacy CI still require `origin/main` commits:
- Materialization scripts export a canonical flat view from `.gs-store/` to Git.
- Agents running during the transition use isolated ephemeral workspaces only until the remote store daemon replaces Git branches completely.
- Every new GS subsystem MUST avoid introducing global mutable registries, file-wide locks, or duplicate directory copies.
