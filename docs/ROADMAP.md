# GS Code Living Roadmap

Synced 1:1 with `evolution/atlas-roadmap.tsv` (verified fail-closed by `gs-atlas check`).

| ID | Status | Target Path | Gate | Goal | Metric Target |
|---|---|---|---|---|---|
| `GS-CHIEF-REV-1` | DONE | `tools/gs-swarm-daemon/gs_gsd_ctl.gs` | `gs-pre-commit` | zero-libc gsd-ctl/gs-mcp-v2 + fast pre-commit gate | `DET=2/2, zero_libc=1` |
| `GS-ATLAS-1` | DONE | `tools/gs-atlas/gs_atlas.gs` | `gs-atlas check` | Single Living Atlas: code-bound roadmap, 0-drift std/manifest.tsv, compact boot capsule | `drift=0, boot<2K tok` |
| `GS-ATLAS-2` | DONE | `tools/gs-atlas/gs_atlas.gs` | `gs-atlas sync` | Universal Pure-GS Living CodeGraph: auto-syncs all fns (ADD/EDIT/DELETE), /// docs, effects, @debt tags & fail-closed roadmap check | `drift=0, zero_libc=1, DET=2/2` |
| `GS-CHIEF-REV-2` | OPEN | `tools/gs-swarm-daemon/gsd_resident.gs` | `gsd-ctl status` | Full gsd.service resident socket integration + RAM atlas queries | `p95<5ms, submit-land<2s` |
| `GS-PARTS-MERGE` | OPEN | `tools/gs-gso-linker` | `gs-atlas debt` | Merge remaining *-parts/ directories into normal modules via default .o32 CAS relink | `parts_dirs=0, warm<10ms` |
| `GS-FOREIGN-ZERO` | DONE | `tools/gs-spec-gen/gs_zero_foreign_guard.gs` | `gs-atlas debt` | Retired final 2 fenced foreign files (`src/native-tensor-cpu.c`, `tools/common/gs_tool_rt.h`) | `foreign_files=0` |
| `GS-S123-CAP` | S123_DONE | `src/selfhost/source-inventory-builder.gs` | `gs --bootstrap` | S1 (`oc<=375000`, `tr<=33600`, `oc+pl<=380000`, `-101..-105`) & S2 (`n<=33600`, `-201..-203`) aligned +0 B RSS; S3 `f<=2048/id<=53000/z<8192`; direct E2E PASS 3/3 (`tender` 346791 B, `office-managers-os` 251959 B, `slteshka` 172967 B, DET=2/2, zero-libc, FD_DELTA=0); neg caps fail-closed `rc=1` (CLI still maps `s[0]!=1` to generic `E_S1_PARSE`, `tender.bundle.gs` still hits S1 `rc=2`) | `5/5 fixed-point` |
| `GS-O32-CAS` | OPEN | `tools/gs-gso-linker` | `gs --det-compile` | Wire incremental .o32 CAS chunk linking into default gs build | `warm_link<10ms, DET=2/2` |
| `GS-PURE-VPN-44` | OPEN | `std/net_tls.gs` | `gs-atlas check` | Live Pure-GS VPN transport prototype (X25519 + ChaCha20/AES-GCM + decoy facade) | `de3<->client live` |
| `GS-GSSR-WORKERS` | OPEN | `std/gssr_worker_dispatch.gs` | `gs-atlas check` | Stateless GSSR0001/GSSR0002 compute workers across de3 and de2 | `CPU de3 <60%` |
| `GS-MULTIARCH-LIVE` | OPEN | `std/target_emit.gs` | `gs-atlas check` | Real execution verification for aarch64 and wasm32 (beyond emit_only) | `live exec PASS` |
| `GS-BLIND-ARENA` | OPEN | `docs/LLM_SPEC.md` | `gs-spec --check` | Honest Blind Agent Arena CI gate comparing <2K-token GS spec vs Rust/Go | `CI green` |
| `GS-V3-WAVE1` | DONE | `std/` | `gs-atlas check` | Wave 1: 100.0% ///-docs across all 91 std/*.gs (2665/2665) + strict ci/mandatory-checks.json std-docs-100pct-coverage + foreign_files=0 | `doc_pct=100%, FOREIGN=0, TRACKED<790` |
| `GS-V3-WAVE2` | IN_PROGRESS | `tools/gs-gso-linker` | `gs --det-compile` | Wave 2: cas-run --atomic/--cmp/--grep landed, O32 Arena 156/214, ATLAS_COMPACT active; full default gs build .o32 CAS pending | `warm_link<10ms, parts_dirs=0` |
| `GS-V3-WAVE3` | DONE | `src/native-tensor-cpu.c` | `gs-atlas debt` | Wave 3: foreign_files=0 achieved (final 2 C/H retired), gs_ir_proto.elf sealed, DIRS=3/3 gs_v3_all_waves_gate & 11/11 fleet_owner_window_v2_gate | `foreign_files=0, DIRS=3/3, OW=11/11` |
| `GS-V3-WAVE4` | IN_PROGRESS | `std/target_emit.gs` | `gs-atlas check` | Wave 4: gs-v3-pkgs verified in DIRS=3/3 gate + resident gsd ATLAS_PATCH/ATLAS_COMPACT; live aarch64/wasm32 exec pending | `live exec PASS, p95<5ms` |
| `GS-V3-WAVE5` | IN_PROGRESS | `docs/LLM_SPEC.md` | `gs-spec --check` | Wave 5: 3 arena kernels vs gcc -O2 sealed in gs-v3-wave5-evolve (DIRS=3/3); live Pure-GS VPN transport & full Blind Arena CI pending | `CI green, de3<->client live` |
| `GS-SUGAR-1` | DONE | `tools/gs-sugar/gs_sugar.gs` | `gs-sugar` | Wave 2 GS Surface v1: pure-GS @cstr and @wstr compile-time macro transpiler (escape decode) | `zero_libc=1, DET=2/2` |
