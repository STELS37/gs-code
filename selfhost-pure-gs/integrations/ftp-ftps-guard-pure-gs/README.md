# Pure-GS Zero-Libc FTP/FTPS Bounce & TLS Policy Guard (`ftp-ftps-guard-pure-gs`)

Автономная детерминированная Pure-GS zero-libc подсистема парсера и security-верификатора протокола RFC 959 / RFC 2428 / RFC 4217 FTP/FTPS (`selfhost-pure-gs/integrations/ftp-ftps-guard-pure-gs/`).

## Состав
- `ftp_ftps_guard_pure_gs_gate.gs` — исходный код на строгом linear Pure-GS (`s:ints`, только `iterate(...)`, без рекурсии и без повторного использования linear bindings, без изменений `std/`).
- `ftp_ftps_guard_pure_gs_gate.elf` — детерминированный статический ELF64 без libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — контрольные суммы всех файлов каталога.

## Проверяемые инварианты (42/42)
- **Command verb allowlist (1–14):** `USER`, `PASS`, `AUTH`, `PBSZ`, `PROT`, `PASV`, `EPSV`, `PORT`, `EPRT`, `PWD`, `LIST`, `RETR`, `STOR`, `QUIT`.
- **Framing & injection guards (15–19):** отклонение неразрешённых глаголов (`SITE`, `NOOP`), bare LF, встроенного CRLF и NUL-байтов.
- **Reply framing (20–24):** single-line (`NNN `) и multi-line (`NNN-...NNN `) коды `100..599`, отклонение `099`, `600`, расхождения кодов multi-line ответа.
- **PORT/EPRT & PASV/EPSV bounce/SSRF guard (25–36):** проверка границ порта (`1024..65535`), совпадения с peer IP, блокировка loopback/RFC1918/`0/8`/`169.254/16`/`>=224`.
- **Strict FTPS state machine (37–42):** обязательная последовательность `AUTH TLS` → `PBSZ 0` → `PROT P` до `USER`/`PASS`; отклонение `PBSZ 1`, `PROT C`, `AUTH SSL`.

## Команда сборки
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ftp-ftps-guard-pure-gs/ftp_ftps_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ftp-ftps-guard-pure-gs/ftp_ftps_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Результаты верификации
- **ELF64:** `30378` B, SHA-256 `9881bdb4633b4a8746fb0ab6753ef01b292e1760ea62d3af4695560fd7bf468f`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`.
- **Изолированный запуск (`env -i PATH=""`):** `SUMMARY=(1, 42, 42, 0, 1, 1, 1, 1179926599)`, `FAILS=[]` (`42/42 PASS`).
- **2-run SHA-256 parity:** `18f07a86c634f497dc097c8330c9e05582c4fa5fc2fecee6509389358767bc28` (`PARITY=true`).
