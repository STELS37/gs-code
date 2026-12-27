import "std/slice.gs"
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
//   --listen-tcp <ip> <pt> : persistent AF_INET SOCK_STREAM GSSR0001 frame server
//                            strict dotted-quad IPv4 + port 1..65535 (invalid -> rc=4)
//   --probe-tcp <ip> <pt> [n] [salt] : live GSSR0001 round-trip probe + 5 negative tampers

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
/// [gssr_lru_dispatch] Write little-endian 32-bit integer v to b+off.
fn gssr_put_u64(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write NUL-terminated "/proc/self/environ" path into dst.
fn gssr_write_environ_path(dst:int) -> int =
  let _0 = buf_set_u64(dst, 0, 7310238724270485551) in
  let _8 = buf_set_u64(dst, 8, 8244250809394488940) in
  let _11 = buf_set_u64(dst, 11, 31084784624496229) in
  (_0 + _8 + _11) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write NUL-terminated "/proc/self/cmdline" path into dst.
fn gssr_write_cmdline_path(dst:int) -> int =
  let _0 = buf_set_u64(dst, 0, 7310238724270485551) in
  let _8 = buf_set_u64(dst, 8, 7596557092445447788) in
  let _11 = buf_set_u64(dst, 11, 28550371716918627) in
  (_0 + _8 + _11) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write default "/run/gssr-worker/gssr.sock\0" path and return its length (26).
fn gssr_write_default_sock(dst:int) -> int =
  let _0 = buf_set_u64(dst, 0, 8319106390097752623) in
  let _8 = buf_set_u64(dst, 8, 8243112832212086130) in
  let _16 = buf_set_u64(dst, 16, 8030813629629818671) in
  let _19 = buf_set_u64(dst, 19, 30227152832983667) in
  26 + ((_0 + _8 + _16 + _19) & 0);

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
  (let n = bslice_get_u32_le(mem, 64064) in
   let kind = bslice_get_u32_le(mem, 64072) in
   let at_start = (i == 0 || (buf_byte(mem, i - 1) & 255) == 0) ? 1 : 0 in
   at_start == 0 ? 0 :
   (let hit = kind == 0 ? gssr_is_max_frame_key(mem, i, n) : gssr_is_cas_max_key(mem, i, n) in
    let klen = kind == 0 ? 15 : 21 in
    hit == 1 ? (i + klen + 1) : 0));

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict decimal integer until NUL.
fn gssr_parse_step(acc:int, k:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 64088) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 64080) in
   let n = bslice_get_u32_le(mem, 64064) in
   let pos = start + k in
   pos >= n ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
   (let c = buf_byte(mem, pos) & 255 in
    c == 0 ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
    (c < 48 || c > 57 || acc > 1000000)
      ? (let _d = gssr_put_u64(mem, 64088, 1) in let _z = gssr_put_u64(mem, 64096, 0) in (0 - 1) + ((_d + _z) & 0))
      : (let dg = bslice_get_u32_le(mem, 64096) in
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
   let digits = bslice_get_u32_le(mem, 64096) in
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
  let done = bslice_get_u32_le(mem, 64088) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 64080) in
   let c = buf_byte(mem + 65536, start + i) & 255 in
   let _w = buf_set_byte(mem + 64512, i, c) in
   c == 0 ? (let _d = gssr_put_u64(mem, 64088, 1) in i + ((_w + _d) & 0)) : (acc + 1 + (_w & 0)));

effect(mmap)
/// [gssr_lru_dispatch] Match exact NUL-terminated "--listen-tcp" at buf[i..n).
fn gssr_is_listen_tcp_flag(buf:int, i:int, n:int) -> int =
  (i + 13 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 45 &&
    (buf_byte(buf, i + 1) & 255) == 45 &&
    (buf_byte(buf, i + 2) & 255) == 108 &&
    (buf_byte(buf, i + 3) & 255) == 105 &&
    (buf_byte(buf, i + 4) & 255) == 115 &&
    (buf_byte(buf, i + 5) & 255) == 116 &&
    (buf_byte(buf, i + 6) & 255) == 101 &&
    (buf_byte(buf, i + 7) & 255) == 110 &&
    (buf_byte(buf, i + 8) & 255) == 45 &&
    (buf_byte(buf, i + 9) & 255) == 116 &&
    (buf_byte(buf, i + 10) & 255) == 99 &&
    (buf_byte(buf, i + 11) & 255) == 112 &&
    (buf_byte(buf, i + 12) & 255) == 0) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict dotted-quad IPv4 from cbuf[start..n) into mem+64192.
/// State packed in mem+64088 (done), mem+64288 (octet_idx), mem+64292 (cur_val), mem+64296 (digits), mem+64300 (err).
fn gssr_ipv4_step(acc:int, k:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 64088) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 64080) in
   let n = bslice_get_u32_le(mem, 64064) in
   let pos = start + k in
   let oidx = buf_byte(mem, 64288) & 255 in
   let cur = bslice_get_u32_le(mem, 64292) in
   let dg = buf_byte(mem, 64296) & 255 in
   pos >= n ?
     (let _d = gssr_put_u64(mem, 64088, 1) in
      let _e = (oidx != 3 || dg == 0 || cur > 255) ? buf_set_byte(mem, 64300, 1) : buf_set_byte(mem, 64192 + oidx, cur) in
      k + ((_d + _e) & 0)) :
   (let c = buf_byte(mem + 65536, pos) & 255 in
    c == 0 ?
      (let _d = gssr_put_u64(mem, 64088, 1) in
       let _e = (oidx != 3 || dg == 0 || cur > 255) ? buf_set_byte(mem, 64300, 1) : buf_set_byte(mem, 64192 + oidx, cur) in
       k + ((_d + _e) & 0)) :
    (c == 46 ?
      ((oidx >= 3 || dg == 0 || cur > 255) ?
        (let _d = gssr_put_u64(mem, 64088, 1) in
         let _e = buf_set_byte(mem, 64300, 1) in
         k + ((_d + _e) & 0)) :
       (let _w = buf_set_byte(mem, 64192 + oidx, cur) in
        let _oi = buf_set_byte(mem, 64288, oidx + 1) in
        let _cv = gssr_put_u64(mem, 64292, 0) in
        let _dg = buf_set_byte(mem, 64296, 0) in
        (k + 1) + ((_w + _oi + _cv + _dg) & 0))) :
     ((c < 48 || c > 57 || dg >= 3) ?
       (let _d = gssr_put_u64(mem, 64088, 1) in
        let _e = buf_set_byte(mem, 64300, 1) in
        k + ((_d + _e) & 0)) :
      (let nv = cur * 10 + (c - 48) in
       let _cv = gssr_put_u64(mem, 64292, nv) in
       let _dg = buf_set_byte(mem, 64296, dg + 1) in
       (k + 1) + ((_cv + _dg) & 0))))));

effect(mmap)
/// [gssr_lru_dispatch] Parse strict dotted-quad IPv4 at cbuf[start..n) into mem+64192. Returns consumed length or -1.
fn gssr_parse_ipv4(mem:int, start:int, n:int) -> int =
  let _n = gssr_put_u64(mem, 64064, n) in
  let _s = gssr_put_u64(mem, 64080, start) in
  let _d = gssr_put_u64(mem, 64088, 0) in
  let _o = gssr_put_u64(mem, 64288, 0) in
  let _c = gssr_put_u64(mem, 64292, 0) in
  let _g = buf_set_byte(mem, 64296, 0) in
  let _e = buf_set_byte(mem, 64300, 0) in
  let k = iterate(gssr_ipv4_step, 17, 0 + ((_n + _s + _d + _o + _c + _g + _e) & 0), mem) in
  let done = bslice_get_u32_le(mem, 64088) in
  let err = buf_byte(mem, 64300) & 255 in
  (done == 0 || err != 0 || k < 7) ? (0 - 1) : k;

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict decimal TCP port from cbuf[start..n).
fn gssr_port_step(acc:int, k:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 64088) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 64080) in
   let n = bslice_get_u32_le(mem, 64064) in
   let pos = start + k in
   pos >= n ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
   (let c = buf_byte(mem + 65536, pos) & 255 in
    c == 0 ? (let _d = gssr_put_u64(mem, 64088, 1) in acc + (_d & 0)) :
    ((c < 48 || c > 57 || k >= 5) ?
      (let _d = gssr_put_u64(mem, 64088, 1) in
       let _e = buf_set_byte(mem, 64300, 1) in
       (0 - 1) + ((_d + _e) & 0)) :
     (let _g = buf_set_byte(mem, 64296, k + 1) in
      (acc * 10 + (c - 48)) + (_g & 0)))));

effect(mmap)
/// [gssr_lru_dispatch] Parse strict TCP port 1..65535 at cbuf[start..n). Returns port or -1.
fn gssr_parse_port(mem:int, start:int, n:int) -> int =
  let _n = gssr_put_u64(mem, 64064, n) in
  let _s = gssr_put_u64(mem, 64080, start) in
  let _d = gssr_put_u64(mem, 64088, 0) in
  let _g = buf_set_byte(mem, 64296, 0) in
  let _e = buf_set_byte(mem, 64300, 0) in
  let p = iterate(gssr_port_step, 7, 0 + ((_n + _s + _d + _g + _e) & 0), mem) in
  let done = bslice_get_u32_le(mem, 64088) in
  let dg = buf_byte(mem, 64296) & 255 in
  let err = buf_byte(mem, 64300) & 255 in
  (done == 0 || err != 0 || dg == 0 || p < 1 || p > 65535) ? (0 - 1) : p;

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
   (gssr_is_probe_tcp_flag(cbuf, a1, n) == 1 ? 5 :
    gssr_is_listen_tcp_flag(cbuf, a1, n) == 1 ?
     (let a2 = a1 + 13 in
      a2 >= n ? 3 :
      (let ilen = gssr_parse_ipv4(mem, a2, n) in
       ilen < 0 ? 3 :
       (let a3 = a2 + ilen + 1 in
        a3 >= n ? 3 :
        (let pt = gssr_parse_port(mem, a3, n) in
         pt < 0 ? 3 :
         (let _pt = gssr_put_u64(mem, 64176, pt) in
          4 + (_pt & 0)))))) :
    gssr_is_listen_flag(cbuf, a1, n) == 0 ? 2 :
    (let a2 = a1 + 9 in
     a2 >= n ?
       (let dlen = gssr_write_default_sock(mem + 64512) in
        let _pl = gssr_put_u64(mem, 64168, dlen) in
        1 + (_pl & 0)) :
     (let _s = gssr_put_u64(mem, 64080, a2) in
      let _d = gssr_put_u64(mem, 64088, 0) in
      let plen = iterate(gssr_copy_path_step, 108, 0 + ((_s + _d) & 0), mem) in
      let done = bslice_get_u32_le(mem, 64088) in
      (done == 0 || plen < 1 || plen >= 108) ? 3 :
      (let _pl = gssr_put_u64(mem, 64168, plen) in
       1 + (_pl & 0))))));

effect(mmap)
/// [gssr_lru_dispatch] FNV-1a-32 step over req buffer starting at mem+64144.
fn gssr_hash_step(acc:int, i:int, mem:int) -> int =
  let off = bslice_get_u32_le(mem, 64144) in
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
  let done = bslice_get_u32_le(mem, 64136) in
  done == 1 ? acc :
  (let base = bslice_get_u32_le(mem, 64160) in
   let need = bslice_get_u32_le(mem, 64184) in
   let rem = need - acc in
   rem <= 0 ? (let _d = gssr_put_u64(mem, 64136, 1) in acc + (_d & 0)) :
   (let cfd = bslice_get_u32_le(mem, 64128) in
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
  let done = bslice_get_u32_le(mem, 64152) in
  done == 1 ? acc :
  (let rem = 16 - acc in
   rem <= 0 ? (let _d = gssr_put_u64(mem, 64152, 1) in acc + (_d & 0)) :
   (let cfd = bslice_get_u32_le(mem, 64128) in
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
  let max_frame = bslice_get_u32_le(mem, 64104) in
  let req = mem + 69632 in
  let hgot = gssr_read_exact(mem, 0, 32) in
  hgot < 32 ? gssr_send_status(mem, 5, 0) :
  let mlo = bslice_get_u32_le(req, 0) in
  let mhi = bslice_get_u32_le(req, 4) in
  (mlo != 1381192519 || mhi != 825241648) ? gssr_send_status(mem, 1, 0) :
  let ver = bslice_get_u32_le(req, 8) in
  ver != 1 ? gssr_send_status(mem, 2, 0) :
  let kind = bslice_get_u32_le(req, 12) in
  (kind < 1 || kind > 3) ? gssr_send_status(mem, 3, 0) :
  let tmo = bslice_get_u32_le(req, 16) in
  let mem_kb = bslice_get_u32_le(req, 20) in
  let plen = bslice_get_u32_le(req, 24) in
  let total = 32 + plen in
  (tmo < 1 || tmo > 30000 || mem_kb < 64 || mem_kb > 65536 || plen < 0) ? gssr_send_status(mem, 4, 0) :
  total < 41 ? gssr_send_status(mem, 5, 0) :
  total > max_frame ? gssr_send_status(mem, 4, 0) :
  let pgot = gssr_read_exact(mem, 32, plen) in
  pgot < plen ? gssr_send_status(mem, 5, 0) :
  let stored_h = bslice_get_u32_le(req, 28) in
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
  let srv = bslice_get_u32_le(mem, 64120) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? acc : (let _h = gssr_handle_client(mem, cfd) in (acc + 1) + (_h & 0));

effect(mmap, net_tcp, fs_rw, read, write, close)
/// [gssr_lru_dispatch] Bind AF_UNIX SOCK_STREAM socket (unlink stale first) and run persistent accept loop.
fn gssr_run_listen(mem:int) -> int =
  let plen = bslice_get_u32_le(mem, 64168) in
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

effect(mmap, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Bind AF_INET SOCK_STREAM socket (SO_REUSEADDR=1) on parsed ipv4:port and run accept loop.
fn gssr_run_listen_tcp(mem:int) -> int =
  let port = bslice_get_u32_le(mem, 64176) in
  let sa = mem + 64256 in
  let opt = mem + 64280 in
  let _sp = gssr_ignore_sigpipe(mem) in
  let _f0 = buf_set_byte(sa, 0, 2) in
  let _f1 = buf_set_byte(sa, 1, 0) in
  let _p0 = buf_set_byte(sa, 2, (port >> 8) & 255) in
  let _p1 = buf_set_byte(sa, 3, port & 255) in
  let _i0 = buf_set_byte(sa, 4, buf_byte(mem, 64192) & 255) in
  let _i1 = buf_set_byte(sa, 5, buf_byte(mem, 64193) & 255) in
  let _i2 = buf_set_byte(sa, 6, buf_byte(mem, 64194) & 255) in
  let _i3 = buf_set_byte(sa, 7, buf_byte(mem, 64195) & 255) in
  let _z0 = gssr_put_u64(sa, 8, 0) in
  let _z1 = gssr_put_u64(sa, 12, 0) in
  let _ov = gssr_put_u64(opt, 0, 1) in
  let s = sys_socket(2, 1, 0 + ((_sp + _f0 + _f1 + _p0 + _p1 + _i0 + _i1 + _i2 + _i3 + _z0 + _z1 + _ov) & 0)) in
  s < 0 ? 10 :
  (let _so = sys_setsockopt(s, 1, 2, opt, 4) in
   let rb = sys_bind(s, sa + (_so & 0), 16) in
   rb < 0 ? (let _cs = sys_close(s) in 11 + (_cs & 0)) :
   (let rl = sys_listen(s, 16) in
    rl < 0 ? (let _cs = sys_close(s) in 12 + (_cs & 0)) :
    (let _sf = gssr_put_u64(mem, 64120, s) in
     let _lp = iterate(gssr_accept_step, 100000000, 0 + (_sf & 0), mem) in
     let _cs = sys_close(s) in
     (_lp + _cs) & 0)));

effect(mmap)
/// [gssr_lru_dispatch] Write LE u32 value into probe arena buffer at offset.
fn p_put_u32(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  buf_set_byte(b, off + 3, (v >> 24) & 255) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Write NUL-terminated /proc/self/cmdline path for probe mode.
fn p_write_cmdline_path(dst:int) -> int =
  let _0 = buf_set_u64(dst, 0, 7310238724270485551) in
  let _8 = buf_set_u64(dst, 8, 7596557092445447788) in
  let _11 = buf_set_u64(dst, 11, 28550371716918627) in
  (_0 + _8 + _11) & 0;

effect(mmap)
/// [gssr_lru_dispatch] Iterate step locating first NUL terminator in probe cmdline.
fn p_find_nul_step(acc:int, i:int, buf:int) -> int =
  acc > 0 ? acc : ((buf_byte(buf, i) & 255) == 0 ? (i + 1) : 0);

effect(mmap)
/// [gssr_lru_dispatch] Match exact NUL-terminated --selftest flag in probe buffer.
fn p_is_selftest(buf:int, i:int, n:int) -> int =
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
/// [gssr_lru_dispatch] Match exact NUL-terminated --target flag in probe buffer.
fn p_is_target(buf:int, i:int, n:int) -> int =
  (i + 9 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 45 &&
    (buf_byte(buf, i + 1) & 255) == 45 &&
    (buf_byte(buf, i + 2) & 255) == 116 &&
    (buf_byte(buf, i + 3) & 255) == 97 &&
    (buf_byte(buf, i + 4) & 255) == 114 &&
    (buf_byte(buf, i + 5) & 255) == 103 &&
    (buf_byte(buf, i + 6) & 255) == 101 &&
    (buf_byte(buf, i + 7) & 255) == 116 &&
    (buf_byte(buf, i + 8) & 255) == 0) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict dotted-quad IPv4 into probe arena.
fn p_ipv4_step(acc:int, k:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 4168) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 4164) in
   let n = bslice_get_u32_le(mem, 4160) in
   let pos = start + k in
   let oidx = bslice_get_u32_le(mem, 4172) in
   let cur = bslice_get_u32_le(mem, 4176) in
   let dg = bslice_get_u32_le(mem, 4180) in
   pos >= n ?
     (let _d = p_put_u32(mem, 4168, 1) in
      let _e = (oidx != 3 || dg == 0 || cur > 255) ? p_put_u32(mem, 4184, 1) : buf_set_byte(mem, 4200 + oidx, cur) in
      k + ((_d + _e) & 0)) :
   (let c = buf_byte(mem, pos) & 255 in
    c == 0 ?
      (let _d = p_put_u32(mem, 4168, 1) in
       let _e = (oidx != 3 || dg == 0 || cur > 255) ? p_put_u32(mem, 4184, 1) : buf_set_byte(mem, 4200 + oidx, cur) in
       k + ((_d + _e) & 0)) :
    (c == 46 ?
      ((oidx >= 3 || dg == 0 || cur > 255) ?
        (let _d = p_put_u32(mem, 4168, 1) in
         let _e = p_put_u32(mem, 4184, 1) in
         k + ((_d + _e) & 0)) :
       (let _w = buf_set_byte(mem, 4200 + oidx, cur) in
        let _oi = p_put_u32(mem, 4172, oidx + 1) in
        let _cv = p_put_u32(mem, 4176, 0) in
        let _dg = p_put_u32(mem, 4180, 0) in
        (k + 1) + ((_w + _oi + _cv + _dg) & 0))) :
     ((c < 48 || c > 57 || dg >= 3) ?
       (let _d = p_put_u32(mem, 4168, 1) in
        let _e = p_put_u32(mem, 4184, 1) in
        k + ((_d + _e) & 0)) :
      (let _cv = p_put_u32(mem, 4176, cur * 10 + (c - 48)) in
       let _dg = p_put_u32(mem, 4180, dg + 1) in
       (k + 1) + ((_cv + _dg) & 0))))));

effect(mmap)
/// [gssr_lru_dispatch] Parse strict dotted-quad IPv4 for TCP probe target.
fn p_parse_ipv4(mem:int, start:int, n:int) -> int =
  let _n = p_put_u32(mem, 4160, n) in
  let _s = p_put_u32(mem, 4164, start) in
  let _d = p_put_u32(mem, 4168, 0) in
  let _o = p_put_u32(mem, 4172, 0) in
  let _c = p_put_u32(mem, 4176, 0) in
  let _g = p_put_u32(mem, 4180, 0) in
  let _e = p_put_u32(mem, 4184, 0) in
  let k = iterate(p_ipv4_step, 17, 0 + ((_n + _s + _d + _o + _c + _g + _e) & 0), mem) in
  let done = bslice_get_u32_le(mem, 4168) in
  let err = bslice_get_u32_le(mem, 4184) in
  (done == 0 || err != 0 || k < 7) ? (0 - 1) : k;

effect(mmap)
/// [gssr_lru_dispatch] Iterate step parsing strict unsigned decimal integer for probe args.
fn p_u32_step(acc:int, k:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 4168) in
  done == 1 ? acc :
  (let start = bslice_get_u32_le(mem, 4164) in
   let n = bslice_get_u32_le(mem, 4160) in
   let pos = start + k in
   pos >= n ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
   (let c = buf_byte(mem, pos) & 255 in
    c == 0 ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
    ((c < 48 || c > 57 || k >= 9) ?
      (let _d = p_put_u32(mem, 4168, 1) in
       let _e = p_put_u32(mem, 4184, 1) in
       (0 - 1) + ((_d + _e) & 0)) :
     (let _g = p_put_u32(mem, 4180, k + 1) in
      (acc * 10 + (c - 48)) + (_g & 0)))));

effect(mmap)
/// [gssr_lru_dispatch] Parse strict unsigned decimal integer from probe cmdline.
fn p_parse_u32(mem:int, start:int, n:int) -> int =
  let _n = p_put_u32(mem, 4160, n) in
  let _s = p_put_u32(mem, 4164, start) in
  let _d = p_put_u32(mem, 4168, 0) in
  let _g = p_put_u32(mem, 4180, 0) in
  let _e = p_put_u32(mem, 4184, 0) in
  let v = iterate(p_u32_step, 10, 0 + ((_n + _s + _d + _g + _e) & 0), mem) in
  let done = bslice_get_u32_le(mem, 4168) in
  let dg = bslice_get_u32_le(mem, 4180) in
  let err = bslice_get_u32_le(mem, 4184) in
  (done == 0 || err != 0 || dg == 0) ? (0 - 1) : v;

effect(mmap)
/// [gssr_lru_dispatch] FNV-1a-32 step over GSSR0001 probe request bytes.
fn p_hash_step(acc:int, i:int, mem:int) -> int =
  let off = bslice_get_u32_le(mem, 4192) in
  let b = buf_byte(mem + 4288, off + i) & 255 in
  ((acc ^ b) * 16777619) & 4294967295;

effect(mmap)
/// [gssr_lru_dispatch] Compute GSSR0001 FNV-1a-32 digest for 44-byte probe request.
fn p_task_hash(mem:int) -> int =
  let _o0 = p_put_u32(mem, 4192, 8) in
  let h0 = iterate(p_hash_step, 20, 2166136261 + (_o0 & 0), mem) in
  let _o1 = p_put_u32(mem, 4192, 32) in
  iterate(p_hash_step, 12, h0 + (_o1 & 0), mem);

effect(mmap)
/// [gssr_lru_dispatch] Encode 44-byte GSSR0001 probe request with salt and sequence.
fn p_encode_req(mem:int, kind:int, tmo:int, mem_kb:int, salt_v:int, seq:int) -> int =
  let r = mem + 4288 in
  let _0 = p_put_u32(r, 0, 1381192519) in
  let _1 = p_put_u32(r, 4, 825241648) in
  let _2 = p_put_u32(r, 8, 1) in
  let _3 = p_put_u32(r, 12, kind) in
  let _4 = p_put_u32(r, 16, tmo) in
  let _5 = p_put_u32(r, 20, mem_kb) in
  let _6 = p_put_u32(r, 24, 12) in
  let _p0 = p_put_u32(r, 32, salt_v) in
  let _p1 = p_put_u32(r, 36, seq) in
  let _p2 = p_put_u32(r, 40, (salt_v ^ seq) & 4294967295) in
  let h = p_task_hash(mem + ((_0 + _1 + _2 + _3 + _4 + _5 + _6 + _p0 + _p1 + _p2) & 0)) in
  let _h = p_put_u32(r, 28, h) in
  h + (_h & 0);

effect(mmap, write)
/// [gssr_lru_dispatch] Iterate step writing full 44-byte probe request to socket.
fn p_write_all_step(acc:int, i:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 4168) in
  done == 1 ? acc :
  (let rem = 44 - acc in
   rem <= 0 ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
   (let fd = bslice_get_u32_le(mem, 4196) in
    let nw = sys_write(fd, mem + 4288 + acc, rem) in
    nw <= 0 ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
    (let na = acc + nw in
     let _d = na >= 44 ? p_put_u32(mem, 4168, 1) : 0 in
     na + (_d & 0))));

effect(mmap, read)
/// [gssr_lru_dispatch] Iterate step reading full 16-byte probe response from socket.
fn p_read_all_step(acc:int, i:int, mem:int) -> int =
  let done = bslice_get_u32_le(mem, 4168) in
  done == 1 ? acc :
  (let rem = 16 - acc in
   rem <= 0 ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
   (let fd = bslice_get_u32_le(mem, 4196) in
    let nr = sys_read(fd, mem + 4352 + acc, rem) in
    nr <= 0 ? (let _d = p_put_u32(mem, 4168, 1) in acc + (_d & 0)) :
    (let na = acc + nr in
     let _d = na >= 16 ? p_put_u32(mem, 4168, 1) : 0 in
     na + (_d & 0))));

effect(mmap, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Execute one bounded TCP GSSR0001 round-trip and close socket.
fn p_send_once(mem:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? (0 - 1) :
  (let tv = mem + 4224 in
   let _t0 = p_put_u32(tv, 0, 1) in
   let _t1 = p_put_u32(tv, 4, 0) in
   let _t2 = p_put_u32(tv, 8, 0) in
   let _t3 = p_put_u32(tv, 12, 0) in
   let _r1 = sys_setsockopt(fd, 1, 20, tv + ((_t0 + _t1 + _t2 + _t3) & 0), 16) in
   let _r2 = sys_setsockopt(fd, 1, 21, tv + (_r1 & 0), 16) in
   let rc = sys_connect(fd, mem + 4208 + (_r2 & 0), 16) in
   rc < 0 ? (let _c = sys_close(fd) in (0 - 2) + (_c & 0)) :
   (let _sf = p_put_u32(mem, 4196, fd) in
    let _d0 = p_put_u32(mem, 4168, 0) in
    let nw = iterate(p_write_all_step, 44, 0 + ((_sf + _d0) & 0), mem) in
    let _d1 = p_put_u32(mem, 4168, 0) in
    let nr = nw == 44 ? iterate(p_read_all_step, 16, 0 + (_d1 & 0), mem) : 0 in
    let _cl = sys_close(fd) in
    (nr == 16 &&
     bslice_get_u32_le(mem, 4352) == 1381192519 &&
     bslice_get_u32_le(mem, 4356) == 825241648)
      ? (bslice_get_u32_le(mem, 4360) + ((_cl) & 0))
      : ((0 - 3) + (_cl & 0))));

effect(mmap)
/// [gssr_lru_dispatch] Compute elapsed microseconds between two CLOCK_MONOTONIC timespecs.
fn p_ts_diff_us(mem:int) -> int =
  let s0 = buf_u64(mem, 4240) in
  let n0 = buf_u64(mem, 4248) in
  let s1 = buf_u64(mem, 4256) in
  let n1 = buf_u64(mem, 4264) in
  let ds = s1 - s0 in
  let dn = n1 - n0 in
  let us = ds * 1000000 + (dn / 1000) in
  us < 0 ? 0 : us;

effect(mmap, clock_gettime, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Run one timed GSSR0001 round-trip cycling salt+0..19 and store latency.
fn p_bench_step(ok_cnt:int, i:int, mem:int) -> int =
  let salt_base = bslice_get_u32_le(mem, 4188) in
  let sv = salt_base + (i % 20) in
  let h = p_encode_req(mem, 1 + (i % 3), 5000, 4096, sv, i + 1) in
  let _t0 = sys_clock_gettime(1, mem + 4240) in
  let st = p_send_once(mem + (_t0 & 0)) in
  let _t1 = sys_clock_gettime(1, mem + 4256) in
  let dt = p_ts_diff_us(mem + (_t1 & 0)) in
  let _sd = p_put_u32(mem + 16384, i * 4, dt) in
  let rh = bslice_get_u32_le(mem, 4364) in
  ((st == 0 && rh == h) ? (ok_cnt + 1) : ok_cnt) + (_sd & 0);

effect(mmap, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Run 5-probe negative tamper matrix against live TCP worker.
fn p_run_neg_matrix(mem:int) -> int =
  let salt_base = bslice_get_u32_le(mem, 4188) in
  let r = mem + 4288 in
  let _h1 = p_encode_req(mem, 1, 5000, 4096, salt_base, 9001) in
  let _m = p_put_u32(r, 0, 12345) in
  let n1 = (p_send_once(mem + (_m & 0)) == 1 && bslice_get_u32_le(mem, 4364) == 0) ? 1 : 0 in
  let _h2 = p_encode_req(mem, 1, 5000, 4096, salt_base, 9002) in
  let _v = p_put_u32(r, 8, 9) in
  let n2 = p_send_once(mem + (_v & 0)) == 2 ? 1 : 0 in
  let _h3 = p_encode_req(mem, 1, 5000, 4096, salt_base, 9003) in
  let _k = p_put_u32(r, 12, 99) in
  let n3 = p_send_once(mem + (_k & 0)) == 3 ? 1 : 0 in
  let _h4 = p_encode_req(mem, 1, 5000, 4096, salt_base, 9004) in
  let _t = p_put_u32(r, 16, 40000) in
  let n4 = p_send_once(mem + (_t & 0)) == 4 ? 1 : 0 in
  let h5 = p_encode_req(mem, 1, 5000, 4096, salt_base, 9005) in
  let _sh = p_put_u32(r, 28, (h5 ^ 1) & 4294967295) in
  let n5 = (p_send_once(mem + (_sh & 0)) == 6 && bslice_get_u32_le(mem, 4364) == 0) ? 1 : 0 in
  n1 + n2 + n3 + n4 + n5;

effect(mmap)
/// [gssr_lru_dispatch] Adjacent compare-swap pass over probe latency samples.
fn p_sort_inner_step(acc:int, j:int, mem:int) -> int =
  let n = bslice_get_u32_le(mem, 4176) in
  let a = bslice_get_u32_le(mem + 16384, j * 4) in
  (j + 1 >= n) ? acc :
  (let b = bslice_get_u32_le(mem + 16384, (j + 1) * 4) in
   a > b ?
     (let _s0 = p_put_u32(mem + 16384, j * 4, b) in
      let _s1 = p_put_u32(mem + 16384, (j + 1) * 4, a) in
      (acc + 1) + ((_s0 + _s1) & 0)) :
     acc);

effect(mmap)
/// [gssr_lru_dispatch] Outer bubble-sort pass over probe latency samples.
fn p_sort_outer_step(acc:int, i:int, mem:int) -> int =
  let n = bslice_get_u32_le(mem, 4176) in
  iterate(p_sort_inner_step, n, acc, mem);

effect(mmap)
/// [gssr_lru_dispatch] Decimal digit emitter step for unsigned 32-bit integer.
fn p_buf_u32_step(acc:int, i:int, mem:int) -> int =
  let started = bslice_get_u32_le(mem, 4392) in
  let rem = bslice_get_u32_le(mem, 4388) in
  let d = bslice_get_u32_le(mem, 4384) in
  let q = d > 0 ? (rem / d) : 0 in
  let nr = d > 0 ? (rem - q * d) : 0 in
  let nd = d / 10 in
  let _sr = p_put_u32(mem, 4388, nr) in
  let _sd = p_put_u32(mem, 4384, nd) in
  (started == 1 || q > 0 || d == 1) ?
    (let _ss = p_put_u32(mem, 4392, 1) in
     let _w = buf_set_byte(mem + 4400, acc, 48 + q) in
     acc + 1 + ((_sr + _sd + _ss + _w) & 0)) :
    (acc + ((_sr + _sd) & 0));

effect(mmap)
/// [gssr_lru_dispatch] Format unsigned 32-bit integer as decimal ASCII in scratch buffer.
fn p_buf_u32(mem:int, v:int) -> int =
  let _sr = p_put_u32(mem, 4388, v < 0 ? 0 : v) in
  let _sd = p_put_u32(mem, 4384, 1000000000) in
  let _ss = p_put_u32(mem, 4392, 0) in
  iterate(p_buf_u32_step, 10, 0 + ((_sr + _sd + _ss) & 0), mem);

effect(mmap, write)
/// [gssr_lru_dispatch] Write formatted unsigned 32-bit integer to stdout.
fn p_write_u32_stdout(mem:int, v:int) -> int =
  let len = p_buf_u32(mem, v) in
  sys_write(1, mem + 4400, len);

effect(mmap, write)
/// [gssr_lru_dispatch] Emit GSSR_TCP_PROBE summary line with min/p50/p95/max us.
fn p_emit_line(mem:int) -> int =
  let ok_cnt = bslice_get_u32_le(mem, 4368) in
  let iters = bslice_get_u32_le(mem, 4176) in
  let neg_cnt = bslice_get_u32_le(mem, 4372) in
  let salt_v = bslice_get_u32_le(mem, 4188) in
  let min_us = bslice_get_u32_le(mem + 16384, 0) in
  let p50_idx = iters / 2 in
  let p95_idx = (iters * 95) / 100 in
  let p50_us = bslice_get_u32_le(mem + 16384, p50_idx * 4) in
  let p95_us = bslice_get_u32_le(mem + 16384, (p95_idx >= iters ? (iters - 1) : p95_idx) * 4) in
  let max_us = bslice_get_u32_le(mem + 16384, (iters - 1) * 4) in
  let pass = (ok_cnt == iters && neg_cnt == 5) ? 1 : 0 in
  let _w0 = pass == 1 ? sys_write(1, "GSSR_TCP_PROBE=PASS ok=", 23) : sys_write(1, "GSSR_TCP_PROBE=FAIL ok=", 23) in
  let _w1 = p_write_u32_stdout(mem + (_w0 & 0), ok_cnt) in
  let _w2 = sys_write(1, "/", 1 + (_w1 & 0)) in
  let _w3 = p_write_u32_stdout(mem + (_w2 & 0), iters) in
  let _w4 = sys_write(1, " neg=", 5 + (_w3 & 0)) in
  let _w5 = p_write_u32_stdout(mem + (_w4 & 0), neg_cnt) in
  let _w6 = sys_write(1, "/5 min_us=", 10 + (_w5 & 0)) in
  let _w7 = p_write_u32_stdout(mem + (_w6 & 0), min_us) in
  let _w8 = sys_write(1, " p50_us=", 8 + (_w7 & 0)) in
  let _w9 = p_write_u32_stdout(mem + (_w8 & 0), p50_us) in
  let _wa = sys_write(1, " p95_us=", 8 + (_w9 & 0)) in
  let _wb = p_write_u32_stdout(mem + (_wa & 0), p95_us) in
  let _wc = sys_write(1, " max_us=", 8 + (_wb & 0)) in
  let _wd = p_write_u32_stdout(mem + (_wc & 0), max_us) in
  let _we = sys_write(1, " salt=", 6 + (_wd & 0)) in
  let _wf = p_write_u32_stdout(mem + (_we & 0), salt_v) in
  let _wg = sys_write(1, " zero_libc=1\n", 13 + (_wf & 0)) in
  (pass == 1 ? 0 : 1) + (_wg & 0);

effect(mmap, fs_ro, clock_gettime, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Parse probe target args, benchmark round-trips, and run tamper matrix.
fn p_run_target(mem:int, n:int, a2:int) -> int =
  let ilen = p_parse_ipv4(mem, a2, n) in
  ilen < 0 ? 4 :
  (let a3 = a2 + ilen + 1 in
   a3 >= n ? 4 :
   (let port = p_parse_u32(mem, a3, n) in
    (port < 1 || port > 65535) ? 4 :
    (let a4 = a3 + bslice_get_u32_le(mem, 4180) + 1 in
     let it_raw = a4 < n ? p_parse_u32(mem, a4, n) : 40 in
     (it_raw < 1 || it_raw > 512) ? 4 :
     (let a5 = a4 < n ? (a4 + bslice_get_u32_le(mem, 4180) + 1) : n in
      let salt_raw = a5 < n ? p_parse_u32(mem, a5, n) : 138580 in
      salt_raw < 0 ? 4 :
      (let sa = mem + 4208 in
       let _f0 = buf_set_byte(sa, 0, 2) in
       let _f1 = buf_set_byte(sa, 1, 0) in
       let _p0 = buf_set_byte(sa, 2, (port >> 8) & 255) in
       let _p1 = buf_set_byte(sa, 3, port & 255) in
       let _i0 = buf_set_byte(sa, 4, buf_byte(mem, 4200) & 255) in
       let _i1 = buf_set_byte(sa, 5, buf_byte(mem, 4201) & 255) in
       let _i2 = buf_set_byte(sa, 6, buf_byte(mem, 4202) & 255) in
       let _i3 = buf_set_byte(sa, 7, buf_byte(mem, 4203) & 255) in
       let _z0 = p_put_u32(sa, 8, 0) in
       let _z1 = p_put_u32(sa, 12, 0) in
       let _si = p_put_u32(mem, 4188, salt_raw) in
       let _sn = p_put_u32(mem, 4176, it_raw) in
       let ok_cnt = iterate(p_bench_step, it_raw, 0 + ((_f0 + _f1 + _p0 + _p1 + _i0 + _i1 + _i2 + _i3 + _z0 + _z1 + _si + _sn) & 0), mem) in
       let neg_cnt = p_run_neg_matrix(mem) in
       let _sn2 = p_put_u32(mem, 4176, it_raw) in
       let _so = iterate(p_sort_outer_step, it_raw, 0 + (_sn2 & 0), mem) in
       let _sok = p_put_u32(mem, 4368, ok_cnt) in
       let _sng = p_put_u32(mem, 4372, neg_cnt) in
       p_emit_line(mem + ((_so + _sok + _sng) & 0)))))));

effect(mmap)
/// [gssr_lru_dispatch] Match exact NUL-terminated "--probe-tcp" at buf[i..n).
fn gssr_is_probe_tcp_flag(buf:int, i:int, n:int) -> int =
  (i + 12 > n) ? 0 :
  (((buf_byte(buf, i + 0) & 255) == 45 &&
    (buf_byte(buf, i + 1) & 255) == 45 &&
    (buf_byte(buf, i + 2) & 255) == 112 &&
    (buf_byte(buf, i + 3) & 255) == 114 &&
    (buf_byte(buf, i + 4) & 255) == 111 &&
    (buf_byte(buf, i + 5) & 255) == 98 &&
    (buf_byte(buf, i + 6) & 255) == 101 &&
    (buf_byte(buf, i + 7) & 255) == 45 &&
    (buf_byte(buf, i + 8) & 255) == 116 &&
    (buf_byte(buf, i + 9) & 255) == 99 &&
    (buf_byte(buf, i + 10) & 255) == 112 &&
    (buf_byte(buf, i + 11) & 255) == 0) ? 1 : 0);

effect(mmap)
/// [gssr_lru_dispatch] Unused helper retained for cmdline copy parity.
fn gssr_copy_cmd_step(acc:int, i:int, mem:int) -> int =
  let b = buf_byte(mem + 65536, i) & 255 in
  buf_set_byte(mem + 69632, i, b) & 0;

effect(mmap, fs_ro, clock_gettime, net_tcp, read, write, close)
/// [gssr_lru_dispatch] Entry point for --probe-tcp mode using isolated 128 KiB arena.
fn gssr_exec_probe_tcp() -> int =
  let mem = sys_mmap_rw(131072) in
  mem < 0 ? 1 :
  (let pbuf = mem + 4096 in
   let _w = p_write_cmdline_path(pbuf) in
   let fd = sys_openat(0 - 100, pbuf + (_w & 0), 131072, 0) in
   let nr = fd < 0 ? 0 : sys_read(fd, mem, 4094) in
   let _c = fd < 0 ? 0 : sys_close(fd) in
   let n = nr > 0 ? nr : 0 in
   let _z = buf_set_byte(mem, n, 0) in
   let a1 = iterate(p_find_nul_step, n + 1 + ((_c + _z) & 0), 0, mem) in
   (a1 == 0 || a1 >= n) ? 4 : p_run_target(mem, n, a1 + 12));

effect(mmap, clock_gettime, net_tcp, fs_ro, fs_rw, read, write, close)
/// Entry point for the GSSR LRU dispatch worker binary.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  mem < 0 ? 1 :
  (let env_rc = gssr_check_env(mem) in
   env_rc != 0 ? env_rc :
   (let mode = gssr_parse_cli(mem) in
    mode == 2 ? 64 :
    (mode == 3 ? 4 :
     (mode == 5 ? gssr_exec_probe_tcp() :
     (mode == 4 ? gssr_run_listen_tcp(mem) :
     (mode == 1 ? gssr_run_listen(mem) :
      ((gssr_admit(1, 12, 25, 1000, 1200) == 1 &&
        gssr_admit(0, 12, 25, 1000, 1200) == 0 &&
        gssr_admit(0, 12, 2, 1000, 1200) == 1 &&
        gssr_compute(10, 17, 1, 95, 90) == 27 &&
        gssr_compute(10, 17, 0, 95, 90) == -1 &&
        gssr_compute(10, 17, 0, 50, 90) == 249 &&
        gssr_frame_ok(41, 41, 64) == 1 &&
        gssr_frame_ok(40, 41, 64) == 0 &&
        gssr_frame_ok(80, 41, 64) == 0) ? 0 : 1)))))));
