// std/compute_plane_e2e.gs — Pure-GS Zero-Libc Phase 3 Compute Plane E2E Harness
// Connects:
//   1) GCRA priority-lane admission (P0 bypass vs bulk backpressure, matches std/gcra_admission.gs)
//   2) GSSR0001 stateless compute-worker framing & dispatch (matches std/gssr_worker_dispatch.gs)
//   3) CAS-delta bundle verification (matches tools/gs-compute-worker GSSR0001 wire layout)
//
// Return codes for cp_submit():
//   0  = ACCEPTED_AND_VERIFIED (admitted, executed, CAS-delta verified)
//   1  = THROTTLED (bulk lane GCRA backpressure)
//   2  = CLOCK_REGRESSION
//   3  = INVALID_PARAM
//   11 = BAD_MAGIC
//   12 = BAD_VER
//   13 = BAD_KIND
//   14 = BUDGET_EXCEEDED
//   15 = TRUNCATED
//   16 = HASH_MISMATCH
//   21 = DELTA_BAD_HEADER
//   22 = DELTA_BAD_RECORD
//   23 = DELTA_CORRUPT_CHECKSUM

import "std/arena.gs"
import "std/compute_pool_cpk1_wire.gs"

/// Returns the low 32-bit magic word for compute plane frames ('GSSR').
fn cp_magic_lo() -> int = 1381192519; // "GSSR" LE u32: 0x52535347
/// Returns the high 32-bit magic word for compute plane frames ('0001').
fn cp_magic_hi() -> int = 825241648;  // "0001" LE u32: 0x31303030

/// Returns the maximum of integers a and b.
fn cp_max(a:int, b:int) -> int = a >= b ? a : b;

/// Computes the next GCRA theoretical arrival time after admitting one request.
fn cp_gcra_next_tat(tat:int, now_ns:int, emission_interval:int) -> int =
  cp_max(tat, now_ns) + emission_interval;

/// Computes the GCRA retry-after delay in nanoseconds when rate-limited.
fn cp_gcra_retry_after(tat:int, now_ns:int, emission_interval:int, burst_offset:int) -> int =
  (tat < 0 || now_ns < 0 || emission_interval <= 0 || burst_offset < 0) ? (0 - 1) :
  let allow_at = tat - burst_offset in
  now_ns < allow_at ? (allow_at - now_ns) : 0;

// Matches std/gcra_admission.gs gcra_admit_lane semantics
/// Evaluates GCRA rate-limit admission for lane and returns status code.
fn cp_gcra_admit(lane:int, tat:int, now_ns:int, emission_interval:int, burst_offset:int) -> int =
  (tat < 0 || now_ns < 0 || emission_interval <= 0 || burst_offset < 0) ? 3 :
  lane == 0 ? 0 :
  lane == 1 ?
    (now_ns < (tat - burst_offset - emission_interval * 1024) ? 2 :
     now_ns < (tat - burst_offset) ? 1 : 0) :
  3;

effect(mmap)
/// Computes a digest hash over request payload req_ptr[0..plen).
fn cp_task_hash(req_ptr:int, plen:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, req_ptr) in
  let _1 = k_put_u32_le(ctx, 8, 8) in
  let h0 = iterate(cw_fnv_ctx_step, 20, 2166136261, ctx) in
  let _2 = k_put_u32_le(ctx, 8, 32) in
  let h1 = plen > 0 ? iterate(cw_fnv_ctx_step, plen, h0, ctx) : h0 in
  h1 + ((_0 + _1 + _2) & 0);

effect(mmap)
/// Encodes a compute plane task request frame into buffer req_ptr.
fn cp_encode_req(req_ptr:int, kind:int, tmo_mem:int,
                 pay_ptr:int, plen:int, ctx:int) -> int =
  let _0 = buf_set_u64(req_ptr, 0, 3544385890838336327) in // "GSSR0001"
  let _2 = buf_set_u64(req_ptr, 8, 1 | ((kind & 4294967295) << 32)) in
  let _4 = buf_set_u64(req_ptr, 16, tmo_mem) in
  let _6 = k_put_u32_le(req_ptr, 24, plen) in
  let _cp = plen > 0 ? k_memcpy(req_ptr, 32, pay_ptr, 0, plen) : 0 in
  let h = cp_task_hash(req_ptr, plen, ctx) in
  let _7 = k_put_u32_le(req_ptr, 28, h) in
  (32 + plen) + ((_0 + _2 + _4 + _6 + _cp + _7) & 0);

// CAS-delta layout (compact single-record GSSR0001 bundle):
//   +0..3   magic_lo ("GSSR")
//   +4..7   magic_hi ("0001")
//   +8..11  rec_count (1)
//   +12..15 total_bytes (16 + 12 + id_len + data_len + 4)
//   +16     rtype in {79='O', 82='R', 83='S'}
//   +17..19 pad (0)
//   +20..23 id_len
//   +24..27 data_len
//   +28..   id[id_len], data[data_len], trailer_fnv32(u32 LE over [0..end-4))
effect(mmap)
/// Encodes a compute plane worker delta frame into buffer buf.
fn cp_encode_delta(buf:int, rtype:int, id_ptr:int,
                   data_ptr:int, lens:int, ctx:int) -> int =
  let id_len = lens & 4294967295 in
  let data_len = (lens >> 32) & 4294967295 in
  let body_len = 16 + 12 + id_len + data_len in
  let total = body_len + 4 in
  let _0 = buf_set_u64(buf, 0, 3544385890838336327) in // "GSSR0001"
  let _2 = buf_set_u64(buf, 8, 1 | ((total & 4294967295) << 32)) in
  let _4 = ksb(buf, 16, rtype) in
  let _5 = ksb(buf, 17, 0) in
  let _6 = ksb(buf, 18, 0) in
  let _7 = ksb(buf, 19, 0) in
  let _8 = buf_set_u64(buf, 20, lens) in
  let _ci = k_memcpy(buf, 28, id_ptr, 0, id_len) in
  let _cd = k_memcpy(buf, 28 + id_len, data_ptr, 0, data_len) in
  let crc = cw_fnv_range(buf, 0, body_len, ctx) in
  let _t = k_put_u32_le(buf, body_len, crc) in
  total + ((_0 + _2 + _4 + _5 + _6 + _7 + _8 + _ci + _cd + _t) & 0);

effect(mmap)
/// Validates framing and integrity of worker delta response buf[0..buf_len).
fn cp_verify_delta(buf:int, buf_len:int, ctx:int) -> int =
  buf_len < 32 ? 21 :
  let mlo = k_get_u32_le(buf, 0) in
  let mhi = k_get_u32_le(buf, 4) in
  let cnt = k_get_u32_le(buf, 8) in
  let tot = k_get_u32_le(buf, 12) in
  (mlo != cp_magic_lo() || mhi != cp_magic_hi() || cnt != 1 || tot != buf_len) ? 21 :
  let rtype = kb(buf, 16) in
  let pad = kb(buf, 17) + kb(buf, 18) + kb(buf, 19) in
  let id_len = k_get_u32_le(buf, 20) in
  let data_len = k_get_u32_le(buf, 24) in
  ((rtype != 79 && rtype != 82 && rtype != 83) || pad != 0 ||
   id_len < 1 || id_len > 256 || data_len < 0 || data_len > 1024 ||
   28 + id_len + data_len + 4 != buf_len) ? 22 :
  let body_len = buf_len - 4 in
  let stored = k_get_u32_le(buf, body_len) in
  let actual = cw_fnv_range(buf, 0, body_len, ctx) in
  stored != actual ? 23 : 0;

effect(mmap)
/// Validates resource limits and dispatches one compute plane request.
fn cp_dispatch_worker(req_ptr:int, req_len:int, max_tmo:int, max_mem:int, ctx:int) -> int =
  req_len < 32 ? 15 :
  let mlo = k_get_u32_le(req_ptr, 0) in
  let mhi = k_get_u32_le(req_ptr, 4) in
  (mlo != cp_magic_lo() || mhi != cp_magic_hi()) ? 11 :
  k_get_u32_le(req_ptr, 8) != 1 ? 12 :
  let kind = k_get_u32_le(req_ptr, 12) in
  (kind < 1 || kind > 3) ? 13 :
  let tmo = k_get_u32_le(req_ptr, 16) in
  let mem_kb = k_get_u32_le(req_ptr, 20) in
  let plen = k_get_u32_le(req_ptr, 24) in
  (tmo < 1 || tmo > max_tmo || mem_kb < 64 || mem_kb > max_mem || plen < 0 || plen > 2048) ? 14 :
  req_len < 32 + plen ? 15 :
  k_get_u32_le(req_ptr, 28) != cp_task_hash(req_ptr, plen, ctx) ? 16 : 0;

// Full Phase 3 Compute Plane pipeline: GCRA admission -> GSSR0001 worker dispatch -> CAS-delta verify
effect(mmap)
/// Applies GCRA admission and submits a compute plane task request.
fn cp_submit(adm:int, req_ptr:int, lims:int,
             delta_ptr:int, lens:int, ctx:int) -> int =
  let req_len = lens & 4294967295 in
  let delta_len = (lens >> 32) & 4294967295 in
  let max_tmo = lims & 4294967295 in
  let max_mem = (lims >> 32) & 4294967295 in
  adm != 0 ? adm :
  let wrc = cp_dispatch_worker(req_ptr, req_len, max_tmo, max_mem, ctx) in
  wrc != 0 ? wrc :
  cp_verify_delta(delta_ptr, delta_len, ctx);

effect(mmap, write, exit_group)
/// Runs the end-to-end compute plane framing, GCRA, and dispatch test suite.
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let pay = mem + 256 in
  let idb = mem + 384 in
  let dat = mem + 512 in
  let req = mem + 1024 in
  let dlt = mem + 4096 in
  let ctx = mem + 8192 in
  let _p0 = k_put_u64_le(pay, 0, 5139543284795220308) in
  let _i0 = k_put_u32_le(idb, 0, 825115219) in // "S001"
  let _d0 = k_put_u64_le(dat, 0, 4993441068808144452) in
  let rlen = cp_encode_req(req, 1, 5000 | (4096 << 32), pay, 8, ctx) in
  let dlen = cp_encode_delta(dlt, 83, idb, dat, 4 | (8 << 32), ctx) in

  // Pos 1: P0 bypass admitted even when bulk TAT saturated
  let p1 = cp_submit(cp_gcra_admit(0, 99999, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 0 ? 1 : 0 in
  // Pos 2: Bulk admitted within burst offset (120 - 20 == 100) + next_tat == 130
  let p2 = (cp_submit(cp_gcra_admit(1, 120, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 0 &&
            cp_gcra_next_tat(120, 100, 10) == 130) ? 1 : 0 in
  // Pos 3: retry_after exact computation
  let p3 = cp_gcra_retry_after(150, 100, 10, 20) == 30 ? 1 : 0 in

  // Neg 1: Bulk throttled under saturated TAT
  let n1 = cp_submit(cp_gcra_admit(1, 150, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 1 ? 1 : 0 in
  // Neg 2: Invalid priority lane
  let n2 = cp_submit(cp_gcra_admit(9, 100, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 3 ? 1 : 0 in
  // Neg 3: Clock regression on bulk lane
  let n3 = cp_submit(cp_gcra_admit(1, 50000, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 2 ? 1 : 0 in
  // Neg 4: Expired/exceeded worker timeout budget (max_tmo=2000 < req tmo=5000)
  let n4 = cp_submit(cp_gcra_admit(0, 0, 100, 10, 20), req, (2000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 14 ? 1 : 0 in
  // Neg 5: Bad CAS-delta rtype
  let ort = kb(dlt, 16) in
  let _srt = ksb(dlt, 16, 88) in
  let n5 = cp_submit(cp_gcra_admit(0, 0, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 22 ? 1 : 0 in
  let _rrt = ksb(dlt, 16, ort) in
  // Neg 6: Non-zero CAS-delta padding
  let _spd = ksb(dlt, 17, 1) in
  let n6 = cp_submit(cp_gcra_admit(0, 0, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 22 ? 1 : 0 in
  let _rpd = ksb(dlt, 17, 0) in
  // Neg 7: Corrupted CAS-delta data byte (checksum mismatch)
  let odb = kb(dlt, 34) in
  let _sdb = ksb(dlt, 34, 255 - odb) in
  let n7 = cp_submit(cp_gcra_admit(0, 0, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen & 4294967295) << 32), ctx) == 23 ? 1 : 0 in
  let _rdb = ksb(dlt, 34, odb) in
  // Neg 8: Truncated CAS-delta header
  let n8 = cp_submit(cp_gcra_admit(0, 0, 100, 10, 20), req, (30000 & 4294967295) | ((65536 & 4294967295) << 32), dlt, (rlen & 4294967295) | ((dlen - 4 & 4294967295) << 32), ctx) == 21 ? 1 : 0 in

  let ok_pos = p1 + p2 + p3 in
  let ok_neg = n1 + n2 + n3 + n4 + n5 + n6 + n7 + n8 in
  let _keep = (_ai + _p0 + _i0 + _d0 + _srt + _rrt + _spd + _rpd + _sdb + _rdb) & 0 in
  (ok_pos == 3 && ok_neg == 8) ?
    let _w = sys_write(1, "GS_COMPUTE_PLANE=PASS gcra=OK gssr=OK cas_delta=OK pos=3/3 neg=8/8 zero_libc=1\n", 79) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_COMPUTE_PLANE=FAIL\n", 22) in
  1 + ((_f + _keep) & 0);
