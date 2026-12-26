# GS Code Living Roadmap

Synced 1:1 with `evolution/atlas-roadmap.tsv` (verified fail-closed by `gs-atlas check`).

## 4-фазный план революции GS Code (PQC-Only Canon)

> **Канон криптографии — PQC-Only (FIPS 202/203/204/205, без `X25519`)**: в срезе Pure-GS VPN и всех новых сетевых контурах используются строго **`ML-KEM-768/1024` + `ML-DSA-65/87` + `ChaCha20-Poly1305` / `AES-256`**, **БЕЗ `X25519`**.

### Актуальный прогресс (2026-12-26)
- **`gs_build.gs` `<10 ms`**: zero-libc pure-GS warm fast-path (`3e5858f00`)
- **`struct` в `S1`**: нативные объявления, литералы, доступ/запись полей и `..base` (`59b819f1f`)
- **`GS Surface v3` / `v4`**: inline `match`/`result_err`/`lookup_table`/`struct`/`enum`/`flagset`, `fsm` + SHA-256 lowering CAS (`49769b0ad`, `577841ba4`)
- **`FIPS 202`**: чистая криптография PQC-Only в работе (`a937de184`, без `X25519`)
- **`gsd.service` 4/4**: живой флот `de2`/`de3`/`ru1`/`ru2` + `APW1` WAL (`1d23d943a`), ротация эпох проверена 4/4
- **Гигиена дерева**: `TOTAL_FILES=785` (`<800`), `STD_FILES=94` (`<120`), `TRACKED_ELF=7`, `FOREIGN_NON_GS=0`, `parts_dirs=0`; неотслеживаемые `.elf` вне `bootstrap/` и `.gs-cache/cas/` вычищены и заблокированы в `.gitignore`

### Фаза 1 — «Снять ручник» (1–2 нед)
- `.o32` CAS по умолчанию (`<10 ms` warm, `DET=2/2`)
- Снятие статических потолков `S1` (динамический `mmap` + DCE + единые `std/mem` и `std/str`, выжигание копий `wr64`, `rd64`, `cstr_len`)
- Замена `scripts/gs` (shell-монолита) на нативный `gs.elf` (+ тонкий POSIX-шим)
- Схлопывание двух JSON-каталогов проверок в один TSV/бинарный граф (`<1 s` pre-commit)
- Чистка неотслеживаемых `.elf` (2 470 шт. / 75.52 MiB удалены, оставлены ровно 7 tracked + `.gs-cache/cas/`) и жёсткий запрет `.elf` вне `bootstrap/` и `.gs-cache/cas/` в `.gitignore`

### Фаза 2 — «Язык для ИИ» (2–4 нед)
- Единый Typed SSA/Graph IR с 3 реальными бэкендами (`x86_64`, `AArch64`, `WASM32`) для целых программ
- Типы первого класса: `struct`, `enum`, `slice[T]`, `str` (UTF-8), `f32`/`f64` + SIMD, арены/владение, `while`/`for`/`match`
- Последний `.s` (`gs_rt_crypto.s`) удалён (**`ASM_S=0`**); завершение `FIPS 202` как базы для PQC-Only в работе
- Честный Blind A/B против Rust/Go/TS

### Фаза 3 — «Живой рой 1 000 агентов» (2–3 нед)
- `gsd.service` (4/4 узла) как главный источник правды (`query`/lease/OCC `submit`/`land`; git как зеркало снапшотов)
- RAM-атлас символов (`<2 ms`, `<500` токенов)
- Распределённый пул GSSR на `de2`/`de3`/`ru1`/`ru2`

### Фаза 4 — «Экзамен реальностью» (3–6 нед)
- Боевой продуктовый срез #1: Office Managers / GreenChat + **Pure-GS VPN строго на PQC-Only: `ML-KEM-768/1024` + `ML-DSA-65/87` + `ChaCha20-Poly1305` / `AES-256`, БЕЗ `X25519`!**
- Независимый экзамен #2: игра 60 FPS (`16.7 ms`) на Linux/WASM32

## Living Atlas Sync Table

| ID | Status | Target Path | Gate | Goal | Metric Target |
|---|---|---|---|---|---|
| `GS-CHIEF-REV-1` | DONE | `tools/gs-swarm-daemon/gs_gsd_ctl.gs` | `gs-pre-commit` | zero-libc gsd-ctl/gs-mcp-v2 + fast pre-commit gate | `DET=2/2, zero_libc=1` |
| `GS-ATLAS-1` | DONE | `tools/gs-atlas/gs_atlas.gs` | `gs-atlas check` | Single Living Atlas: code-bound roadmap, 0-drift std/manifest.tsv, compact boot capsule | `drift=0, boot<2K tok` |
| `GS-ATLAS-2` | DONE | `tools/gs-atlas/gs_atlas.gs` | `gs-atlas sync` | Universal Pure-GS Living CodeGraph: auto-syncs all fns (ADD/EDIT/DELETE), /// docs, effects, @debt tags & fail-closed roadmap check | `drift=0, zero_libc=1, DET=2/2` |
| `GS-CHIEF-REV-2` | IN_PROGRESS | `tools/gs-swarm-daemon/gsd_resident.gs` | `gsd-ctl status` | gsd.service 4/4 fleet uptime + APW1 WAL (1d23d943a); full RAM atlas query surface | `4/4_live, p95<5ms, submit-land<2s` |
| `GS-PARTS-MERGE` | DONE | `tools/gs-gso-linker` | `gs-atlas debt` | All *-parts/ directories retired/merged across origin/main (verified parts_dirs=0) | `parts_dirs=0` |
| `GS-FOREIGN-ZERO` | DONE | `tools/gs-spec-gen/gs_zero_foreign_guard.gs` | `gs-atlas debt` | Retired final 2 fenced foreign files (`src/native-tensor-cpu.c`, `tools/common/gs_tool_rt.h`) | `foreign_files=0` |
| `GS-S123-CAP` | DONE | `src/selfhost/source-inventory-builder.gs` | `gs --bootstrap` | S1 explicit fail-closed cap codes -101..-105 verified; bootstrap/stages SHA256SUMS 7/7 OK | `STAGES_SHA=7/7_OK` |
| `GS-O32-CAS` | IN_PROGRESS | `tools/gs-gso-linker` | `gs --det-compile` | gs_build.gs <10ms warm fast-path landed (3e5858f00); finish default .o32 CAS linking across all routes | `warm_link<10ms, DET=2/2` |
| `GS-PURE-VPN-44` | IN_PROGRESS | `apps/pure-gs/myvpn/pqc_vpn_proto.gs` | `gs-atlas check` | Pure-GS PQC-Only VPN GS-PURE-VPN-47 (25/25 seccomp-BPF net_udp, no --no-isolate, DET=2/2 zero_libc=1): FIPS 202 SHAKE256 + u64-slot ChaCha20-Poly1305 (4.53-4.77x, N=1000 p50=526us p99=2462us 2.004 MB/s) + ML-KEM-768 + ML-DSA-65 + bounded HELLO/ACK retry + 6/6 K4 mesh PASS FD_DELTA=0 (NO X25519) | `PQC-Only, de3<->client live` |
| `GS-GSSR-WORKERS` | OPEN | `std/gssr_worker_dispatch.gs` | `gs-atlas check` | Stateless GSSR0001/GSSR0002 compute workers across de2/de3/ru1/ru2 | `CPU de3 <60%` |
| `GS-MULTIARCH-LIVE` | DONE | `std/target_emit.gs` | `gs-atlas check` | Live execution verified: wasm32 via node (42/42) & aarch64 via qemu-aarch64 (42/42), KIT_PASS p=6 f=0 | `live exec PASS` |
| `GS-BLIND-ARENA` | DONE | `tools/gs-arena-gate/gs_blind_arena_gate.gs` | `gs-blind-arena-gate` | Blind Arena gate (rc=0) & test-phase5-arena-scorer (KIT_PASS p=62 f=0) verified live | `CI green` |
| `GS-V3-WAVE1` | DONE | `std/` | `gs-atlas check` | Wave 1: 100.0% ///-docs across all 91 std/*.gs (2665/2665) + strict ci/mandatory-checks.json std-docs-100pct-coverage + foreign_files=0 | `doc_pct=100%, FOREIGN=0, TRACKED<790` |
| `GS-V3-WAVE2` | IN_PROGRESS | `tools/gs-gso-linker` | `gs --det-compile` | Wave 2: cas-run --atomic/--cmp/--grep landed, O32 Arena 156/214, ATLAS_COMPACT active; full default gs build .o32 CAS pending | `warm_link<10ms, parts_dirs=0` |
| `GS-V3-WAVE3` | DONE | `tools/gs-spec-gen/gs_zero_foreign_guard.gs` | `gs-atlas debt` | Wave 3: foreign_files=0 achieved (final 2 C/H retired), gs_ir_proto.elf sealed, DIRS=3/3 gs_v3_all_waves_gate & 11/11 fleet_owner_window_v2_gate | `foreign_files=0, DIRS=3/3, OW=11/11` |
| `GS-V3-WAVE4` | DONE | `std/target_emit.gs` | `gs-atlas check` | Wave 4: gs-v3-pkgs SHA=OK (5/5+cross-pkg rc=0), gs-v3-wave4-multiarch SHA=OK, live wasm32/aarch64 exec 42/42 PASS, ChaCha20 3-way parity | `live exec PASS, pkgs=5/5` |
| `GS-V3-WAVE5` | DONE | `tools/gs-arena-gate/gs_blind_arena_gate.gs` | `gs-blind-arena-gate` | Wave 5: gs-v3-wave5-evolve SHA=OK (pipeline rc=0, all_waves pos=0/neg=4), blind_arena rc=0, arena_scorer p=62/f=0 | `CI green, all_waves=5/5` |
| `GS-SUGAR-1` | DONE | `tools/gs-sugar/gs_sugar.gs` | `gs-sugar` | Wave 2 GS Surface v1: pure-GS @cstr and @wstr compile-time macro transpiler (escape decode) | `zero_libc=1, DET=2/2` |
| `GS-REV-P1` | IN_PROGRESS | `docs/ROADMAP.md` | `gs-atlas check` | Phase 1 (Release the Handbrake): .o32 CAS <10ms, dynamic S1 + DCE + std/mem & std/str, native gs.elf, single check graph <1s, .elf cleanup & .gitignore | `untracked_elf=0, TRACKED_ELF=7, pre-commit<1s` |
| `GS-REV-P2` | IN_PROGRESS | `std/target_emit.gs` | `gs-atlas check` | Phase 2 (Language for AI): unified Typed SSA/Graph IR (x86_64/AArch64/WASM32), struct/enum/slice/str/f32/f64, final .s retired (ASM_S=0), FIPS 202 PQC base in progress, Blind A/B | `ASM_S=0_DONE, 3_backends_full` |
| `GS-REV-P3` | OPEN | `tools/gs-swarm-daemon/gsd_resident.gs` | `gsd-ctl status` | Phase 3 (Live Swarm 1000): gsd.service source of truth (query/lease/OCC submit/land), RAM symbol atlas <2ms, GSSR pool de2/de3/ru1/ru2 | `p95<2ms, 4_node_pool` |
| `GS-REV-P4` | OPEN | `std/net_tls.gs` | `gs-atlas check` | Phase 4 (Reality Exam): Office Managers/GreenChat + Pure-GS VPN PQC-Only (ML-KEM-768/1024 + ML-DSA-65/87 + ChaCha20-Poly1305/AES-256, NO X25519) + 60 FPS game | `PQC-Only, 60FPS_16.7ms` |
