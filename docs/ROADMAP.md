# GS Code Roadmap

Актуальное состояние подсистем и план закрытия ядра `STELS37/gs-code` (синхронизировано с `docs/VISION.md:81`).
Контрольный срез: `2026-12-26`, ветка `main`.

## Закрытые подсистемы

- **Самохостинг S1–S5 и цепочка доверия:** 5/5 fixed-point (`gen1 == gen2`), `7/7` tracked ELF (`bootstrap/gs-seed.x86_64.elf`, `gs_launcher_p2.elf`, S1–S5) без libc, общий потолок bootstrap ELF `1 048 576 B` (предупреждение при headroom `< 131 072 B`).
- **Аппаратный крипто-контракт (P2):**
  - `selfhost-pure-gs/runtime/gs_rt_crypto.s` (695 строк: `gs_sha256`, `gs_hmac_sha256`, `gs_ct_eq`, `bswap`, `ror`) — подтверждён `GS_RT_P2_SELFTEST=PASS 32/32` (`test_gs_rt_p2.s`).
  - `src/selfhost/x86-crypto.gs` (417 строк: SHA-NI `SHA256RNDS2`/`SHA256MSG1`/`SHA256MSG2`/`PSHUFB`, AES-NI `AESENC`/`AESENCLAST`, AES-GCM + GHASH, CPUID-пробы, `crypto_probe_restore` fallback, 6 закреплённых SHA-256 identity-контрактов) — покрыт детерминированным pure-GS zero-libc гейтом `tools/gs-canon/verify_x86_crypto_parity.gs` (`X86_CRYPTO_PARITY_GATE=PASS 23/23`).
- **Изоляция и seccomp-BPF (Contour 4):** единый контракт GSBF `mode=6` в `gs_auto_seccomp_elf_pipeline.gs`, паритет x86_64 и AArch64 (`multiarch_seccomp_lattice_matrix_gate.gs`, `aarch64_kernel_61_runner.gs` 86 проб).
- **Хранилище символов и DAG/CAS (Contour 1):** `tools/gs-symbol-store/` с групповой фиксацией, O(1) дедупликацией и `buf_u64`/`buf_set_u64`/`buf_copy`.
- **MCP и автономный цикл (Contour 3):** единый zero-libc stdio MCP (`gs_mcp_stdio_p03.gs`) и сквозные проверки `ci/mandatory-checks.json` / `evolution/ci-mandatory-catalog.json`.

## Открытый план ядра (P0–P1)

### P0 — Снятие потолка S1/S2/S3 и честный код переполнения (`E_S1_CAP`)

Корень текущего потолка `~250 KiB` (упор `gs_symstore_cas` / `gs_symstore_dag`) находится не в `MAX_FILE_BYTES = 4 MiB` (`gs_driver_p3.c:101`), а в жёстких границах S1/S2/S3 и маскировании пустого stderr этапа в `E_S1_PARSE` (`gs_driver_p3.c:2657-2658`):

1. `src/selfhost/source-inventory-builder.gs` (S1):
   - `:427`, `:486` — `nr >= 8192 || oc+11 > 315000`
   - `:811` — `lcur + raw_len > 131072` (пул литералов 128 KiB)
   - `:976` — `hdr + 15 > 315000 || ar > 20` (аргументы функции ≤ 20)
   - `:986` — `tr > 28200 || pl > 131072 || oc+pl > 340000`
   - `:1002` — `ints_len(s) != 1048576 || n > 524288`
2. `src/selfhost/source-inventory-resolver.gs` (S2):
   - `:148-150` — `ints_len(s) != 1048576 || ints_len(g) > 524288`, `pl > 131072`, `f > 1024`, `n > 28500`
3. `src/selfhost/record-projector.gs` (S3):
   - `:51` — `z >= 8192` в слоте `925000+5*z`
4. `selfhost-pure-gs/runtime/gs_driver_p3.c`:
   - `:134-143` — синхронный подъём `--geo` для S1/S2/S3
   - `:2657-2658` — разделение пустого stderr/переполнения (`E_S1_CAP` с указанием границы `nr`/`tr`/`oc`/`pl`) от синтаксического `E_S1_PARSE`.

Порядок выкатки P0: сначала явные коды ошибок/переполнения, затем синхронное 2x расширение S1+S2+S3 в отдельном branchless FF коммите с подтверждением `5/5` fixed-point, `SHA256SUMS` и headroom `< 1 MiB`.

### P1 — Нативные `ror32`/`bswap32` (и peephole) в S4

В `src/selfhost/record-emitter.gs` отсутствуют эмиссия `ror r32, imm8` (`0xC1 /1`) / `bswap r32` (`0x0F 0xC8+rd`) и peephole-свёртка `(x >> n) | (x << (32-n))`, поэтому `src/selfhost/sha256.gs:67-69` (`sha256_bswap`) разворачивается в 6 побитовых операций.

Порядок выкатки P1:
1. Peephole `(x >> n) | (x << (32-n)) -> ror r32, imm8` только в S4 (`src/selfhost/record-emitter.gs`), без изменения синтаксиса S1–S3, с проверкой паритета SHA-256/HMAC и `5/5` fixed-point.
2. При необходимости — явные интринсики `ror32`/`bswap32` в S1–S4 и пересборка `src/selfhost/sha256.gs`.
3. Поэтапное подключение готового fast-path (`x86-crypto.gs` / `gs_rt_crypto.s`) к потребителям в `std/` и `tools/`.

## Вторичные лимиты драйвера (`gs_driver_p3.c`)

Поднимаются точечно отдельными патчами при фактическом приближении:
- Бандлер (`:1473-1479`): `IMP_MAX_STD=1024`, `IMP_MAX_MODS=512`, `IMP_MAX_PATH=512`, `IMP_MAX_SPEC=256`, `IMP_MAX_DEPTH=32`, `IMP_BUNDLE_CAP=2 MiB`, `IMP_MAN_CAP=64 KiB`.
- Прочие таблицы: `RV_MAX_RECS/FIELDS/VIEWS=64`, `RV_NAME_MAX=48` (`:2811-2814`), `EF_MAX_FNS=512` (`:3679`), `GS_LANDLOCK_MAX_RO=16` (`:3979`), `MAX_PIN_HASHES=256` (`:5864`).
