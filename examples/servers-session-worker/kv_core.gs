// Pure-GS Servers & DB KV/Ledger Core — Single-Request Baseline (x86_64-linux-elf64, zero-libc)
// Composed with std/session_loop.gs at build time for identical Frame ABI v1 codec helpers.
//
// Frame ABI v1: <II> header (slot_count=64, flags=0) + 64 x i32 payload (256 B)
// Modes (buf[0]):
//   0 = PING          -> status=0, version=1, session_seq, last_checksum
//   1 = PUT           -> (key=buf[2], val=buf[3]) -> status=0, key, val, tx_seq, checksum
//   2 = GET           -> (key=buf[2]) -> status=0, key, val, tx_seq, checksum
//   3 = TRANSFER      -> (src=buf[2], dst=buf[3], amt=buf[4]) -> atomic debit/credit, fail-closed
//   4 = SNAPSHOT_HASH -> status=0, tx_seq, sum_all, snapshot_hash
//   5 = SELFTEST      -> 6/6 in-binary invariant checks
//   6 = STATELESS_TX  -> deterministic DB hash/commit check (key=buf[2], bal=buf[3], amt=buf[4], nonce=buf[5])
//
// Exit codes (fail-closed):
//   0 = ok / clean EOF
//   1 = mmap allocation failure
//   2 = truncated frame or read error
//   3 = invalid Frame ABI v1 header (slot_count != 64 or flags != 0)
//   4 = write error

effect(mmap)
fn kv_get(buf:int, idx:int) -> int =
  sloop_rd_i32(buf, idx * 4);

effect(mmap)
fn kv_set(buf:int, idx:int, v:int) -> int =
  sloop_wr_i32(buf, idx * 4, v);

fn kv_valid_key(k:int) -> int =
  (k >= 0 && k < 16) ? 1 : 0;

fn kv_mix(h:int, x:int) -> int =
  let x1 = x < 0 ? (0 - x) : x in
  let x2 = x1 % 1000000007 in
  let h1 = h % 1000000007 in
  ((h1 * 131 + x2 + 17) % 1000000007);

effect(mmap)
fn kv_err(buf:int, code:int) -> int =
  kv_set(buf, 1, code);

// State layout at `st`:
//   st + 0..63  : 16 x i32 KV/account slots
//   st + 64     : tx_seq (i64)
//   st + 72     : rolling checksum (i64)
effect(mmap)
fn kv_slot_rd(st:int, k:int) -> int =
  sloop_rd_i32(st, k * 4);

effect(mmap)
fn kv_slot_wr(st:int, k:int, v:int) -> int =
  sloop_wr_i32(st, k * 4, v);

effect(mmap)
fn kv_bump(st:int, op:int, a:int, b:int) -> int =
  let seq = sloop_rd64(st, 64) + 1 in
  let chk0 = sloop_rd64(st, 72) in
  let chk1 = kv_mix(kv_mix(kv_mix(chk0, op), a), b) in
  let s1 = sloop_wr64(st, 64, seq) in
  sloop_wr64(s1, 72, chk1);

effect(mmap)
fn kv_do_ping(buf:int, st:int) -> int =
  let seq = sloop_rd64(st, 64) & 2147483647 in
  let chk = sloop_rd64(st, 72) & 2147483647 in
  let b1 = kv_set(buf, 1, 0) in
  let b2 = kv_set(b1, 2, 1) in
  let b3 = kv_set(b2, 3, seq) in
  kv_set(b3, 4, chk);

effect(mmap)
fn kv_do_put(buf:int, st:int) -> int =
  let k = kv_get(buf, 2) in
  let v = kv_get(buf, 3) in
  kv_valid_key(k) == 0 ? kv_err(buf, 2) :
  (let s1 = kv_slot_wr(st, k, v) in
   let s2 = kv_bump(s1, 1, k, v) in
   let seq = sloop_rd64(s2, 64) & 2147483647 in
   let chk = sloop_rd64(s2, 72) & 2147483647 in
   let b1 = kv_set(buf, 1, 0) in
   let b2 = kv_set(b1, 2, k) in
   let b3 = kv_set(b2, 3, v) in
   let b4 = kv_set(b3, 4, seq) in
   kv_set(b4, 5, chk));

effect(mmap)
fn kv_do_get(buf:int, st:int) -> int =
  let k = kv_get(buf, 2) in
  kv_valid_key(k) == 0 ? kv_err(buf, 2) :
  (let v = kv_slot_rd(st, k) in
   let seq = sloop_rd64(st, 64) & 2147483647 in
   let chk = sloop_rd64(st, 72) & 2147483647 in
   let b1 = kv_set(buf, 1, 0) in
   let b2 = kv_set(b1, 2, k) in
   let b3 = kv_set(b2, 3, v) in
   let b4 = kv_set(b3, 4, seq) in
   kv_set(b4, 5, chk));

effect(mmap)
fn kv_do_transfer(buf:int, st:int) -> int =
  let src = kv_get(buf, 2) in
  let dst = kv_get(buf, 3) in
  let amt = kv_get(buf, 4) in
  (kv_valid_key(src) == 0 || kv_valid_key(dst) == 0) ? kv_err(buf, 2) :
  (src == dst ? kv_err(buf, 3) :
  (amt <= 0 ? kv_err(buf, 4) :
  (let sb = kv_slot_rd(st, src) in
   let db = kv_slot_rd(st, dst) in
   sb < amt ? kv_err(buf, 5) :
   (db > 2000000000 - amt ? kv_err(buf, 6) :
   (let s1 = kv_slot_wr(st, src, sb - amt) in
    let s2 = kv_slot_wr(s1, dst, db + amt) in
    let s3 = kv_bump(s2, 3, src * 16 + dst, amt) in
    let seq = sloop_rd64(s3, 64) & 2147483647 in
    let chk = sloop_rd64(s3, 72) & 2147483647 in
    let b1 = kv_set(buf, 1, 0) in
    let b2 = kv_set(b1, 2, sb - amt) in
    let b3 = kv_set(b2, 3, db + amt) in
    let b4 = kv_set(b3, 4, seq) in
    kv_set(b4, 5, chk))))));

effect(mmap)
fn kv_snap_step(c:int, i:int) -> int =
  let st = sloop_rd64(c, 0) in
  let sum = sloop_rd64(c, 8) in
  let h = sloop_rd64(c, 16) in
  let v = kv_slot_rd(st, i) in
  let c1 = sloop_wr64(c, 8, sum + v) in
  sloop_wr64(c1, 16, kv_mix(h, v));

effect(mmap)
fn kv_do_snapshot(buf:int, st:int, scratch:int) -> int =
  let seq = sloop_rd64(st, 64) & 2147483647 in
  let c0 = sloop_wr64(scratch, 0, st) in
  let c1 = sloop_wr64(c0, 8, 0) in
  let c2 = sloop_wr64(c1, 16, kv_mix(19, seq)) in
  let cf = iterate(kv_snap_step, 16, c2) in
  let sum = sloop_rd64(cf, 8) & 2147483647 in
  let h = sloop_rd64(cf, 16) & 2147483647 in
  let b1 = kv_set(buf, 1, 0) in
  let b2 = kv_set(b1, 2, seq) in
  let b3 = kv_set(b2, 3, sum) in
  kv_set(b3, 4, h);

effect(mmap)
fn kv_do_selftest(buf:int) -> int =
  let t1 = (kv_valid_key(0) == 1 && kv_valid_key(15) == 1) ? 1 : 0 in
  let t2 = (kv_valid_key(-1) == 0 && kv_valid_key(16) == 0) ? 1 : 0 in
  let h1 = kv_mix(17, 100) in
  let h2 = kv_mix(17, 100) in
  let h3 = kv_mix(17, 101) in
  let t3 = (h1 == h2 && h1 != h3) ? 1 : 0 in
  let t4 = (h1 >= 0 && h1 < 1000000007) ? 1 : 0 in
  let t5 = kv_mix(0, -42) == kv_mix(0, 42) ? 1 : 0 in
  let t6 = kv_mix(1, 0) != kv_mix(1, 1) ? 1 : 0 in
  let passed = t1 + t2 + t3 + t4 + t5 + t6 in
  kv_set(kv_set(buf, 1, passed == 6 ? 0 : 1), 2, passed);

effect(mmap)
fn kv_do_stateless_tx(buf:int) -> int =
  let key = kv_get(buf, 2) in
  let bal = kv_get(buf, 3) in
  let amt = kv_get(buf, 4) in
  let nonce = kv_get(buf, 5) in
  kv_valid_key(key) == 0 ? kv_err(buf, 2) :
  (amt <= 0 ? kv_err(buf, 4) :
  (bal < amt ? kv_err(buf, 5) :
  (let new_bal = bal - amt in
   let commit_h = kv_mix(kv_mix(kv_mix(kv_mix(23, key), new_bal), amt), nonce) & 2147483647 in
   let b1 = kv_set(buf, 1, 0) in
   let b2 = kv_set(b1, 2, new_bal) in
   let b3 = kv_set(b2, 3, commit_h) in
   kv_set(b3, 4, nonce + 1))));

effect(mmap)
fn kv_dispatch(buf:int, st:int, scratch:int) -> int =
  let mode = kv_get(buf, 0) in
  mode == 0 ? kv_do_ping(buf, st) :
  (mode == 1 ? kv_do_put(buf, st) :
  (mode == 2 ? kv_do_get(buf, st) :
  (mode == 3 ? kv_do_transfer(buf, st) :
  (mode == 4 ? kv_do_snapshot(buf, st, scratch) :
  (mode == 5 ? kv_do_selftest(buf) :
  (mode == 6 ? kv_do_stateless_tx(buf) :
  kv_err(buf, 1)))))));

effect(read, write, mmap, exit_group)
fn main() -> int =
  let m = sys_mmap_rw(4096) in
  (m <= 0) ? sys_exit(1) :
  let rh = sloop_read_exact(m, 0, m + 128, 8) in
  rh == 0 ? sys_exit(0) :
  (rh < 0 ? sys_exit(2) :
  (sloop_hdr_ok(m + 128, 64, 0) == 0 ? sys_exit(3) :
  (let rp = sloop_read_exact(m, 0, m + 256, 256) in
   rp != 1 ? sys_exit(2) :
   (let buf2 = kv_dispatch(m + 256, m + 1024, m + 1536) in
    let wr = sloop_write_exact(m, 1, buf2, 256) in
    wr != 0 ? sys_exit(4) : sys_exit(0)))));
