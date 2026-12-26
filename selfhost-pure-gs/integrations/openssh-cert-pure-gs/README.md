# Pure-GS Zero-Libc OpenSSH Certificate Wire Format Guard (`openssh-cert-pure-gs`)

Автономная детерминированная Pure-GS zero-libc подсистема строгого парсера и security-верификатора OpenSSH бинарного формата сертификатов (`ssh-ed25519-cert-v01@openssh.com` и `ecdsa-sha2-nistp256-cert-v01@openssh.com`) под `selfhost-pure-gs/integrations/openssh-cert-pure-gs/` (не изменяет `std/` и не дублирует `ssh2-sftp-pure-gs/`).

## Состав
- `openssh_cert_pure_gs_gate.gs` — исходный код на строгом linear Pure-GS (`s:ints`, только `iterate(...)`, без рекурсии и повторного использования linear bindings, без знаковых `i32`-сдвигов с битом 31).
- `openssh_cert_pure_gs_gate.elf` — детерминированный статический ELF64 без libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — контрольные суммы всех файлов каталога.

## Проверяемые инварианты (42/42)
- **Валидные сертификаты (1–10):** `ssh-ed25519-cert-v01@openssh.com` (user/host), `ecdsa-sha2-nistp256-cert-v01@openssh.com` (user/host), `force-command`, `source-address`, несколько principals (2 и 16), extensions, комбинация `force-command` + `source-address`.
- **Защита от downgrade и усечения (11–14):** отклонение legacy `ssh-rsa-cert-v01` / `ssh-dss-cert-v01`, неизвестных алгоритмов и усечённой строки алгоритма.
- **Границы nonce и ключа (15–20):** `16 <= nonce_len <= 64`, точная длина Ed25519 ключа (`32` B), точная кривая `nistp256` и несжатая точка `Q` (`65` B, префикс `0x04`).
- **Тип сертификата, `key_id`, `valid_principals` (21–28):** allowlist `1=user`/`2=host`, запрет control bytes (`<0x20` и `0x7F`), обязательный непустой список `valid_principals` (`1..16`).
- **Окно валидности `uint64` (29–31):** побайтовое беззнаковое сравнение `valid_after <= now < valid_before` без бита 31 и переполнения.
- **Fail-closed критические опции, расширения, `reserved`, подписи и trailing bytes (32–42):** отказ на неизвестных critical options, проверка границ `force-command`/`source-address`, контроль `extensions`, запрет непустого `reserved`, обязательные `signature_key`/`signature`, точный конец буфера.

## Команда сборки
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/openssh-cert-pure-gs/openssh_cert_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/openssh-cert-pure-gs/openssh_cert_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Результаты верификации
- **ELF64:** `38826` B, SHA-256 `0cec4e3e842b70f1468a5c9a5dbf821a1a3e39dffdb06bec442ee830fdc6e034`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- **Изолированный запуск (`env -i PATH=""`):** `SUMMARY=(1, 42, 42, 0, 1, 1, 1, 1397967683)`, `FAILS=[]` (`42/42 PASS`).
- **2-run SHA-256 parity:** `62d01493b85079a1fa7480e78d11f74ed2439b65eb77fb4d01304d30c6336e26` (`PARITY=true`).
