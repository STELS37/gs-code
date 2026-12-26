// Principle 3: Adaptive Backpressure & Priority Admission Over Unified Control Loop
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

// 20-check deterministic self-test (returns 0 iff 20/20 PASS).
fn ab_self_test() -> int =
  let ok =
    (ab_pressure_level(400, 700, 2000, 5000, 0) == 0 ? 1 : 0) +
    (ab_pressure_level(2100, 2500, 2000, 5000, 0) == 1 ? 1 : 0) +
    (ab_pressure_level(1200, 4100, 2000, 5000, 0) == 1 ? 1 : 0) +
    (ab_pressure_level(5000, 6000, 2000, 5000, 0) == 2 ? 1 : 0) +
    (ab_pressure_level(2500, 10500, 2000, 5000, 0) == 2 ? 1 : 0) +
    (ab_pressure_level(100, 200, 2000, 5000, 1) == 3 ? 1 : 0) +
    (ab_pressure_level(900, 400, 2000, 5000, 0) == 101 ? 1 : 0) +
    (ab_eff_cap(64, 0) == 64 ? 1 : 0) +
    (ab_eff_cap(64, 1) == 32 ? 1 : 0) +
    (ab_eff_cap(64, 2) == 16 ? 1 : 0) +
    (ab_eff_cap(64, 3) == 0 ? 1 : 0) +
    (ab_eff_cap(2, 2) == 1 ? 1 : 0) +
    (ab_admit_prio(48, 64, 0, 0) == 1 ? 1 : 0) +
    (ab_admit_prio(32, 64, 1, 0) == 102 ? 1 : 0) +
    (ab_admit_prio(32, 64, 1, 1) == 1 ? 1 : 0) +
    (ab_admit_prio(16, 64, 2, 0) == 102 ? 1 : 0) +
    (ab_admit_prio(48, 64, 2, 1) == 1 ? 1 : 0) +
    (ab_admit_prio(64, 64, 0, 1) == 104 ? 1 : 0) +
    (ab_admit_prio(0, 64, 3, 1) == 103 ? 1 : 0) +
    (ab_can_rotate(1, 0, 0, 2, 2, 16, 8) == 1 && ab_can_rotate(1, 0, 1, 2, 2, 16, 8) == 105 && ab_can_rotate(1, 0, 0, 2, 1, 16, 8) == 105 ? 1 : 0) in
  ok == 20 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 int64 args via binary stdin, 1 int64 result via stdout).
//   op=99: 20/20 self-test (returns 0 on PASS)
//   op=1:  pressure_level (a=p95_us, b=p99_us, c=(warn<<16)+(crit<<1)+rec)
//          Note: keep warn/crit in c=(warn<<17)+(crit<<1)+rec -> safer: warn<=32767, crit<=65535
//   op=2:  eff_cap        (a=base_cap, b=pressure)
//   op=3:  admit_prio     (a=active, b=base_cap, c=(pressure<<1)+prio)
//   op=4:  can_rotate     (a=wal_recs, b=(cur_epoch<<12)+exported, c=(pending<<12)+(thresh<<2)+(wal_ok<<1)+rec)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? ab_self_test() :
  op == 1 ? ab_pressure_level(a, b, (c >> 17) & 32767, (c >> 1) & 65535, c & 1) :
  op == 2 ? ab_eff_cap(a, b) :
  op == 3 ? ab_admit_prio(a, b, (c >> 1) & 7, c & 1) :
  op == 4 ? ab_can_rotate((c & 2) != 0 ? 1 : 0, c & 1, (c >> 12) & 4095, (b >> 12) & 4095, b & 4095, a, (c >> 2) & 1023) :
  101;
