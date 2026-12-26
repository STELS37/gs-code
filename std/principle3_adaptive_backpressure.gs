// Principle 3: Unified Multi-Shard Adaptive Backpressure, 1,000-Agent Isolation & Replica Failover
// Pure-GS, zero-libc, zero dynamic allocation, deterministic scalar wire protocol.

fn ab_pressure_level(p95_us:int, p99_us:int, warn_us:int, crit_us:int, recovering:int) -> int =
  (p95_us < 0 || p99_us < 0 || warn_us <= 0 || crit_us <= warn_us || p99_us < p95_us) ? 101 :
  (recovering != 0 && recovering != 1) ? 101 :
  recovering == 1 ? 3 :
  (p95_us >= crit_us || p99_us >= (crit_us * 2)) ? 2 :
  (p95_us >= warn_us || p99_us >= (warn_us * 2)) ? 1 :
  0;

fn ab_eff_cap(base_cap:int, pressure:int) -> int =
  (base_cap <= 0 || pressure < 0 || pressure > 3) ? -1 :
  pressure == 3 ? 0 :
  pressure == 2 ? ((base_cap / 4) > 0 ? (base_cap / 4) : 1) :
  pressure == 1 ? ((base_cap / 2) > 0 ? (base_cap / 2) : 1) :
  base_cap;

fn ab_admit_prio(active:int, base_cap:int, pressure:int, prio:int) -> int =
  (active < 0 || base_cap <= 0 || pressure < 0 || pressure > 3 || (prio != 0 && prio != 1)) ? 101 :
  pressure == 3 ? 103 :
  active >= base_cap ? 104 :
  prio == 1 ? 1 :
  active >= ab_eff_cap(base_cap, pressure) ? 102 :
  1;

fn ab_can_rotate(wal_ok:int, recovering:int, pending:int, cur_epoch:int, exported:int, wal_recs:int, thresh:int) -> int =
  (wal_ok != 1 || recovering == 1 || pending != 0 || exported != cur_epoch || wal_recs < thresh) ? 105 : 1;

fn ms_shard_id(agent_id:int, num_shards:int) -> int =
  (agent_id < 0 || num_shards <= 0 || num_shards > 256) ? -1 :
  agent_id & (num_shards - 1);

fn ms_shard_health(p95_us:int, warn_us:int, crit_us:int, recovering:int, wal_ok:int) -> int =
  (p95_us < 0 || warn_us <= 0 || crit_us <= warn_us) ? 111 :
  (recovering != 0 && recovering != 1) ? 111 :
  (wal_ok != 0 && wal_ok != 1) ? 111 :
  (recovering == 1 || wal_ok != 1) ? 3 :
  p95_us >= crit_us ? 2 :
  p95_us >= warn_us ? 1 :
  0;

fn ms_shard_admit(active:int, shard_cap:int, health:int, prio:int) -> int =
  (active < 0 || shard_cap <= 0 || health < 0 || health > 3 || (prio != 0 && prio != 1)) ? 111 :
  health == 3 ? 113 :
  active >= shard_cap ? 114 :
  prio == 1 ? 1 :
  active >= ab_eff_cap(shard_cap, health) ? 112 :
  1;

fn ms_healthy_unaffected(other_health:int, healthy_health:int, healthy_active:int, healthy_cap:int) -> int =
  (other_health >= 2 && healthy_health == 0 && ms_shard_admit(healthy_active, healthy_cap, healthy_health, 0) == 1) ? 1 : 0;

// Replica quorum / split-brain protection gate:
//   1=QUORUM_OK, 121=BAD_INPUT, 122=SPLIT_BRAIN_BLOCKED, 123=NO_QUORUM
fn rf_quorum_ok(primary_ok:int, replica_ok:int, epoch_match:int) -> int =
  ((primary_ok != 0 && primary_ok != 1) || (replica_ok != 0 && replica_ok != 1) || (epoch_match != 0 && epoch_match != 1)) ? 121 :
  (primary_ok == 1 && replica_ok == 1 && epoch_match == 0) ? 122 :
  (primary_ok == 0 && replica_ok == 0) ? 123 :
  (primary_ok == 0 && replica_ok == 1 && epoch_match == 0) ? 122 :
  1;

// Deterministic replica failover routing when dead_shard drops or partitions.
fn rf_failover_target(agent_id:int, dead_shard:int, num_shards:int) -> int =
  (agent_id < 0 || dead_shard < 0 || num_shards <= 1 || num_shards > 256) ? -1 :
  let home = agent_id & (num_shards - 1) in
  home == dead_shard ? ((dead_shard + 1) & (num_shards - 1)) : home;

// WAL truncation strictly requires confirmed local export AND synced replica epoch.
//   1=TRUNCATE_ALLOW, 105=LOCAL_NOT_READY, 124=UNSYNCED_REPLICA
fn rf_can_truncate_wal(wal_ok:int, recovering:int, pending:int, cur_epoch:int, exported:int, replica_epoch:int, wal_recs:int, thresh:int) -> int =
  ab_can_rotate(wal_ok, recovering, pending, cur_epoch, exported, wal_recs, thresh) != 1 ? 105 :
  replica_epoch != cur_epoch ? 124 :
  1;

// 28-check deterministic self-test (returns 0 iff 28/28 PASS).
fn rf_self_test() -> int =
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
    (ms_shard_id(0, 16) == 0 && ms_shard_id(999, 16) == 7 ? 1 : 0) +
    (ms_shard_health(300, 2000, 5000, 0, 1) == 0 && ms_shard_health(6000, 2000, 5000, 0, 1) == 2 ? 1 : 0) +
    (ms_shard_health(100, 2000, 5000, 1, 1) == 3 && ms_shard_health(100, 2000, 5000, 0, 0) == 3 ? 1 : 0) +
    (ms_shard_admit(16, 64, 2, 0) == 112 && ms_shard_admit(32, 64, 2, 1) == 1 && ms_shard_admit(0, 64, 3, 1) == 113 ? 1 : 0) +
    (ms_healthy_unaffected(2, 0, 48, 64) == 1 && ms_healthy_unaffected(3, 0, 60, 64) == 1 ? 1 : 0) +
    (rf_quorum_ok(1, 1, 1) == 1 ? 1 : 0) +
    (rf_quorum_ok(0, 1, 1) == 1 ? 1 : 0) +
    (rf_quorum_ok(1, 1, 0) == 122 ? 1 : 0) +
    (rf_quorum_ok(0, 1, 0) == 122 ? 1 : 0) +
    (rf_quorum_ok(0, 0, 1) == 123 ? 1 : 0) +
    (rf_failover_target(5, 5, 16) == 6 && rf_failover_target(4, 5, 16) == 4 && rf_failover_target(15, 15, 16) == 0 ? 1 : 0) +
    (rf_can_truncate_wal(1, 0, 0, 2, 2, 2, 16, 8) == 1 ? 1 : 0) +
    (rf_can_truncate_wal(1, 0, 0, 2, 2, 1, 16, 8) == 124 ? 1 : 0) +
    (rf_can_truncate_wal(1, 0, 1, 2, 2, 2, 16, 8) == 105 ? 1 : 0) in
  ok == 28 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 int64 args via binary stdin, 1 int64 result via stdout).
//   op=99: 28/28 self-test (returns 0 on PASS)
//   op=1..8: preserved from prior multi-shard adaptive backpressure interface
//   op=9:  rf_quorum_ok       (a=primary_ok, b=replica_ok, c=epoch_match)
//   op=10: rf_failover_target (a=agent_id, b=dead_shard, c=num_shards)
//   op=11: rf_can_truncate    (a=(wal_recs<<8)+thresh, b=(cur_epoch<<12)+exported, c=(replica_epoch<<12)+(pending<<2)+(wal_ok<<1)+rec)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? rf_self_test() :
  op == 1 ? ab_pressure_level(a, b, (c >> 17) & 32767, (c >> 1) & 65535, c & 1) :
  op == 2 ? ab_eff_cap(a, b) :
  op == 3 ? ab_admit_prio(a, b, (c >> 1) & 7, c & 1) :
  op == 4 ? ab_can_rotate((c & 2) != 0 ? 1 : 0, c & 1, (c >> 12) & 4095, (b >> 12) & 4095, b & 4095, a, (c >> 2) & 1023) :
  op == 5 ? ms_shard_id(a, b) :
  op == 6 ? ms_shard_health(a, b, (c >> 2) & 65535, (c >> 1) & 1, c & 1) :
  op == 7 ? ms_shard_admit(a, b, (c >> 1) & 7, c & 1) :
  op == 8 ? ms_healthy_unaffected((c >> 2) & 7, c & 3, a, b) :
  op == 9 ? rf_quorum_ok(a, b, c) :
  op == 10 ? rf_failover_target(a, b, c) :
  op == 11 ? rf_can_truncate_wal((c & 2) != 0 ? 1 : 0, c & 1, (c >> 2) & 1023, (b >> 12) & 4095, b & 4095, (c >> 12) & 4095, (a >> 8) & 65535, a & 255) :
  121;
