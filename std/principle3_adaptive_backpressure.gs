// Principle 3: Unified Multi-Shard Adaptive Backpressure, Priority Admission & 1,000-Agent Isolation
// Pure-GS, zero-libc, zero dynamic allocation, deterministic scalar wire protocol.

// Pressure level from live tail latency:
//   0=NORMAL, 1=ELEVATED, 2=CRITICAL, 3=RECOVERY, 101=BAD_INPUT
fn ab_pressure_level(p95_us:int, p99_us:int, warn_us:int, crit_us:int, recovering:int) -> int =
  (p95_us < 0 || p99_us < 0 || warn_us <= 0 || crit_us <= warn_us || p99_us < p95_us) ? 101 :
  (recovering != 0 && recovering != 1) ? 101 :
  recovering == 1 ? 3 :
  (p95_us >= crit_us || p99_us >= (crit_us * 2)) ? 2 :
  (p95_us >= warn_us || p99_us >= (warn_us * 2)) ? 1 :
  0;

// Adaptive effective concurrency cap for bulk traffic (zero-allocation integer math).
fn ab_eff_cap(base_cap:int, pressure:int) -> int =
  (base_cap <= 0 || pressure < 0 || pressure > 3) ? -1 :
  pressure == 3 ? 0 :
  pressure == 2 ? ((base_cap / 4) > 0 ? (base_cap / 4) : 1) :
  pressure == 1 ? ((base_cap / 2) > 0 ? (base_cap / 2) : 1) :
  base_cap;

// Priority-aware admission gate:
//   prio=0: bulk/background edit (throttled first under pressure)
//   prio=1: priority contract-bump / revalidation ack (protected up to hard base_cap)
// Returns: 1=ALLOW, 101=BAD_INPUT, 102=THROTTLED_BULK, 103=SHED_RECOVERY, 104=HARD_CAP
fn ab_admit_prio(active:int, base_cap:int, pressure:int, prio:int) -> int =
  (active < 0 || base_cap <= 0 || pressure < 0 || pressure > 3 || (prio != 0 && prio != 1)) ? 101 :
  pressure == 3 ? 103 :
  active >= base_cap ? 104 :
  prio == 1 ? 1 :
  active >= ab_eff_cap(base_cap, pressure) ? 102 :
  1;

// Strictly gated WAL rotation helper matching Principle 3 invariants.
fn ab_can_rotate(wal_ok:int, recovering:int, pending:int, cur_epoch:int, exported:int, wal_recs:int, thresh:int) -> int =
  (wal_ok != 1 || recovering == 1 || pending != 0 || exported != cur_epoch || wal_recs < thresh) ? 105 : 1;

// Multi-shard deterministic routing (power-of-two num_shards in 1..256).
fn ms_shard_id(agent_id:int, num_shards:int) -> int =
  (agent_id < 0 || num_shards <= 0 || num_shards > 256) ? -1 :
  agent_id & (num_shards - 1);

// Per-shard health classifier (0=HEALTHY, 1=WARN, 2=CRIT, 3=ISOLATED_RECOVERY, 111=BAD_INPUT).
fn ms_shard_health(p95_us:int, warn_us:int, crit_us:int, recovering:int, wal_ok:int) -> int =
  (p95_us < 0 || warn_us <= 0 || crit_us <= warn_us) ? 111 :
  (recovering != 0 && recovering != 1) ? 111 :
  (wal_ok != 0 && wal_ok != 1) ? 111 :
  (recovering == 1 || wal_ok != 1) ? 3 :
  p95_us >= crit_us ? 2 :
  p95_us >= warn_us ? 1 :
  0;

// Isolated per-shard admission gate (degraded shard never blocks healthy shards).
// Returns: 1=ALLOW, 111=BAD_INPUT, 112=SHARD_THROTTLED_BULK, 113=SHARD_ISOLATED_RECOVERY, 114=SHARD_HARD_CAP
fn ms_shard_admit(active:int, shard_cap:int, health:int, prio:int) -> int =
  (active < 0 || shard_cap <= 0 || health < 0 || health > 3 || (prio != 0 && prio != 1)) ? 111 :
  health == 3 ? 113 :
  active >= shard_cap ? 114 :
  prio == 1 ? 1 :
  active >= ab_eff_cap(shard_cap, health) ? 112 :
  1;

// Verifies healthy shard continues serving at full cap while another shard is degraded/isolated.
fn ms_healthy_unaffected(other_health:int, healthy_health:int, healthy_active:int, healthy_cap:int) -> int =
  (other_health >= 2 && healthy_health == 0 && ms_shard_admit(healthy_active, healthy_cap, healthy_health, 0) == 1) ? 1 : 0;

// 24-check deterministic self-test (returns 0 iff 24/24 PASS).
fn ms_self_test() -> int =
  let ok =
    (ab_pressure_level(400, 700, 2000, 5000, 0) == 0 ? 1 : 0) +
    (ab_pressure_level(2100, 2500, 2000, 5000, 0) == 1 ? 1 : 0) +
    (ab_pressure_level(5000, 6000, 2000, 5000, 0) == 2 ? 1 : 0) +
    (ab_pressure_level(100, 200, 2000, 5000, 1) == 3 ? 1 : 0) +
    (ab_pressure_level(900, 400, 2000, 5000, 0) == 101 ? 1 : 0) +
    (ab_eff_cap(64, 0) == 64 && ab_eff_cap(64, 1) == 32 && ab_eff_cap(64, 2) == 16 && ab_eff_cap(64, 3) == 0 ? 1 : 0) +
    (ab_admit_prio(48, 64, 0, 0) == 1 ? 1 : 0) +
    (ab_admit_prio(32, 64, 1, 0) == 102 ? 1 : 0) +
    (ab_admit_prio(32, 64, 1, 1) == 1 ? 1 : 0) +
    (ab_admit_prio(16, 64, 2, 0) == 102 ? 1 : 0) +
    (ab_admit_prio(48, 64, 2, 1) == 1 ? 1 : 0) +
    (ab_admit_prio(64, 64, 0, 1) == 104 ? 1 : 0) +
    (ab_admit_prio(0, 64, 3, 1) == 103 ? 1 : 0) +
    (ab_can_rotate(1, 0, 0, 2, 2, 16, 8) == 1 && ab_can_rotate(1, 0, 1, 2, 2, 16, 8) == 105 ? 1 : 0) +
    (ms_shard_id(0, 16) == 0 && ms_shard_id(999, 16) == 7 && ms_shard_id(-1, 16) == -1 ? 1 : 0) +
    (ms_shard_health(300, 2000, 5000, 0, 1) == 0 ? 1 : 0) +
    (ms_shard_health(2500, 2000, 5000, 0, 1) == 1 ? 1 : 0) +
    (ms_shard_health(6000, 2000, 5000, 0, 1) == 2 ? 1 : 0) +
    (ms_shard_health(100, 2000, 5000, 1, 1) == 3 ? 1 : 0) +
    (ms_shard_health(100, 2000, 5000, 0, 0) == 3 ? 1 : 0) +
    (ms_shard_admit(16, 64, 2, 0) == 112 ? 1 : 0) +
    (ms_shard_admit(32, 64, 2, 1) == 1 ? 1 : 0) +
    (ms_shard_admit(0, 64, 3, 1) == 113 ? 1 : 0) +
    (ms_healthy_unaffected(2, 0, 48, 64) == 1 && ms_healthy_unaffected(3, 0, 60, 64) == 1 ? 1 : 0) in
  ok == 24 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 int64 args via binary stdin, 1 int64 result via stdout).
//   op=99: 24/24 self-test (returns 0 on PASS)
//   op=1:  pressure_level     (a=p95_us, b=p99_us, c=(warn<<17)+(crit<<1)+rec)
//   op=2:  eff_cap            (a=base_cap, b=pressure)
//   op=3:  admit_prio         (a=active, b=base_cap, c=(pressure<<1)+prio)
//   op=4:  can_rotate         (a=wal_recs, b=(cur_epoch<<12)+exported, c=(pending<<12)+(thresh<<2)+(wal_ok<<1)+rec)
//   op=5:  ms_shard_id        (a=agent_id, b=num_shards)
//   op=6:  ms_shard_health    (a=p95_us, b=warn_us, c=(crit_us<<2)+(rec<<1)+wal_ok)
//   op=7:  ms_shard_admit     (a=active, b=shard_cap, c=(health<<1)+prio)
//   op=8:  ms_healthy_unaff   (a=healthy_active, b=healthy_cap, c=(other_health<<2)+healthy_health)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? ms_self_test() :
  op == 1 ? ab_pressure_level(a, b, (c >> 17) & 32767, (c >> 1) & 65535, c & 1) :
  op == 2 ? ab_eff_cap(a, b) :
  op == 3 ? ab_admit_prio(a, b, (c >> 1) & 7, c & 1) :
  op == 4 ? ab_can_rotate((c & 2) != 0 ? 1 : 0, c & 1, (c >> 12) & 4095, (b >> 12) & 4095, b & 4095, a, (c >> 2) & 1023) :
  op == 5 ? ms_shard_id(a, b) :
  op == 6 ? ms_shard_health(a, b, (c >> 2) & 65535, (c >> 1) & 1, c & 1) :
  op == 7 ? ms_shard_admit(a, b, (c >> 1) & 7, c & 1) :
  op == 8 ? ms_healthy_unaffected((c >> 2) & 7, c & 3, a, b) :
  111;
