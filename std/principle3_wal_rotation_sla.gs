// Principle 3: Automatic WAL Rotation After Confirmed Snapshot Export & Tail-Latency SLA Gate
// Pure-GS, zero-libc, zero dynamic allocation, deterministic scalar wire protocol.

fn wr_norm31(v:int) -> int =
  v & 2147483647;

fn wr_mix(a:int, b:int) -> int =
  let m = wr_norm31((a * 65599) + b + 17) in
  m == 0 ? 1 : m;

// Chained 31-bit checkpoint anchor checksum written atomically before WAL truncation.
fn wr_ckpt_csum(gen:int, epoch:int, exported:int, pending:int, tail_us:int, prev_h:int) -> int =
  let h0 = prev_h == 0 ? 334214459 : prev_h in
  let h1 = wr_mix(h0, gen) in
  let h2 = wr_mix(h1, epoch) in
  let h3 = wr_mix(h2, exported) in
  let h4 = wr_mix(h3, pending) in
  wr_mix(h4, tail_us);

// Fail-closed WAL rotation/truncation gate.
//   1  = ROTATE_ALLOW (wal_ok, not recovering, pending==0, exported==cur_epoch, wal_records>=thresh)
//   91 = BAD_INPUT
//   92 = ROTATE_BLOCKED_RECOVERY
//   93 = ROTATE_BLOCKED_DIRTY
//   94 = ROTATE_BLOCKED_UNEXPORTED
//   95 = ROTATE_NOT_DUE
//   96 = INVARIANT_EPOCH_ORDER
fn wr_can_rotate(wal_ok:int, recovering:int, pending:int, cur_epoch:int, exported:int, wal_records:int, thresh:int) -> int =
  (wal_ok != 0 && wal_ok != 1) ? 91 :
  (recovering != 0 && recovering != 1) ? 91 :
  (pending < 0 || cur_epoch <= 0 || exported < 0 || wal_records < 0 || thresh <= 0) ? 91 :
  exported > cur_epoch ? 96 :
  (wal_ok != 1 || recovering == 1) ? 92 :
  pending != 0 ? 93 :
  exported < cur_epoch ? 94 :
  wal_records < thresh ? 95 :
  1;

// Fail-closed tail-latency SLA check (1=OK, 91=BAD_INPUT, 97=P95_BREACH, 98=P99_BREACH).
fn wr_sla_check(p95_us:int, p99_us:int, p95_lim:int, p99_lim:int) -> int =
  (p95_us < 0 || p99_us < 0 || p95_lim <= 0 || p99_lim <= 0 || p99_us < p95_us) ? 91 :
  p95_us > p95_lim ? 97 :
  p99_us > p99_lim ? 98 :
  1;

// Zero-allocation fixed latency histogram bucket (0..7).
fn wr_bucket(lat_us:int) -> int =
  lat_us < 0 ? 91 :
  lat_us < 100 ? 0 :
  lat_us < 250 ? 1 :
  lat_us < 500 ? 2 :
  lat_us < 1000 ? 3 :
  lat_us < 2000 ? 4 :
  lat_us < 5000 ? 5 :
  lat_us < 10000 ? 6 :
  7;

// 18-check deterministic self-test (returns 0 iff 18/18 PASS).
fn wr_self_test() -> int =
  let h1 = wr_ckpt_csum(1, 2, 2, 0, 420, 334214459) in
  let h2 = wr_ckpt_csum(2, 3, 3, 0, 510, h1) in
  let ok =
    (wr_can_rotate(1, 0, 0, 2, 2, 16, 8) == 1 ? 1 : 0) +
    (wr_can_rotate(1, 0, 4, 2, 2, 16, 8) == 93 ? 1 : 0) +
    (wr_can_rotate(1, 0, 0, 2, 1, 16, 8) == 94 ? 1 : 0) +
    (wr_can_rotate(1, 0, 0, 2, 2, 5, 8) == 95 ? 1 : 0) +
    (wr_can_rotate(1, 1, 0, 2, 2, 16, 8) == 92 ? 1 : 0) +
    (wr_can_rotate(0, 0, 0, 2, 2, 16, 8) == 92 ? 1 : 0) +
    (wr_can_rotate(1, 0, 0, 1, 2, 16, 8) == 96 ? 1 : 0) +
    (wr_can_rotate(1, 0, -1, 2, 2, 16, 8) == 91 ? 1 : 0) +
    (wr_sla_check(400, 900, 2000, 5000) == 1 ? 1 : 0) +
    (wr_sla_check(2500, 3000, 2000, 5000) == 97 ? 1 : 0) +
    (wr_sla_check(1500, 6000, 2000, 5000) == 98 ? 1 : 0) +
    (wr_sla_check(900, 400, 2000, 5000) == 91 ? 1 : 0) +
    (wr_bucket(50) == 0 && wr_bucket(150) == 1 && wr_bucket(300) == 2 ? 1 : 0) +
    (wr_bucket(700) == 3 && wr_bucket(1500) == 4 && wr_bucket(3500) == 5 ? 1 : 0) +
    (wr_bucket(8000) == 6 && wr_bucket(15000) == 7 ? 1 : 0) +
    (wr_bucket(-1) == 91 ? 1 : 0) +
    (h1 > 0 && h2 > 0 ? 1 : 0) +
    (h1 != h2 ? 1 : 0) in
  ok == 18 ? 0 : (100 + ok);

// Scalar CLI dispatch (4 int64 args via binary stdin, 1 int64 result via stdout).
//   op=99: 18/18 self-test (returns 0 on PASS)
//   op=1:  can_rotate (a=wal_records, b=(cur_epoch<<12)+exported, c=(pending<<12)+(thresh<<2)+(wal_ok<<1)+rec)
//   op=2:  ckpt_csum  (a=(gen<<16)+(epoch<<8)+exported, b=(pending<<16)+tail_us, c=prev_h)
//   op=3:  sla_check  (a=p95_us, b=p99_us, c=(p95_lim<<16)+p99_lim)
//   op=4:  bucket     (a=lat_us)
fn main(op:int, a:int, b:int, c:int) -> int =
  op == 99 ? wr_self_test() :
  op == 1 ? wr_can_rotate((c & 2) != 0 ? 1 : 0, c & 1, (c >> 12) & 4095, (b >> 12) & 4095, b & 4095, a, (c >> 2) & 1023) :
  op == 2 ? wr_ckpt_csum((a >> 16) & 65535, (a >> 8) & 255, a & 255, (b >> 16) & 65535, b & 65535, c) :
  op == 3 ? wr_sla_check(a, b, (c >> 16) & 65535, c & 65535) :
  op == 4 ? wr_bucket(a) :
  91;
