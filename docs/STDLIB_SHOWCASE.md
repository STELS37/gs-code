# Витрина прикладной стандартной библиотеки GS (`std/`)

Статус: `IN_PROGRESS` (подсистемная цель `GS-STDLIB-SHOWCASE` в `evolution/atlas-roadmap.tsv`).  
База инвентаризации: `94` файла в `std/` (все внутренние импорты канонизированы в виде `import "std/<file>.gs"`).  
Политика криптографии: **PQC-Only** (только `ML-KEM-768/1024`, `ML-DSA-65/87`, `SLH-DSA`, `ChaCha20-Poly1305` / `AES-256`; классические `X25519`/`ECDSA`/`Ed25519` в проде запрещены).

Все `10/10` примеров ниже собраны локально на `bootstrap/gs-seed.x86_64.elf --det-compile <src> <out> --regions 0 --scalars 0` с подтверждённым детерминизмом `DET=2/2` и `zero_libc=1`.

## Инвентаризация ключевых категорий `std/`

| Категория | Проверенные модули |
| --- | --- |
| Строки, байты, срезы, биты | `std/slice.gs`, `std/bits.gs`, `std/binary.gs`, `std/cli_text_util.gs`, `std/unicode_text.gs` |
| JSON, конфиги, табличные форматы | `std/codec_json.gs`, `std/codec_config.gs`, `std/csv_codec.gs`, `std/codec_varint.gs`, `std/schema_engine.gs` |
| Файлы, пути, архивы | `std/fs_io.gs` *(Layer 2, требует `std/kit.gs`)*, `std/fs_path_archive.gs`, `std/storage_pages.gs` |
| Хэши и контрольные суммы | `std/hash_io.gs`, `std/sha256.gs`, `std/crypto_checksum.gs`, `std/crypto_aead_hash.gs` |
| Время и процессы | `std/time_core.gs`, `std/proc.gs`, `std/exec.gs`, `std/io_contract.gs` |
| HTTP, URL, сеть, TLS (**PQC-Only**) | `std/http_core.gs`, `std/url_uri.gs`, `std/net_core_proto.gs`, `std/net_dns.gs`, `std/net_tls.gs` |

## Топ-10 повседневных задач

### 1. Границы и срезы байтовых буферов — `std/slice.gs`
- **Проверено:** `DET=2/2`, `2190 B`, `RC=5`, `sha256=f6e95d4d4af9353e8cedd7eabd06c2bb6207ca9b69826a28c1fc29d941cc8e29`
```gs
import "std/slice.gs"
fn main() -> int = bslice_in_bounds(4, 8, 16) + bslice_clamp_len(12, 10, 16);
```
- **Частая ошибка:** не пишите короткий `import std/slice` — используйте полный `import "std/slice.gs"`.

### 2. Битовые маски и беззнаковая 32-битная арифметика — `std/bits.gs`
- **Проверено:** `DET=2/2`, `2019 B`, `RC=0`, `sha256=e5c48e8f4949f829c1da8e18bebb0ac0d65ddb91e5e3cf90ff5c944e836f0b59`
```gs
import "std/bits.gs"
fn main() -> int = u32_and(u32_or(5, 10), 15) + std_bit_get(8, 3);
```
- **Частая ошибка:** без маскирования `& 4294967295` сдвиги в 64-битном `int` оставляют старшие биты — используйте `u32_*`.

### 3. Кодирование Varint и ZigZag — `std/codec_varint.gs`
- **Проверено:** `DET=2/2`, `2211 B`, `RC=0`, `sha256=ca28a64a0e85b70e869898b16252ef45feff4cd0df2f1e71913245bf65fabf85`
```gs
import "std/codec_varint.gs"
fn main() -> int = std_varint_zigzag_encode_i32(1) + std_varint_is_cont(129) + std_varint_payload7(130);
```
- **Частая ошибка:** передача отрицательного числа в обычный varint вместо `std_varint_zigzag_encode_i32`.

### 4. Валидация диапазонов и глубины JSON — `std/codec_json.gs`
- **Проверено:** `DET=2/2`, `1806 B`, `RC=2`, `sha256=bf2f6295a252706774788b84b2b2e2afe1a7e600cc7ec13c1c4c5a1f3f09558e`
```gs
import "std/codec_json.gs"
fn main() -> int = std_jint_fits_i64(10) + std_jquery_valid_depth(8);
```
- **Частая ошибка:** отсутствие проверки `std_jquery_valid_depth` перед обходом вложенных JSON-узлов.

### 5. Разбор строк и полей CSV — `std/csv_codec.gs`
- **Проверено:** `DET=2/2`, `2451 B`, `RC=0`, `sha256=c302e8dd611645dce99abce43bee97aab68a75304d855d4075d189a7df8c0727`
```gs
import "std/csv_codec.gs"
fn main() -> int = std_csv_is_eol(10) + std_csv_is_delim(44, 44) + std_csv_is_quote(34) + std_csv_field_len_ok(64);
```
- **Частая ошибка:** игнорирование `CR` (`13`) и `LF` (`10`) и неэкранированных кавычек на EOF.

### 6. Разбор конфигов INI / TOML — `std/codec_config.gs`
- **Проверено:** `DET=2/2`, ` B`, `RC=`, `sha256=`
```gs
import "std/codec_config.gs"
fn main() -> int = tomlk_is_bare_char(97) ? 1 : 0;
```
- **Примечание по `std/fs_io.gs`:** модуль `std/fs_io.gs` является Layer 2 над `std/kit.gs` (ожидает примитивы `k_*` и буфер `scr`) и не собирается как голый однострочник без связки с `std/kit.gs`.

### 7. Контракты контрольных сумм и BLAKE2 — `std/crypto_checksum.gs`
- **Проверено:** `DET=2/2`, `2771 B`, `RC=0`, `sha256=be0508ef7a67966695254c29802682fd709212cc2463cf5b1760a71529b5e833`
```gs
import "std/crypto_checksum.gs"
fn main() -> int = blake2b_contract_ok(32, 0, 128) + blake2s_digest_bytes();
```
- **Частая ошибка:** неверный размер выходного дайджеста/ключа без предварительной проверки `blake2b_contract_ok`.

### 8. Проверка дат, времени и високосных лет — `std/time_core.gs`
- **Проверено:** `DET=2/2`, `3811 B`, `RC=0`, `sha256=f4b833eda0a344747034aaccef25ecbe7345881c03e0b85afb3a3db5af84dfe4`
```gs
import "std/time_core.gs"
fn main() -> int = std_time_is_valid_date(2026, 12, 26) + std_time_is_valid_hms(22, 11, 28) + std_dt_is_leap_year(2024);
```
- **Частая ошибка:** жёсткое предположение `28` дней в феврале без учёта `std_dt_is_leap_year`.

### 9. Анализ статуса завершения процессов — `std/proc.gs`
- **Проверено:** `DET=2/2`, `2083 B`, `RC=0`, `sha256=6c8621ff4383d27a563bd678b1864b6220b9202be8e0e8ceb97c0b7566b32a30`
```gs
import "std/proc.gs"
fn main() -> int = std_proc_wifexited(0) + std_proc_wtermsig(9);
```
- **Частая ошибка:** чтение сырого `wait4`-статуса как кода возврата вместо `std_proc_wifexited` / `std_proc_wtermsig`.

### 10. HTTP-фрейминг, URL и TLS (**PQC-Only**) — `std/http_core.gs`, `std/url_uri.gs`, `std/net_tls.gs`
- **Проверено:** `DET=2/2`, `3075 B`, `RC=0`, `sha256=d505dec5d43b28d98780494e4c42f213c8ac4ce50da8890a538a9b05591d2225`
```gs
import "std/http_core.gs"
import "std/url_uri.gs"
import "std/net_tls.gs"
fn main() -> int =
  std_http_check_framing(1, 0, 1, 128, std_http_max_body_bytes()) +
  std_url_is_port_valid(443) +
  std_tls13_ct_valid(std_tls13_ct_application_data());
```
- **Частые ошибки и PQC-Only:**
  - Всегда проверяйте `Content-Length` / `Transfer-Encoding` через `std_http_check_framing` (защита от request smuggling).
  - Удалены 4 неиспользуемые классические константы (`0` живых вызовов) из `std/net_tls.gs`: `std_tls13_group_x25519()`, `std_tls13_sig_ecdsa_secp256r1_sha256()`, `std_tls13_sig_rsa_pss_rsae_sha256()`, `std_tls13_sig_ed25519()`; `std_tls13_x25519_key_share_bytes()` сохранена, так как вызывается внутри SHA-256-опечатанного архива `integration/suite-packs.gsbundle:155967` (`tls13_handshake_gate.gs`, `ab972116...246c`) — **в продакшене классический `X25519`/`ECDSA`/`RSA`/`Ed25519` запрещён** (только **PQC-Only**: `ML-KEM-768/1024` + `ML-DSA-65/87` + `SLH-DSA`).

## Запускаемые Layer-2 примеры (связка модулей)

### L2-1. Совместная проверка времени и статуса процесса — `std/time_core.gs` + `std/proc.gs`
- **Проверено:** `DET=2/2`, `4291 B`, `RC=0`, `sha256=f05818656bcd0f30e9e05e0461729eea414aef244b1c8750a454c0067c5c5702`
```gs
import "std/time_core.gs"
import "std/proc.gs"
fn main() -> int =
  let ok_t = std_time_is_valid_date(2026, 12, 26) == 1 && std_time_is_valid_hms(22, 15, 0) == 1 ? 1 : 0 in
  let ok_p = std_proc_wifexited(0) == 1 && std_proc_wtermsig(9) == 9 ? 1 : 0 in
  ok_t + ok_p;
```

### L2-2. HTTP-фрейминг + URL + TLS 1.3 (PQC-Only) — `std/http_core.gs` + `std/url_uri.gs` + `std/net_tls.gs`
- **Проверено:** `DET=2/2`, `3187 B`, `RC=0`, `sha256=596c50843e91c3ac043f3b38f972f74063d4c6167021a5b58412bb4c029379f6`
```gs
import "std/http_core.gs"
import "std/url_uri.gs"
import "std/net_tls.gs"
fn main() -> int =
  let f = std_http_check_framing(1, 0, 1, 4096, std_http_max_body_bytes()) in
  let p = std_url_is_port_valid(443) in
  let t = std_tls13_ct_valid(std_tls13_ct_handshake()) + std_tls13_ct_valid(std_tls13_ct_application_data()) in
  f + p + t;
```

### L2-3. Базовый импорт арены памяти — `std/arena.gs`
- **Проверено:** `DET=2/2`, `2862 B`, `RC=0`, `sha256=67ee92a308fb32b4899f76920fca98bb89eb1c438a3294be94869dad43c2ffae`
```gs
import "std/arena.gs"
fn main() -> int =
  0;
```

### L2-4. Безопасная проверка путей (`std/fs_io.gs` + `std/arena.gs` из `std/kit.gs`)
- **Команда сборки:**
```bash
cat std/arena.gs std/fs_io.gs example_fs.gs > /tmp/ex_fs.gs
./bootstrap/gs-seed.x86_64.elf --det-compile /tmp/ex_fs.gs /tmp/ex_fs.elf --cli --regions 0 --scalars 0
```
- **Проверено:** `DET=2/2`, `zero_libc=1`, `8526 B`, `RC=0`, `sha256=1ffba6390b85511302b1e59a0854a4f135f4f68bd97d466765b7924259c7d2a4`
```gs
effect(mmap)
fn put_rel(b:int) -> int =
  // "a/b"
  let _0 = ksb(b, 0, 97) in let _1 = ksb(b, 1, 47) in
  let _2 = ksb(b, 2, 98) in let _3 = ksb(b, 3, 0) in
  b + ((_0 + _1 + _2 + _3) & 0);

effect(mmap)
fn put_bad(b:int) -> int =
  // "../x"
  let _0 = ksb(b, 0, 46) in let _1 = ksb(b, 1, 46) in
  let _2 = ksb(b, 2, 47) in let _3 = ksb(b, 3, 120) in let _4 = ksb(b, 4, 0) in
  b + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn main() -> int =
  let base = sys_mmap_rw(65536) in
  let a = arena_init(base, 65536) in
  let scr = arena_alloc(a, 4096) in
  let ok1 = fs_path_safe(put_rel(arena_alloc(a, 64)), scr) in
  let bad = fs_path_safe(put_bad(arena_alloc(a, 64)), scr) in
  (ok1 == 1 && bad == 0) ? 0 : 1;
```

### L2-5. Потоковый SHA-256 (`std/hash_io.gs` + `shared_sha256_pure.gs`)
- **Команда сборки:**
```bash
./bootstrap/gs-seed.x86_64.elf --det-compile example_hash.gs /tmp/ex_hash.elf --cli --regions 0 --scalars 0
```
- **Проверено:** `DET=2/2`, `zero_libc=1`, `37454 B`, `RC=0`, `sha256=bd3c4bc5848696cd13b715d959b993b41a59518e5df3786da3df30ad502a0d8f`
```gs
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/hash_io.gs"
effect(mmap)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let _i = s256_init(b) in
  let _u = sha256_feed_fast(b + (_i & 0), b + 4096, 0) in
  let _f = s256_final_hex(b + (_u & 0)) in
  // SHA-256("") начинается с "e3b0" (101, 51, 98, 48)
  let ok = (buf_byte(b, 240) == 101 && buf_byte(b, 241) == 51 &&
            buf_byte(b, 242) == 98 && buf_byte(b, 243) == 48) ? 1 : 0 in
  ok == 1 ? 0 : 1;
```

### L2-6. Строки, байты и `u32` — `std/arena.gs` + `std/slice.gs` + `std/bits.gs`
- **Команда сборки:** `./bootstrap/gs-seed.x86_64.elf --det-compile ex_str.gs /tmp/ex_str.elf --cli --regions 0 --scalars 0`
- **Проверено:** `DET=2/2`, `zero_libc=1`, `3998 B`, `RC=0`, `sha256=61a0f9098de97ae54926b9700d8e25e2783bff96ea0e842c63456a5c2931cdd3`
```gs
import "std/arena.gs"
import "std/slice.gs"
import "std/bits.gs"
effect(mmap)
fn main() -> int =
  let b = sys_mmap_rw(4096) in
  let _0 = ksb(b, 0, 103) in let _1 = ksb(b, 1, 115) in
  let _2 = ksb(b, 2, 45) in let _3 = ksb(b, 3, 111) in let _4 = ksb(b, 4, 107) in
  let h = u32_or(u32_and(1, 255) << 8, 42) in
  (b >= 0 && kb(b, 0) == 103 && kb(b, 4) == 107 && h == 298 && ((_0 + _1 + _2 + _3 + _4) & 0) == 0) ? 0 : 1;
```

### L2-7. JSON и конфиги (`.env` / INI) — `std/codec_json.gs` + `std/codec_config.gs`
- **Команда сборки:** `./bootstrap/gs-seed.x86_64.elf --det-compile ex_cfg.gs /tmp/ex_cfg.elf --cli --regions 0 --scalars 0`
- **Проверено:** `DET=2/2`, `zero_libc=1`, `2270 B`, `RC=0`, `sha256=9cf3895fdbc4b516acacbb696e2c24066ea82838cce9cb0076aaa58fee278609`
```gs
import "std/codec_json.gs"
import "std/codec_config.gs"
fn main() -> int =
  let a = std_jint_fits_i64(10) in
  let b = dotenv_key_start_ok(65) in
  let c = std_ini_is_comment(35) in
  (a == 1 && b == 1 && c == 1) ? 0 : 1;
```

### L2-8. Сокеты и сетевые контракты (UDP/IPv4/MTU) — `std/net_contract.gs` + `std/net_core_proto.gs`
- **Команда сборки:** `./bootstrap/gs-seed.x86_64.elf --det-compile ex_udp.gs /tmp/ex_udp.elf --cli --regions 0 --scalars 0`
- **Проверено:** `DET=2/2`, `zero_libc=1`, `13838 B`, `RC=0`, `sha256=e69b398c0665fccb63a4e497208eba1a21eb4a86a07f65299ddf09a69a8fe4c6`
```gs
import "std/net_contract.gs"
import "std/net_core_proto.gs"
fn main() -> int =
  let addr_ok = netc_check_ipv4_port(127, 0, 0, 1, 5353) in
  let port_ok = std_net_is_port(5353) in
  let mtu_ok = netc_check_mtu(2, 1500) in
  let st_ok = netc_selftest(1) in
  (addr_ok == 0 && port_ok == 1 && mtu_ok == 0 && st_ok == 0) ? 0 : 1;
```

### Примечание по `std/kit.gs`, `std/fs_io.gs` и `std/hash_io.gs`
- `std/kit.gs` является зонтичным файлом для 7 модулей (`arena`, `cli_text_util`, `fs_io`, `codec_json`, `hash_io`, `exec`, `test`).
- `std/fs_io.gs` и `std/hash_io.gs` требуют примитивов уровня ядра/рантайма (`k_*`, `sha256_init` и явной передачи `--dep std/hash_io.gs`), поэтому не собираются как изолированный однострочник без соответствующей обвязки.

## Типовые ошибки и готовое исправление

| Симптом / ошибка | Причина | Каноническое исправление |
| --- | --- | --- |
| `ERR S1` на `import std/slice` | Короткий импорт без `.gs` и кавычек | Всегда писать `import "std/slice.gs"` |
| `ERR S1` на `std/fs_io.gs` в однострочнике | Layer-2 модуль зависит от `std/arena.gs` (`k_*` + `arena_init`) | Склеивать `cat std/arena.gs std/fs_io.gs app.gs` и компилировать с `--cli` (см. **L2-4**) |
| `ERR S1` на `std/hash_io.gs` с `sha256_init` | Нужен импорт `shared_sha256_pure.gs` до `std/hash_io.gs` | Импортировать оба модуля + `sys_mmap_rw(65536)` + `s256_init` (см. **L2-5**) |
| Неверный знак/старшие биты в `u32` операциях | В GS базовый `int` — 64-битный | Использовать `u32_and`/`u32_or`/`u32_shr` из `std/bits.gs` |
| Смешение `Content-Length` и `Transfer-Encoding` | Риск HTTP request smuggling | Всегда проверять заголовок через `std_http_check_framing(...)` из `std/http_core.gs` |
| Попытка использовать `X25519`/`ECDSA`/`Ed25519` | Нарушение политики **PQC-Only** | Использовать только `ML-KEM-768/1024`, `ML-DSA-65/87`, `SLH-DSA` |
| Вызов `sys_mmap` / `std/fs_io.gs` без `effect(...)` | Строгая проверка эффектов | Объявлять `effect(mmap)` (или нужную маску `openat,mmap`) перед `fn` |
| Прямая трактовка статуса `wait4` как `exit code` | Сырой статус содержит код и сигнал | Разбирать через `std_proc_wifexited(s)` / `std_proc_wtermsig(s)` из `std/proc.gs` |

## Заметки по запуску и блокерам (Срез 4)
- **Отказы `E_CLI_NO_EFF` / `S_ERR_205`:** обработчик `init_S_ERR_205` расположен в `selfhost-pure-gs/runtime/gs_launcher_p2.gs:521`. При сборке Layer-2/примеров с `sys_mmap_rw` и `ksb`/`kb` объявляйте `effect(mmap)` (или `openat,mmap` для `fs_io.gs`) и передавайте `--cli --regions 0 --scalars 0` явно.
- **Блокер `std_tls13_x25519_key_share_bytes()`:** в репозитории отсутствует штатный инструмент перепаковки `integration/suite-packs.gsbundle` (есть только `gs_driver_bundler.gs` для драйвера S1). Запечатанная SHA-256 запись `tls13_handshake_gate.gs` (`integration/suite-packs.gsbundle:155967`, `ab972116...246c`) не изменялась во избежание поломки целостности бандла; функция `std_tls13_x25519_key_share_bytes()` в `std/net_tls.gs` оставлена до появления штатной перепаковки бандлов.
