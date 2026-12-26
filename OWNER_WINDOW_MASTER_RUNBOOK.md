# Единый мастер-ранбук окна владельца (GS Core v2)

Единый документ поэтапного cutover и отката `<1 с` для `de3` и `de2` без простоя fenced-сервисов.

## 0. Предусловия и зависимости
- **Seed и бинарник на `de2`**: `/usr/local/bin/gs` пока отсутствует (`gs_bin=0`), на `de2` требуется доставка скомпилированного `gs` / seed и проверенных zero-libc артефактов (переносимость 6 модулей `de3 -> de2` уже подтверждена прогоном `3000/3000`, `p50=0.306 ms`, `FD_DELTA=0`).
- **Planet drop-in и `de2` mail**: не затрагивать работающие fenced-контейнеры БД/почты/финансов и `globalsystem-mail-de2-mx1-*` до прохождения pre-flight.
- **Общий pre-flight**: прогнать `tools/gs-fleet-watchdog/fleet_cutover_preflight.gs` (допускаются только `rc=0` или `rc=1`; при `rc=20..23` стоп).
- **Каталог артефактов**: `tools/gs-fleet-watchdog/CUTOVER_MANIFEST.md`, `integration/fleet-sidecars/ALL5_CUTOVER_CHECKLIST.md`.

## 1. Порядок cutover
1. **Фон мониторинга (`de3`, `de2`)**: установить `tools/gs-fleet-watchdog/gs-fleet-watchdog.service` и `tools/gs-fleet-watchdog/gs-fleet-watchdog.timer`, выполнить `systemctl daemon-reload && systemctl enable --now gs-fleet-watchdog.timer` (5s -> 30s, откат при `rc>=10`).
2. **`gsd.service` (`de3`)**: следовать `tools/gs-swarm-daemon/OWNER_WINDOW_RUNBOOK.md`, юнит `tools/gs-swarm-daemon/systemd/gsd.service`. Окно наблюдения 10 мин под watchdog.
3. **`gssr-worker.service` (`de3`)**: следовать `tools/gs-compute-worker/OWNER_WINDOW_RUNBOOK.md`, юнит `tools/gs-compute-worker/systemd/gssr-worker.service`. Окно наблюдения 10 мин.
4. **Pure-VPN (4.4)**: следовать `integration/contour4-vpn-transport/STAGE3_CUTOVER_PACKET.md`. Проверить связность и отсутствие утечек до перехода к сайдкарам.
5. **All-5 fleet sidecars (`de3`, `de2`)**:
   - `order-worker` (`de3`): `integration/aicloud-sidecars/gs-order-worker-sidecar.service` (`integration/aicloud-sidecars/BLUEGREEN_CUTOVER.md`)
   - `earnings.router` (`de3`): `integration/aicloud-sidecars/gs-earnings-router-sidecar.service`
   - `clone-manager` (`de2`): `integration/fleet-sidecars/gs-clone-manager-sidecar.service` (`integration/fleet-sidecars/BLUEGREEN_CUTOVER.md`)
   - `gs-mail-mx2` (`de3`): `integration/fleet-sidecars/gs-mail-mx2-sidecar.service`
   - `mcp-webagents` (`de3`, `de2`): `tools/gs-mcp-runtime/mcp-webagents-afunix.service` (`tools/gs-mcp-runtime/mcp_afunix_server.gs`)

## 2. Атомарный откат (`<1 с`)
- Триггер: любой выход watchdog `rc>=10` (`10`=WAL/fenced/auth, `11`=stall/quota/freeze/disk/tls, `12`=RSS/retry/cap/backup/queue, `13`=FD, `14`=lat3).
- Действие: вернуть предыдущий симлинк юнита / флаг запуска `exec` без перезапуска БД, почтовых, финансовых контейнеров и `globalsystem-ai-cloud-release-train-runner.service`.
- Повторная проверка: убедиться в восстановлении исходного статуса сервиса и отсутствии роста FD.

## 3. Проверенные юниты (dry-run `systemd-analyze verify`)
- `gsd.service`, `gssr-worker.service`, `mcp-webagents-afunix.service`
- `gs-fleet-watchdog.service`, `gs-fleet-watchdog.timer`
- `gs-order-worker-sidecar.service`, `gs-earnings-router-sidecar.service`
- `gs-clone-manager-sidecar.service`, `gs-mail-mx2-sidecar.service`
