# GSSR0001 Owner-Window Cutover & Rollback Runbook (de3 -> de2)

Stage 3.2 rollout guide for the stateless pure-GS zero-libc compute worker (`gssr_lru_dispatch`) offloaded from `de3` to `de2`.

## 1. Pre-flight Checks
- Verify both nodes run Debian 13 `amd64` (`uname -r`: `de3` `6.12.117+deb13-amd64`, `de2` `6.12.121+deb13-amd64`) and `systemd` 257 is active on `de2`.
- Confirm `tools/gs-compute-worker/gssr_lru_dispatch.gs` passes deterministic build (`DET=2/2`, `INTERP=0`, `DYNAMIC=0`) on `de3` using `bootstrap/gs-seed.x86_64.elf`.
- Confirm `tools/gs-compute-worker/systemd/gssr-worker.service` passes `systemd-analyze verify` on `de2` with no errors.
- Do not rely on `de2`'s older pinned `gs-seed.x86_64.elf` (schema21d); always deliver the `de3`-built binary.
- Ensure no fenced containers or unrelated services are stopped or restarted.

## 2. Atomic Install (from de3-built binary)
1. Stage the verified binary on `de2` in a temporary directory and verify its SHA-256 matches the `de3` build output.
2. Execute the zero-libc self-test directly on `de2`: `env -i PATH="" /tmp/<stage>/gssr_lru_dispatch` (expect exit code `0`).
3. Atomically install into the unit target path:
   - `install -d -m 0750 /usr/local/libexec/gs/gssr-worker`
   - `install -m 0755 /tmp/<stage>/gssr_lru_dispatch /usr/local/libexec/gs/gssr-worker/gssr_lru_dispatch.new`
   - `mv -f /usr/local/libexec/gs/gssr-worker/gssr_lru_dispatch.new /usr/local/libexec/gs/gssr-worker/gssr_lru_dispatch`
4. Install `tools/gs-compute-worker/systemd/gssr-worker.service` to `/etc/systemd/system/gssr-worker.service` and run `systemctl daemon-reload`.

## 3. Canary Validation
1. Start the unit (`systemctl enable --now gssr-worker.service`) and confirm `ActiveState=active`, `Nice=10`, and bounded RSS (`MemoryMax=512M`).
2. Route a 5,000-task mixed canary batch over the persistent `AF_UNIX` socket and confirm:
   - `P0_LOST=0`, `P0_DUP=0`
   - `STALE_DIGEST_REJECT=100%`, `OVERSIZED_REJECT=100%`
   - `FD_DELTA=0`
   - `p95 < 1 ms`
3. Verify automatic local `de3` failover triggers cleanly when the socket is temporarily unavailable and recovers on reconnect.

## 4. Verified Baseline Benchmarks (de2 Linux 6.12.121+deb13-amd64)
- Single-worker persistent `AF_UNIX` (5,000 tasks, 2 disconnect windows):
  - `P50=0.039 ms`, `P95=0.070 ms`, `P0_LOST=0`, `P0_DUP=0` (715/715)
  - `STALE_DIGEST_REJECT=10/10`, `OVERSIZED_REJECT=5/5`, `GCRA_SHED=3626`
  - `LOCAL_FAILOVER=700`, `RECOVERED_REMOTE=504`, `FD_DELTA=0`, `RSS_KB=18292` (`+396 KB`)
- Multi-worker parallel fanout stress (4 workers, 8 concurrent clients, 10,000 tasks, 2 overlapping dual-worker outage cycles):
  - `P50=0.659 ms`, `P95=2.574 ms`, `P99=5.069 ms`
  - `P0_LOST=0`, `P0_DUP=0` (2,000/2,000), `REROUTED_HEALTHY=240`, `LOCAL_FAILOVER=232`, `CONNECTS=39`
  - `STALE_REJECT=20/20`, `OVERSIZED_REJECT=10/10`, `GCRA_SHED=6701`
  - `CAS_HIT=368`, `CAS_MISS=2669`, `CAS_EVICTIONS=1645`
  - `FD_DELTA=0`, `RSS_KB=21304` (`+2424 KB`, well under `MemoryMax=512M`)

## 5. Rollback (<1s)
1. Flip the `de3` dispatch route back to local `de3` execution (instant, zero task loss).
2. Run `systemctl disable --now gssr-worker.service` on `de2`.
3. Optionally restore the previous binary via atomic `mv -f` from the retained backup or remove `/usr/local/libexec/gs/gssr-worker/gssr_lru_dispatch`.
4. Confirm `de3` local queue depth drains normally with `P0_LOST=0`.
