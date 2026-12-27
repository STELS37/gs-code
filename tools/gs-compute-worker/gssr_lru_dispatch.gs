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
// CLI modes (fail-closed via /proc/self/cmdline):
//   (no args) / --selftest : run env + contract self-test (rc=0/1/2/3)
//   --listen [path]        : persistent AF_UNIX SOCK_STREAM GSSR0001 frame server
//                            default path: /run/gssr-worker/gssr.sock (len < 108)
//                            invalid path -> rc=4, unknown flag -> rc=64

/// Evaluate GCRA admission control for priority, burst limit, and token state.
fn gssr_admit(prio:int, burst_limit:int, used:int, now_ms:int, tat_ms:int) -> int
  requires prio >= 0 && prio <= 1
  requires burst_limit >= 0 && burst_limit <= 10000
  requires used >= 0 && used <= 100000
  requires now_ms >= 0 && now_ms <= 100000000
  requires tat_ms >= 0 && tat_ms <= 100000000
  ensures result >= 0 && result <= 1
= prio == 1 ? 1 : (used < burst_limit ? 1 : (now_ms >= tat_ms ? 1 : 0));

/// Compute dispatch cost/score given CAS hit flag and current load ratio.
fn gssr_compute(seed:int, salt:int, cas_hit:int, load_pct:int, max_load:int) -> int
  requires seed >= 0 && seed <= 1000000
  requires salt >= 0 && salt <= 1000000
  requires cas_hit >= 0 && cas_hit <= 1
  requires load_pct >= 0 && load_pct <= 100
  requires max_load >= 0 && max_load <= 100
  ensures result >= -1 && result <= 20000000
= cas_hit == 1 ? (seed + salt) : (load_pct > max_load ? -1 : (seed * 13 + salt * 7));

/// Check whether frame_bytes lies within inclusive bounds [min_bytes, max_bytes].
fn gssr_frame_ok(frame_bytes:int, min_bytes:int, max_bytes:int) -> int
  requires frame_bytes >= 0 && frame_bytes <= 1000000
  requires min_bytes >= 1 && min_bytes <= 64
  requires max_bytes >= min_bytes && max_bytes <= 4096
  ensures result >= 0 && result <= 1
= (frame_bytes >= min_bytes && frame_bytes <= max_bytes) ? 1 : 0;

// Memory layout inside 131072 B mmap arena:
//   mem + 0..63999     : /proc/self/environ snapshot
//   mem + 64000..64031 : "/proc/self/environ\0" path
//   mem + 64064..64071 : u32 env_len (n)
//   mem + 64072..64079 : u32 scan_kind (0=GSSR_MAX_FRAME, 1=GSSR_CAS_MAX_ENTRIES)
//   mem + 64080..64087 : u32 parse_start
//   mem + 64088..64095 : u32 parse_done (0/1)
//   mem + 64096..64103 : u32 parse_digits
//   mem + 64104..64111 : u32 max_frame (41..4096)
//   mem + 64112..64119 : u32 cas_max_entries (1..65536)
//   mem + 64120..64127 : u32 listen_fd
//   mem + 64128..64135 : u32 client_fd
//   mem + 64136..64143 : u32 rd_done
//   mem + 64144..64151 : u32 hash_off
//   mem + 64152..64159 : u32 wr_done
//   mem + 64160..64167 : u32 rd_base
//   mem + 64168..64175 : u32 cli_path_len
//   mem + 64184..64191 : u32 rd_need
//   mem + 64200..64231 : "/proc/self/cmdline\0" path
//   mem + 64256..64383 : sockaddr_un (AF_UNIX=1 + path + NUL)
//   mem + 64512..64639 : raw socket path copy (NUL-terminated)
//   mem + 65536..69631 : /proc/self/cmdline snapshot
//   mem + 69632..73728 : GSSR0001 request buffer (up to 4096 B)
//   mem + 73728..73759 : GSSR0001 response buffer (16 B)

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
/// [gssr_lru_dispatch] Write NUL-terminated "/proc/self/cmdline" path into dst.
fn gssr_write_cmdline_path(dst:int) -> int =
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
  let _11 = buf_set_byte(dst, 11, 99) in
  let _12 = buf_set_byte(dst, 12, 109) in
  let _13 = buf_set_byte(dst, 13, 100) in
  let _14 = buf_set_byte(dst, 14, 108) in
  let _15 = buf_set_byte(dst, 15, 105) in
  let _16 = buf_set_byte(dst, 16, 110) in
  let _17 = buf_set_byte(dst, 17, 101) in
  buf_set_byte(dst, 18, 0) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write default "/run/gssr-worker/gssr.sock\0" path and return its length (26).
fn gssr_write_default_sock(dst:int) -> int =
  let _0 = buf_set_byte(dst, 0, 47) in
  let _1 = buf_set_byte(dst, 1, 114) in
  let _2 = buf_set_byte(dst, 2, 117) in
  let _3 = buf_set_byte(dst, 3, 110) in
  let _4 = buf_set_byte(dst, 4, 47) in
  let _5 = buf_set_byte(dst, 5, 103) in
  let _6 = buf_set_byte(dst, 6, 115) in
  let _7 = buf_set_byte(dst, 7, 115) in
  let _8 = buf_set_byte(dst, 8, 114) in
  let _9 = buf_set_byte(dst, 9, 45) in
  let _10 = buf_set_byte(dst, 10, 119) in
  let _11 = buf_set_byte(dst, 11, 111) in
  let _12 = buf_set_byte(dst, 12, 114) in
  let _13 = buf_set_byte(dst, 13, 107) in
  let _14 = buf_set_byte(dst, 14, 101) in
  let _15 = buf_set_byte(dst, 15, 114) in
  let _16 = buf_set_byte(dst, 16, 47) in
  let _17 = buf_set_byte(dst, 17, 103) in
  let _18 = buf_set_byte(dst, 18, 115) in
  let _19 = buf_set_byte(dst, 19, 115) in
  let _20 = buf_set_byte(dst, 20, 114) in
  let _21 = buf_set_byte(dst, 21, 46) in
  let _22 = buf_set_byte(dst, 22, 115) in
  let _23 = buf_set_byte(dst, 23, 111) in
  let _24 = buf_set_byte(dst, 24, 99) in
  let _25 = buf_set_byte(dst, 25, 107) in
  let _26 = buf_set_byte(dst, 26, 0) in
  26 + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7 + _8 + _9 + _10 + _11 + _12 +
         _13 + _14 + _15 + _16 + _17 + _18 + _19 + _20 + _21 + _22 + _23 + _24 + _25 + _26) & 0);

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
/// [gssr_lru_dispatch] Validate GSSR_MAX_FRAME (41..4096 -> rc=2) and GSSR_CAS_MAX_ENTRIES (1..65536 -> rc=3), saving values into arena.
fn gssr_check_env(mem:int) -> int =
  let pbuf = mem + 64000 in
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
   (let cas_max = ce_raw == (0 - 2) ? 256 : ce_raw in
    let _smf = gssr_put_u64(mem, 64104, max_frame) in
    let _sce = gssr_put_u64(mem, 64112, cas_max) in
    ((gssr_frame_ok(41, 41, max_frame) == 1 &&
      gssr_frame_ok(max_frame, 41, max_frame) == 1 &&
      gssr_frame_ok(max_frame + 1, 41, max_frame) == 0) ? 0 : 2) + ((_smf + _sce) & 0)));

effect(mmap)
/// [gssr_lru_dispatch] Match exact NUL-terminated "--listen" at buf[i..n).
fn gssr_is_listen_flag(buf:int, i:int, n:int) -> int =
  (i + 9 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 45 &&
    (buf_byte(buf, i + 1) & 255) == 45 &&
    (buf_byte(buf, i + 2) & 255) == 108 &&
    (buf_byte(buf, i + 3) & 255) == 105 &&
    (buf_byte(buf, i + 4) & 255) == 115 &&
    (buf_byte(buf, i + 5) & 255) == 116 &&
    (buf_byte(buf, i + 6) & 255) == 101 &&
    (buf_byte(buf, i + 7) & 255) == 110 &&
    (buf_byte(buf, i + 8) & 255) == 0) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Match exact NUL-terminated "--selftest" at buf[i..n).
fn gssr_is_selftest_flag(buf:int, i:int, n:int) -> int =
  (i + 11 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 45 &&
    (buf_byte(buf, i + 1) & 255) == 45 &&
    (buf_byte(buf, i + 2) & 255) == 115 &&
    (buf_byte(buf, i + 3) & 255) == 101 &&
    (buf_byte(buf, i + 4) & 255) == 108 &&
    (buf_byte(buf, i + 5) & 255) == 102 &&
    (buf_byte(buf, i + 6) & 255) == 116 &&
    (buf_byte(buf, i + 7) & 255) == 101 &&
    (buf_byte(buf, i + 8) & 255) == 115 &&
    (buf_byte(buf, i + 9) & 255) == 116 &&
    (buf_byte(buf, i + 10) & 255) == 0) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Iterate step locating first NUL byte in argv0.
fn gssr_find_nul_step(acc:int, i:int, buf:int) -> int =
  acc > 0 ? acc : ((buf_byte(buf, i) & 255) == 0 ? (i + 1) : 0);

effect(mmap)
/// [gssr_lru_dispatch] Iterate step copying NUL-terminated socket path from cmdline into mem+64512.
fn gssr_copy_path_step(acc:int, i:int, mem:int) -> int =
  let done = gssr_get_u64(mem, 64088) in
  done == 1 ? acc :
  (let start = gssr_get_u64(mem, 64080) in
   let c = buf_byte(mem + 65536, start + i) & 255 in
   let _w = buf_set_byte(mem + 64512, i, c) in
   c == 0 ? (let _d = gssr_put_u64(mem, 64088, 1) in i + ((_w + _d) & 0)) : (acc + 1 + (_w & 0)));

effect(mmap, fs_ro, read, close)
/// [gssr_lru_dispatch] Parse /proc/self/cmdline into mode (0=selftest, 1=listen, 2=bad_flag, 3=bad_path).
fn gssr_parse_cli(mem:int) -> int =
  let pbuf = mem + 64200 in
  let cbuf = mem + 65536 in
  let _w = gssr_write_cmdline_path(pbuf) in
  let fd = sys_openat(0 - 100, pbuf + (_w & 0), 131072, 0) in
  let nr = fd < 0 ? 0 : sys_read(fd, cbuf, 4094) in
  let _c = fd < 0 ? 0 : sys_close(fd) in
  let n = nr > 0 ? nr : 0 in
  let _z = buf_set_byte(cbuf, n, 0) in
  let a1_off1 = iterate(gssr_find_nul_step, n + 1 + ((_c + _z) & 0), 0, cbuf) in
  (a1_off1 == 0 || a1_off1 >= n) ? 0 :
  (let a1 = a1_off1 in
   gssr_is_selftest_flag(cbuf, a1, n) == 1 ? 0 :
   (gssr_is_listen_flag(cbuf, a1, n) == 0 ? 2 :
    (let a2 = a1 + 9 in
     a2 >= n ?
       (let dlen = gssr_write_default_sock(mem + 64512) in
        let _pl = gssr_put_u64(mem, 64168, dlen) in
        1 + (_pl & 0)) :
     (let _s = gssr_put_u64(mem, 64080, a2) in
      let _d = gssr_put_u64(mem, 64088, 0) in
      let plen = iterate(gssr_copy_path_step, 108, 0 + ((_s + _d) & 0), mem) in
      let done = gssr_get_u64(mem, 64088) in
      (done == 0 || plen < 1 || plen >= 108) ? 3 :
      (let _pl = gssr_put_u64(mem, 64168, plen) in
       1 + (_pl & 0))))));

effect(mmap)
/// [gssr_lru_dispatch] FNV-1a-32 step over req buffer starting at mem+64144.
fn gssr_hash_step(acc:int, i:int, mem:int) -> int =
  let off = gssr_get_u64(mem, 64144) in
  let b = buf_byte(mem + 69632, off + i) & 255 in
  ((acc ^ b) * 16777619) & 4294967295;

effect(mmap)
/// [gssr_lru_dispatch] Compute GSSR0001 FNV-1a-32 over header[8..28) and payload[32..32+plen).
fn gssr_task_hash(mem:int, plen:int) -> int =
  let _o0 = gssr_put_u64(mem, 64144, 8) in
  let h0 = iterate(gssr_hash_step, 20, 2166136261 + (_o0 & 0), mem) in
  let _o1 = gssr_put_u64(mem, 64144, 32) in
  plen > 0 ? iterate(gssr_hash_step, plen, h0 + (_o1 & 0), mem) : (h0 + (_o1 & 0));

effect(mmap)
/// [gssr_lru_dispatch] Encode 16-byte GSSR0001 response envelope into mem+73728.
fn gssr_write_resp(mem:int, status:int, thash:int) -> int =
  let r = mem + 73728 in
  let _0 = gssr_put_u64(r, 0, 1381192519) in
  let _1 = gssr_put_u64(r, 4, 825241648) in
  let _2 = gssr_put_u64(r, 8, status) in
  let _3 = gssr_put_u64(r, 12, status == 0 ? thash : 0) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap, read)
/// [gssr_lru_dispatch] Iterate step reading exact byte count into req+base until done or EOF.
fn gssr_read_exact_step(acc:int, i:int, mem:int) -> int =
  let done = gssr_get_u64(mem, 64136) in
  done == 1 ? acc :
  (let base = gssr_get_u64(mem, 64160) in
   let need = gssr_get_u64(mem, 64184) in
   let rem = need - acc in
   rem <= 0 ? (let _d = gssr_put_u64(mem, 64136, 1) in acc + (_d & 0)) :
   (let cfd = gssr_get_u64(mem, 64128) in
    let nr = sys_read(cfd, mem + 69632 + base + acc, rem) in
    nr <= 0 ? (let _d = gssr_put_u64(mem, 64136, 1) in acc + (_d & 0)) :
    (let na = acc + nr in
     let _d = na >= need ? gssr_put_u64(mem, 64136, 1) : 0 in
     na + (_d & 0))));

effect(mmap, read)
/// [gssr_lru_dispatch] Read up to need bytes into req+base; returns bytes actually read.
fn gssr_read_exact(mem:int, base:int, need:int) -> int =
  let _b = gssr_put_u64(mem, 64160, base) in
  let _n = gssr_put_u64(mem, 64184, need) in
  let _d = gssr_put_u64(mem, 64136, 0) in
  iterate(gssr_read_exact_step, need + 1, 0 + ((_b + _n + _d) & 0), mem);

effect(mmap, write)
/// [gssr_lru_dispatch] Iterate step writing full 16-byte response from mem+73728.
fn gssr_write_all_step(acc:int, i:int, mem:int) -> int =
  let done = gssr_get_u64(mem, 64152) in
  done == 1 ? acc :
  (let rem = 16 - acc in
   rem <= 0 ? (let _d = gssr_put_u64(mem, 64152, 1) in acc + (_d & 0)) :
   (let cfd = gssr_get_u64(mem, 64128) in
    let nw = sys_write(cfd, mem + 73728 + acc, rem) in
    nw <= 0 ? (let _d = gssr_put_u64(mem, 64152, 1) in acc + (_d & 0)) :
    (let na = acc + nw in
     let _d = na >= 16 ? gssr_put_u64(mem, 64152, 1) : 0 in
     na + (_d & 0))));

effect(mmap, write)
/// [gssr_lru_dispatch] Flush 16-byte response envelope to current client_fd.
fn gssr_write_resp_all(mem:int) -> int =
  let _d = gssr_put_u64(mem, 64152, 0) in
  iterate(gssr_write_all_step, 16, 0 + (_d & 0), mem);

effect(mmap, write)
/// [gssr_lru_dispatch] Encode and flush a 16-byte GSSR0001 response with given status and hash.
fn gssr_send_status(mem:int, status:int, thash:int) -> int =
  let _w = gssr_write_resp(mem, status, thash) in
  gssr_write_resp_all(mem) + (_w & 0);

effect(mmap, read, write)
/// [gssr_lru_dispatch] Validate GSSR0001 header and payload on current client_fd, returning status 0..6.
fn gssr_dispatch_client(mem:int) -> int =
  let max_frame = gssr_get_u64(mem, 64104) in
  let req = mem + 69632 in
  let hgot = gssr_read_exact(mem, 0, 32) in
  hgot < 32 ? gssr_send_status(mem, 5, 0) :
  let mlo = gssr_get_u64(req, 0) in
  let mhi = gssr_get_u64(req, 4) in
  (mlo != 1381192519 || mhi != 825241648) ? gssr_send_status(mem, 1, 0) :
  let ver = gssr_get_u64(req, 8) in
  ver != 1 ? gssr_send_status(mem, 2, 0) :
  let kind = gssr_get_u64(req, 12) in
  (kind < 1 || kind > 3) ? gssr_send_status(mem, 3, 0) :
  let tmo = gssr_get_u64(req, 16) in
  let mem_kb = gssr_get_u64(req, 20) in
  let plen = gssr_get_u64(req, 24) in
  let total = 32 + plen in
  (tmo < 1 || tmo > 30000 || mem_kb < 64 || mem_kb > 65536 || plen < 0) ? gssr_send_status(mem, 4, 0) :
  total < 41 ? gssr_send_status(mem, 5, 0) :
  total > max_frame ? gssr_send_status(mem, 4, 0) :
  let pgot = gssr_read_exact(mem, 32, plen) in
  pgot < plen ? gssr_send_status(mem, 5, 0) :
  let stored_h = gssr_get_u64(req, 28) in
  let actual_h = gssr_task_hash(mem, plen) in
  stored_h != actual_h ? gssr_send_status(mem, 6, 0) :
  gssr_send_status(mem, 0, actual_h);

effect(mmap, net_tcp)
/// [gssr_lru_dispatch] Ignore SIGPIPE (13) so dropped client sockets cannot kill the worker.
fn gssr_ignore_sigpipe(mem:int) -> int =
  let act = mem + 64640 in
  let _0 = gssr_put_u64(act, 0, 1) in
  let _1 = gssr_put_u64(act, 4, 0) in
  let _2 = gssr_put_u64(act, 8, 0) in
  let _3 = gssr_put_u64(act, 12, 0) in
  let _4 = gssr_put_u64(act, 16, 0) in
  let _5 = gssr_put_u64(act, 20, 0) in
  let _6 = gssr_put_u64(act, 24, 0) in
  let _7 = gssr_put_u64(act, 28, 0) in
  sys_rt_sigaction(13, act + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0), 0, 8);

effect(mmap, net_tcp)
/// [gssr_lru_dispatch] Apply 250ms SO_RCVTIMEO and SO_SNDTIMEO bounds to accepted client socket.
fn gssr_set_sock_timeouts(mem:int, cfd:int) -> int =
  let tv = mem + 64704 in
  let _t0 = gssr_put_u64(tv, 0, 0) in
  let _t1 = gssr_put_u64(tv, 4, 0) in
  let _t2 = gssr_put_u64(tv, 8, 250000) in
  let _t3 = gssr_put_u64(tv, 12, 0) in
  let r1 = sys_setsockopt(cfd, 1, 20, tv + ((_t0 + _t1 + _t2 + _t3) & 0), 16) in
  let r2 = sys_setsockopt(cfd, 1, 21, tv + (r1 & 0), 16) in
  (r1 + r2) & 0;

effect(mmap, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Handle one GSSR0001 frame on client_fd with timeouts and always close fd.
fn gssr_handle_client(mem:int, cfd:int) -> int =
  let _to = gssr_set_sock_timeouts(mem, cfd) in
  let _sc = gssr_put_u64(mem, 64128, cfd) in
  let _rc = gssr_dispatch_client(mem + ((_to + _sc) & 0)) in
  let _cl = sys_close(cfd) in
  (_rc + _cl) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Iterate step copying NUL-terminated socket path into sockaddr_un.sun_path.
fn gssr_copy_sun_step(acc:int, i:int, mem:int) -> int =
  let b = buf_byte(mem + 64512, i) & 255 in
  buf_set_byte(mem + 64258, i, b) & 0;

effect(mmap, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Single accept iteration servicing one AF_UNIX client without crashing on bad frames.
fn gssr_accept_step(acc:int, i:int, mem:int) -> int =
  let srv = gssr_get_u64(mem, 64120) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? acc : (let _h = gssr_handle_client(mem, cfd) in (acc + 1) + (_h & 0));

effect(mmap, net_tcp, fs_rw, read, write, close)
/// [gssr_lru_dispatch] Bind AF_UNIX SOCK_STREAM socket (unlink stale first) and run persistent accept loop.
fn gssr_run_listen(mem:int) -> int =
  let plen = gssr_get_u64(mem, 64168) in
  let pbuf = mem + 64512 in
  let sa = mem + 64256 in
  let _sp = gssr_ignore_sigpipe(mem) in
  let _ul = sys_unlinkat(0 - 100, pbuf + (_sp & 0), 0) in
  let _a0 = buf_set_byte(sa, 0, 1) in
  let _a1 = buf_set_byte(sa, 1, 0) in
  let _cp = iterate(gssr_copy_sun_step, plen + 1, 0 + ((_ul + _a0 + _a1) & 0), mem) in
  let s = sys_socket(1, 1, 0) in
  s < 0 ? (10 + (_cp & 0)) :
  (let rb = sys_bind(s, sa, 2 + plen + 1) in
   rb < 0 ? (let _cs = sys_close(s) in 11 + (_cs & 0)) :
   (let rl = sys_listen(s, 16) in
    rl < 0 ? (let _cs = sys_close(s) in 12 + (_cs & 0)) :
    (let _sf = gssr_put_u64(mem, 64120, s) in
     let _lp = iterate(gssr_accept_step, 100000000, 0 + (_sf & 0), mem) in
     let _cs = sys_close(s) in
     (_lp + _cs) & 0)));

effect(mmap, net_tcp, fs_ro, fs_rw, read, write, close)
/// Entry point for the GSSR LRU dispatch worker binary.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  mem < 0 ? 1 :
  (let env_rc = gssr_check_env(mem) in
   env_rc != 0 ? env_rc :
   (let mode = gssr_parse_cli(mem) in
    mode == 2 ? 64 :
    (mode == 3 ? 4 :
     (mode == 1 ? gssr_run_listen(mem) :
      ((gssr_admit(1, 12, 25, 1000, 1200) == 1 &&
        gssr_admit(0, 12, 25, 1000, 1200) == 0 &&
        gssr_admit(0, 12, 2, 1000, 1200) == 1 &&
        gssr_compute(10, 17, 1, 95, 90) == 27 &&
        gssr_compute(10, 17, 0, 95, 90) == -1 &&
        gssr_compute(10, 17, 0, 50, 90) == 249 &&
        gssr_frame_ok(41, 41, 64) == 1 &&
        gssr_frame_ok(40, 41, 64) == 0 &&
        gssr_frame_ok(80, 41, 64) == 0) ? 0 : 1)))));
