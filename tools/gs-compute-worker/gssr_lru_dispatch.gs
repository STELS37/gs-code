// tools/gs-compute-worker/gssr_lru_dispatch.gs — Stateless Pure-GS Zero-Libc
// GSSR0001 LRU-256 Priority-Lane Admission & CAS Dispatch Core.
// Companion to gs_compute_worker.gs for Stage 3.2 cross-node de3 <-> de2 offload.
// Contracts:
//   gssr_admit:   1 = ALLOW (P0 bypass or within burst/TAT), 0 = GCRA_SHED
//   gssr_compute: CAS hit shortcut (seed+salt), -1 = LOAD_SHED, else compute value
//   gssr_frame_ok: 1 = exact valid frame (41..max_frame B), 0 = REJECT (truncated/oversized)
// Env config (optional, fail-closed via /proc/self/environ):
//   GSSR_MAX_FRAME       41..4096 (default 64; invalid -> rc=2)
//   GSSR_CAS_MAX_ENTRIES 1..65536 (default 256; invalid -> rc=3)

fn gssr_admit(prio:int, burst_limit:int, used:int, now_ms:int, tat_ms:int) -> int
  requires prio >= 0 && prio <= 1
  requires burst_limit >= 0 && burst_limit <= 10000
  requires used >= 0 && used <= 100000
  requires now_ms >= 0 && now_ms <= 100000000
  requires tat_ms >= 0 && tat_ms <= 100000000
  ensures result >= 0 && result <= 1
= prio == 1 ? 1 : (used < burst_limit ? 1 : (now_ms >= tat_ms ? 1 : 0));

fn gssr_compute(seed:int, salt:int, cas_hit:int, load_pct:int, max_load:int) -> int
  requires seed >= 0 && seed <= 1000000
  requires salt >= 0 && salt <= 1000000
  requires cas_hit >= 0 && cas_hit <= 1
  requires load_pct >= 0 && load_pct <= 100
  requires max_load >= 0 && max_load <= 100
  ensures result >= -1 && result <= 20000000
= cas_hit == 1 ? (seed + salt) : (load_pct > max_load ? -1 : (seed * 13 + salt * 7));

fn gssr_frame_ok(frame_bytes:int, min_bytes:int, max_bytes:int) -> int
  requires frame_bytes >= 0 && frame_bytes <= 1000000
  requires min_bytes >= 1 && min_bytes <= 64
  requires max_bytes >= min_bytes && max_bytes <= 4096
  ensures result >= 0 && result <= 1
= (frame_bytes >= min_bytes && frame_bytes <= max_bytes) ? 1 : 0;

// Memory layout inside 65536 B mmap arena:
//   mem + 0..63999     : /proc/self/environ snapshot
//   mem + 64000..64031 : "/proc/self/environ\0" path
//   mem + 64064..64071 : u32 env_len (n)
//   mem + 64072..64079 : u32 scan_kind (0=GSSR_MAX_FRAME, 1=GSSR_CAS_MAX_ENTRIES)
//   mem + 64080..64087 : u32 parse_start
//   mem + 64088..64095 : u32 parse_done (0/1)
//   mem + 64096..64103 : u32 parse_digits

effect(mmap)
/// [gssr_lru_dispatch] Read little-endian 32-bit unsigned integer from b+off.
fn gssr_get_u64(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) |
  ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) |
  ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap)
/// [gssr_lru_dispatch] Write little-endian 32-bit integer v to b+off.
fn gssr_put_u64(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write NUL-terminated "/proc/self/environ" path into dst.
fn gssr_write_environ_path(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) in
  let _1 = buf_set_byte(dst, 1, 112) in
  let _2 = buf_set_byte(dst, 2, 114) in
  let _3 = buf_set_byte(dst, 3, 111) in
  let _4 = buf_set_byte(dst, 4, 99) in
  let _5 = buf_set_byte(dst, 5, 47) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 101) in
  let _8 = buf_set_byte(dst, 8, 108) in
  let _9 = buf_set_byte(dst, 9, 102) in
  let _10 = buf_set_byte(dst, 10, 47) in
  let _11 = buf_set_byte(dst, 11, 101) in
  let _12 = buf_set_byte(dst, 12, 110) in
  let _13 = buf_set_byte(dst, 13, 118) in
  let _14 = buf_set_byte(dst, 14, 105) in
  let _15 = buf_set_byte(dst, 15, 114) in
  let _16 = buf_set_byte(dst, 16, 111) in
  let _17 = buf_set_byte(dst, 17, 110) in
  buf_set_byte(dst, 18, 0) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Match exact ASCII prefix "GSSR_MAX_FRAME=" at buf[i..n).
fn gssr_is_max_frame_key(buf:int, i:int, n:int) -> int =
  (i + 15 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 71 &&
    (buf_byte(buf, i + 1) & 255) == 83 &&
    (buf_byte(buf, i + 2) & 255) == 83 &&
    (buf_byte(buf, i + 3) & 255) == 82 &&
    (buf_byte(buf, i + 4) & 255) == 95 &&
    (buf_byte(buf, i + 5) & 255) == 77 &&
    (buf_byte(buf, i + 6) & 255) == 65 &&
    (buf_byte(buf, i + 7) & 255) == 88 &&
    (buf_byte(buf, i + 8) & 255) == 95 &&
    (buf_byte(buf, i + 9) & 255) == 70 &&
    (buf_byte(buf, i + 10) & 255) == 82 &&
    (buf_byte(buf, i + 11) & 255) == 65 &&
    (buf_byte(buf, i + 12) & 255) == 77 &&
    (buf_byte(buf, i + 13) & 255) == 69 &&
    (buf_byte(buf, i + 14) & 255) == 61) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Match exact ASCII prefix "GSSR_CAS_MAX_ENTRIES=" at buf[i..n).
fn gssr_is_cas_max_key(buf:int, i:int, n:int) -> int =
  (i + 21 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 71 &&
    (buf_byte(buf, i + 1) & 255) == 83 &&
    (buf_byte(buf, i + 2) & 255) == 83 &&
    (buf_byte(buf, i + 3) & 255) == 82 &&
    (buf_byte(buf, i + 4) & 255) == 95 &&
    (buf_byte(buf, i + 5) & 255) == 67 &&
    (buf_byte(buf, i + 6) & 255) == 65 &&
    (buf_byte(buf, i + 7) & 255) == 83 &&
    (buf_byte(buf, i + 8) & 255) == 95 &&
    (buf_byte(buf, i + 9) & 255) == 77 &&
    (buf_byte(buf, i + 10) & 255) == 65 &&
    (buf_byte(buf, i + 11) & 255) == 88 &&
    (buf_byte(buf, i + 12) & 255) == 95 &&
    (buf_byte(buf, i + 13) & 255) == 69 &&
    (buf_byte(buf, i + 14) & 255) == 78 &&
    (buf_byte(buf, i + 15) & 255) == 84 &&
    (buf_byte(buf, i + 16) & 255) == 82 &&
    (buf_byte(buf, i + 17) & 255) == 73 &&
    (buf_byte(buf, i + 18) & 255) == 69 &&
    (buf_byte(buf, i + 19) & 255) == 83 &&
    (buf_byte(buf, i + 20) & 255) == 61) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Iterate step locating value offset+1 for requested env key.
fn gssr_find_step(acc:int, i:int, mem:int) -> int =
  acc > 0 ? acc :
  (let n = gssr_get_u64(mem, 64064) in
   let kind = gssr_get_u64(mem, 64072) in
   let at_start = (i == 0 || (buf_byte(mem, i - 1) & 255) == 0) ? 1 : 0 in
   at_start == 0 ? 0 :
   (let hit = kind == 0 ? gssr_is_max_frame_key(mem, i, n) : gssr_is_cas_max_key(mem, i, n) in
    let klen = kind == 0 ? 15 : 21 in
    hit == 1 ? (i + klen + 1) : 0));

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict decimal integer until NUL.
fn gssr_parse_step(acc:int, k:int, mem:int) -> int =
  let done = gssr_get_u64(mem, 64088) in
  done == 1 ? acc :
  (let start = gssr_get_u64(mem, 64080) in
   let n = gssr_get_u64(mem, 64064) in
   let pos = start + k in
   pos >= n ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
   (let c = buf_byte(mem, pos) & 255 in
    c == 0 ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
    (c < 48 || c > 57 || acc > 1000000)
      ? (let _d = gssr_put_u64(mem, 64088, 1) in let _z = gssr_put_u64(mem, 64096, 0) in (0 - 1) + ((_d + _z) & 0))
      : (let dg = gssr_get_u64(mem, 64096) in
         let _u = gssr_put_u64(mem, 64096, dg + 1) in
         (acc * 10 + (c - 48)) + (_u & 0))));

effect(mmap)
/// [gssr_lru_dispatch] Lookup env key (0=MAX_FRAME, 1=CAS_MAX_ENTRIES); returns -2 absent, -1 invalid.
fn gssr_env_get(mem:int, n:int, kind:int) -> int =
  let _k = gssr_put_u64(mem, 64072, kind) in
  let found1 = iterate(gssr_find_step, n, 0 + (_k & 0), mem) in
  found1 == 0 ? (0 - 2) :
  (let start = found1 - 1 in
   let _s = gssr_put_u64(mem, 64080, start) in
   let _d = gssr_put_u64(mem, 64088, 0) in
   let _g = gssr_put_u64(mem, 64096, 0) in
   let val = iterate(gssr_parse_step, 16, 0 + ((_s + _d + _g) & 0), mem) in
   let digits = gssr_get_u64(mem, 64096) in
   (val < 0 || digits == 0) ? (0 - 1) : val);

effect(mmap, fs_ro, read, close)
/// [gssr_lru_dispatch] Validate GSSR_MAX_FRAME (41..4096 -> rc=2) and GSSR_CAS_MAX_ENTRIES (1..65536 -> rc=3).
fn gssr_check_env() -> int =
  let mem = sys_mmap_rw(65536) in
  mem < 0 ? 1 :
  (let pbuf = mem + 64000 in
   let _w = gssr_write_environ_path(pbuf) in
   let fd = sys_openat(0 - 100, pbuf + (_w & 0), 131072, 0) in
   let nr = fd < 0 ? 0 : sys_read(fd, mem, 63999) in
   let _c = fd < 0 ? 0 : sys_close(fd) in
   let n = nr > 0 ? nr : 0 in
   let _z = buf_set_byte(mem, n, 0) in
   let _l = gssr_put_u64(mem, 64064, n + 1 + ((_c + _z) & 0)) in
   let mf_raw = gssr_env_get(mem, n + (_l & 0), 0) in
   let mf_bad = ((mf_raw == (0 - 1)) || (mf_raw != (0 - 2) && (mf_raw < 41 || mf_raw > 4096))) ? 1 : 0 in
   mf_bad == 1 ? 2 :
   (let max_frame = mf_raw == (0 - 2) ? 64 : mf_raw in
    let ce_raw = gssr_env_get(mem, n, 1) in
    let ce_bad = ((ce_raw == (0 - 1)) || (ce_raw != (0 - 2) && (ce_raw < 1 || ce_raw > 65536))) ? 1 : 0 in
    ce_bad == 1 ? 3 :
    ((gssr_frame_ok(41, 41, max_frame) == 1 &&
      gssr_frame_ok(max_frame, 41, max_frame) == 1 &&
      gssr_frame_ok(max_frame + 1, 41, max_frame) == 0) ? 0 : 2)));

effect(mmap, fs_ro, read, close)
fn main() -> int =
  let env_rc = gssr_check_env() in
  env_rc != 0 ? env_rc :
  ((gssr_admit(1, 12, 25, 1000, 1200) == 1 &&
    gssr_admit(0, 12, 25, 1000, 1200) == 0 &&
    gssr_admit(0, 12, 2, 1000, 1200) == 1 &&
    gssr_compute(10, 17, 1, 95, 90) == 27 &&
    gssr_compute(10, 17, 0, 95, 90) == -1 &&
    gssr_compute(10, 17, 0, 50, 90) == 249 &&
    gssr_frame_ok(41, 41, 64) == 1 &&
    gssr_frame_ok(40, 41, 64) == 0 &&
    gssr_frame_ok(80, 41, 64) == 0) ? 0 : 1);
