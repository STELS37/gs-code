// std/gssr_worker_dispatch.gs — Pure-GS zero-libc GSSR0001 stateless compute-worker
// framing, task-hash verification, bounded budget enforcement, and dispatch gate.
//
// Wire format (32 B LE header + payload, magic matches tools/gs-compute-worker):
//   +0..3   magic_lo      0x52535347 ("GSSR")
//   +4..7   magic_hi      0x31303030 ("0001")
//   +8..11  version       1
//   +12..15 task_kind     1=LAW_FUZZ, 2=E2E_CHECK, 3=MULTIARCH_VERIFY
//   +16..19 timeout_ms    1..max_timeout_ms
//   +20..23 mem_budget_kb 64..max_mem_kb
//   +24..27 payload_len   0..2048
//   +28..31 task_hash     FNV-1a-32 over header[8..28] + payload[0..payload_len]
//
// Response envelope (16 B LE):
//   +0..3   magic_lo      "GSSR"
//   +4..7   magic_hi      "0001"
//   +8..11  status        0=OK, 1=BAD_MAGIC, 2=BAD_VER, 3=BAD_KIND,
//                         4=BUDGET_EXCEEDED, 5=TRUNCATED, 6=HASH_MISMATCH
//   +12..15 task_hash     echoed on OK, 0 on reject

import "std/arena.gs"

/// [gssr worker dispatch] gwd magic lo. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gwd_magic_lo() -> int = 1381192519; // "GSSR" LE u32: 0x52535347
/// [gssr worker dispatch] gwd magic hi. Params: (none). Returns: int (negative/non-zero signals contract error).
fn gwd_magic_hi() -> int = 825241648;  // "0001" LE u32: 0x31303030

// ctx: +0=ptr(u64), +8=off(u32)
/// [gssr worker dispatch] gwd hash step. Params: (acc, i, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn gwd_hash_step(acc:int, i:int, ctx:int) -> int =
  let p = k_get_u64_le(ctx, 0) in
  let off = k_get_u32_le(ctx, 8) in
  let b = kb(p, off + i) in
  ((acc ^ b) * 16777619) & 4294967295;

/// [gssr worker dispatch] gwd task hash. Params: (req_ptr, payload_len, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn gwd_task_hash(req_ptr:int, payload_len:int, ctx:int) -> int =
  let _0 = k_put_u64_le(ctx, 0, req_ptr) in
  let _1 = k_put_u32_le(ctx, 8, 8) in
  let h0 = iterate(gwd_hash_step, 20, 2166136261, ctx) in
  let _2 = k_put_u32_le(ctx, 8, 32) in
  let h1 = payload_len > 0 ? iterate(gwd_hash_step, payload_len, h0, ctx) : h0 in
  h1 + ((_0 + _1 + _2) & 0);

/// [gssr worker dispatch] gwd encode req. Params: (req_ptr, kind, budget_pair, payload_ptr, payload_len, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn gwd_encode_req(req_ptr:int, kind:int, budget_pair:int, payload_ptr:int, payload_len:int, ctx:int) -> int =
  let timeout_ms = budget_pair & 4294967295 in
  let mem_kb = (budget_pair >> 32) & 4294967295 in
  let _0 = buf_set_u64(req_ptr, 0, 3544385890838336327) in
  let _1 = 0 in
  let _2 = k_put_u32_le(req_ptr, 8, 1) in
  let _3 = k_put_u32_le(req_ptr, 12, kind) in
  let _4 = k_put_u32_le(req_ptr, 16, timeout_ms) in
  let _5 = k_put_u32_le(req_ptr, 20, mem_kb) in
  let _6 = k_put_u32_le(req_ptr, 24, payload_len) in
  let _cp = payload_len > 0 ? k_memcpy(req_ptr, 32, payload_ptr, 0, payload_len) : 0 in
  let h = gwd_task_hash(req_ptr, payload_len, ctx) in
  let _7 = k_put_u32_le(req_ptr, 28, h) in
  (32 + payload_len) + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _cp + _7) & 0);

/// [gssr worker dispatch] gwd write resp. Params: (resp_ptr, status, task_hash). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn gwd_write_resp(resp_ptr:int, status:int, task_hash:int) -> int =
  let _0 = buf_set_u64(resp_ptr, 0, 3544385890838336327) in
  let _1 = 0 in
  let _2 = k_put_u32_le(resp_ptr, 8, status) in
  let _3 = k_put_u32_le(resp_ptr, 12, status == 0 ? task_hash : 0) in
  status + ((_0 + _1 + _2 + _3) & 0);

/// [gssr worker dispatch] gwd dispatch. Params: (req_ptr, req_len, resp_ptr, max_timeout_ms, max_mem_kb, ctx). Returns: int (negative/non-zero signals contract error).
effect(mmap)
fn gwd_dispatch(req_ptr:int, req_len:int, resp_ptr:int, max_timeout_ms:int, max_mem_kb:int, ctx:int) -> int =
  req_len < 32 ? gwd_write_resp(resp_ptr, 5, 0) :
  buf_u64(req_ptr, 0) != 3544385890838336327 ? gwd_write_resp(resp_ptr, 1, 0) :
  let ver = k_get_u32_le(req_ptr, 8) in
  ver != 1 ? gwd_write_resp(resp_ptr, 2, 0) :
  let kind = k_get_u32_le(req_ptr, 12) in
  (kind < 1 || kind > 3) ? gwd_write_resp(resp_ptr, 3, 0) :
  let tmo = k_get_u32_le(req_ptr, 16) in
  let mem_kb = k_get_u32_le(req_ptr, 20) in
  let plen = k_get_u32_le(req_ptr, 24) in
  (tmo < 1 || tmo > max_timeout_ms || mem_kb < 64 || mem_kb > max_mem_kb ||
   plen < 0 || plen > 2048) ? gwd_write_resp(resp_ptr, 4, 0) :
  req_len < 32 + plen ? gwd_write_resp(resp_ptr, 5, 0) :
  let stored_h = k_get_u32_le(req_ptr, 28) in
  let actual_h = gwd_task_hash(req_ptr, plen, ctx) in
  stored_h != actual_h ? gwd_write_resp(resp_ptr, 6, 0) :
  gwd_write_resp(resp_ptr, 0, actual_h);

/// [gssr worker dispatch] main. Params: (argc_dummy). Returns: int (negative/non-zero signals contract error).
effect(mmap, write, exit_group)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(16384) in
  mem <= 0 ? 10 :
  let _ai = arena_init(mem, 16384) in
  let pay = mem + 256 in
  let req = mem + 1024 in
  let resp = mem + 4096 in
  let ctx = mem + 8192 in
  // Payload: "TASK-GSSR-01" (12 bytes)
  let _p0 = k_put_u64_le(pay, 0, 5139543284795220308) in
  let _p1 = k_put_u32_le(pay, 8, 825240877) in

  // Positive 1: LAW_FUZZ
  let l1 = gwd_encode_req(req, 1, (5000 & 4294967295) | ((4096 & 4294967295) << 32), pay, 12, ctx) in
  let h1 = k_get_u32_le(req, 28) in
  let r1 = gwd_dispatch(req, l1, resp, 30000, 65536, ctx) in
  let pos1 = (r1 == 0 && k_get_u32_le(resp, 8) == 0 && k_get_u32_le(resp, 12) == h1 && h1 != 0) ? 1 : 0 in

  // Positive 2: E2E_CHECK (deterministic hash check against repeat encode)
  let l2 = gwd_encode_req(req, 2, (10000 & 4294967295) | ((8192 & 4294967295) << 32), pay, 12, ctx) in
  let h2 = k_get_u32_le(req, 28) in
  let r2 = gwd_dispatch(req, l2, resp, 30000, 65536, ctx) in
  let pos2 = (r2 == 0 && k_get_u32_le(resp, 12) == h2 && h2 != h1) ? 1 : 0 in

  // Positive 3: MULTIARCH_VERIFY (zero-length payload)
  let l3 = gwd_encode_req(req, 3, (1500 & 4294967295) | ((1024 & 4294967295) << 32), pay, 0, ctx) in
  let h3 = k_get_u32_le(req, 28) in
  let r3 = gwd_dispatch(req, l3, resp, 30000, 65536, ctx) in
  let pos3 = (r3 == 0 && k_get_u32_le(resp, 12) == h3) ? 1 : 0 in

  // Restore valid LAW_FUZZ envelope for negative tamper matrix
  let lv = gwd_encode_req(req, 1, (5000 & 4294967295) | ((4096 & 4294967295) << 32), pay, 12, ctx) in

  // Neg 1: bad magic -> 1
  let om = k_get_u32_le(req, 0) in
  let _sm = k_put_u32_le(req, 0, 12345) in
  let n1 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 1 && k_get_u32_le(resp, 12) == 0 ? 1 : 0 in
  let _rm = k_put_u32_le(req, 0, om) in

  // Neg 2: unsupported version -> 2
  let _sv = k_put_u32_le(req, 8, 9) in
  let n2 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 2 ? 1 : 0 in
  let _rv = k_put_u32_le(req, 8, 1) in

  // Neg 3: unknown task kind -> 3
  let _sk = k_put_u32_le(req, 12, 99) in
  let n3 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 3 ? 1 : 0 in
  let _rk = k_put_u32_le(req, 12, 1) in

  // Neg 4: timeout exceeds budget -> 4
  let _st = k_put_u32_le(req, 16, 40000) in
  let n4 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 4 ? 1 : 0 in
  let _rt = k_put_u32_le(req, 16, 5000) in

  // Neg 5: memory exceeds budget -> 4
  let _sb = k_put_u32_le(req, 20, 131072) in
  let n5 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 4 ? 1 : 0 in
  let _rb = k_put_u32_le(req, 20, 4096) in

  // Neg 6: truncated header -> 5
  let n6 = gwd_dispatch(req, 16, resp, 30000, 65536, ctx) == 5 ? 1 : 0 in

  // Neg 7: truncated payload -> 5
  let n7 = gwd_dispatch(req, lv - 2, resp, 30000, 65536, ctx) == 5 ? 1 : 0 in

  // Neg 8: tampered payload byte -> 6 (HASH_MISMATCH)
  let opb = kb(req, 35) in
  let _spb = ksb(req, 35, 255 - opb) in
  let n8 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 6 && k_get_u32_le(resp, 12) == 0 ? 1 : 0 in
  let _rpb = ksb(req, 35, opb) in

  // Neg 9: tampered task_hash -> 6 (HASH_MISMATCH)
  let osh = k_get_u32_le(req, 28) in
  let _ssh = k_put_u32_le(req, 28, osh ^ 1) in
  let n9 = gwd_dispatch(req, lv, resp, 30000, 65536, ctx) == 6 ? 1 : 0 in
  let _rsh = k_put_u32_le(req, 28, osh) in

  let ok_pos = pos1 + pos2 + pos3 in
  let ok_neg = n1 + n2 + n3 + n4 + n5 + n6 + n7 + n8 + n9 in
  let _keep = (_ai + _p0 + _p1 + _sm + _rm + _sv + _rv + _sk + _rk + _st + _rt +
               _sb + _rb + _spb + _rpb + _ssh + _rsh) & 0 in
  (ok_pos == 3 && ok_neg == 9) ?
    let _w = sys_write(1, "GS_GSSR_WORKER=PASS pos=3/3 neg=9/9 det_hash=OK zero_libc=1\n", 60) in
    0 + ((_w + _keep) & 0) :
  let _f = sys_write(1, "GS_GSSR_WORKER=FAIL\n", 20) in
  1 + ((_f + _keep) & 0);
