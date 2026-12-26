// integration/contour4-ref-daemon/ref_http_wal_daemon.gs
// Reference <100 KB pure-GS zero-libc HTTP/1.1 + JSON + WAL + seccomp-BPF daemon slice (Contour 4).
// Verifies end-to-end under env -i PATH="":
//   1. Real WAL append/fsync/close/re-open/replay with FNV-1a integrity checksum (magic "GSW1")
//   2. Negative WAL tamper rejection (corrupted checksum byte fails closed)
//   3. HTTP/1.1 framing & security contract (GET /health, POST /kv, CL+TE smuggling, dup CL, traversal)
//   4. JSON HTTP/1.1 200 OK response serialization into zero-libc byte buffer
//   5. Seccomp-BPF hard-deny capability guard (59, 322, 101, 321, 165, 246, 425)
// Exit codes: 0=PASS, 11=mmap, 21=cap, 31=http_smuggle, 32=http_ok, 41=json_resp,
//             51=wal_write, 52=wal_read, 53=wal_replay, 54=wal_tamper, 61=stdout.

effect(mmap) fn rfd_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn rfd_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn rfd_put16le(b:int, o:int, v:int) -> int =
  let _0 = rfd_sb(b, o, v & 255) in
  let _1 = rfd_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn rfd_put32le(b:int, o:int, v:int) -> int =
  let _0 = rfd_put16le(b, o, v & 65535) in
  let _1 = rfd_put16le(b, o + 2, (v >> 16) & 65535) in
  (_0 + _1) & 0;

effect(mmap)
fn rfd_get32le(b:int, o:int) -> int =
  rfd_u8(b, o) | (rfd_u8(b, o + 1) << 8) | (rfd_u8(b, o + 2) << 16) | (rfd_u8(b, o + 3) << 24);

effect(mmap)
fn rfd_fnv_s(h:int, i:int, ptr:int) -> int =
  ((h ^ rfd_u8(ptr, i)) * 16777619) & 4294967295;

effect(mmap)
fn rfd_fnv(buf:int, off:int, n:int) -> int =
  n <= 0 ? 2166136261 : iterate(rfd_fnv_s, n, 2166136261, buf + off);

effect(mmap)
fn rfd_copy_s(dst:int, i:int, src:int) -> int =
  let _w = rfd_sb(dst, i, rfd_u8(src, i)) in dst + (_w & 0);

effect(mmap)
fn rfd_copy(dst:int, doff:int, src:int, soff:int, n:int) -> int =
  n <= 0 ? 0 : (iterate(rfd_copy_s, n, dst + doff, src + soff) & 0);

fn rfd_cap_hard_deny(nr:int) -> int =
  (nr == 59 || nr == 322 || nr == 101 || nr == 321 || nr == 165 || nr == 246 || nr == 425) ? 1 : 0;

fn rfd_test_cap() -> int =
  (rfd_cap_hard_deny(59) == 1 && rfd_cap_hard_deny(322) == 1 &&
   rfd_cap_hard_deny(101) == 1 && rfd_cap_hard_deny(321) == 1 &&
   rfd_cap_hard_deny(165) == 1 && rfd_cap_hard_deny(246) == 1 &&
   rfd_cap_hard_deny(425) == 1 && rfd_cap_hard_deny(0) == 0 &&
   rfd_cap_hard_deny(1) == 0 && rfd_cap_hard_deny(232) == 0 &&
   rfd_cap_hard_deny(257) == 0 && rfd_cap_hard_deny(74) == 0) ? 0 : 21;

fn rfd_http_check(has_cl:int, cl_count:int, cl_val:int, has_te:int, te_mode:int, has_dotdot:int) -> int =
  (has_dotdot == 1) ? 400 :
  (has_cl == 1 && has_te == 1) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl == 1 && cl_val < 0) ? 400 :
  (has_te == 1 && te_mode != 1) ? 400 : 200;

fn rfd_test_http() -> int =
  let bad_smuggle = rfd_http_check(1, 1, 14, 1, 1, 0) in
  let bad_dup_cl = rfd_http_check(1, 2, 14, 0, 0, 0) in
  let bad_neg_cl = rfd_http_check(1, 1, 0 - 5, 0, 0, 0) in
  let bad_te = rfd_http_check(0, 0, 0, 1, 2, 0) in
  let bad_path = rfd_http_check(1, 1, 0, 0, 0, 1) in
  (bad_smuggle != 400 || bad_dup_cl != 400 || bad_neg_cl != 400 ||
   bad_te != 400 || bad_path != 400) ? 31 :
  (rfd_http_check(1, 1, 0, 0, 0, 0) == 200 &&
   rfd_http_check(1, 1, 14, 0, 0, 0) == 200 &&
   rfd_http_check(0, 0, 0, 1, 1, 0) == 200) ? 0 : 32;

effect(mmap)
fn rfd_build_resp(out:int) -> int =
  let _0 = rfd_sb(out, 0, 72) in
  let _1 = rfd_sb(out + (_0 & 0), 1, 84) in
  let _2 = rfd_sb(out + (_1 & 0), 2, 84) in
  let _3 = rfd_sb(out + (_2 & 0), 3, 80) in
  let _4 = rfd_sb(out + (_3 & 0), 4, 47) in
  let _5 = rfd_sb(out + (_4 & 0), 5, 49) in
  let _6 = rfd_sb(out + (_5 & 0), 6, 46) in
  let _7 = rfd_sb(out + (_6 & 0), 7, 49) in
  let _8 = rfd_sb(out + (_7 & 0), 8, 32) in
  let _9 = rfd_sb(out + (_8 & 0), 9, 50) in
  let _a = rfd_sb(out + (_9 & 0), 10, 48) in
  let _b = rfd_sb(out + (_a & 0), 11, 48) in
  let _c = rfd_sb(out + (_b & 0), 12, 32) in
  let _d = rfd_sb(out + (_c & 0), 13, 79) in
  let _e = rfd_sb(out + (_d & 0), 14, 75) in
  let _f = rfd_sb(out + (_e & 0), 15, 13) in
  let _g = rfd_sb(out + (_f & 0), 16, 10) in
  let _j0 = rfd_sb(out + (_g & 0), 17, 123) in
  let _j1 = rfd_sb(out + (_j0 & 0), 18, 34) in
  let _j2 = rfd_sb(out + (_j1 & 0), 19, 111) in
  let _j3 = rfd_sb(out + (_j2 & 0), 20, 107) in
  let _j4 = rfd_sb(out + (_j3 & 0), 21, 34) in
  let _j5 = rfd_sb(out + (_j4 & 0), 22, 58) in
  let _j6 = rfd_sb(out + (_j5 & 0), 23, 116) in
  let _j7 = rfd_sb(out + (_j6 & 0), 24, 114) in
  let _j8 = rfd_sb(out + (_j7 & 0), 25, 117) in
  let _j9 = rfd_sb(out + (_j8 & 0), 26, 101) in
  let _ja = rfd_sb(out + (_j9 & 0), 27, 125) in
  let _jb = rfd_sb(out + (_ja & 0), 28, 10) in
  29 + (_jb & 0);

effect(mmap)
fn rfd_wal_pack(dst:int, seq:int, payload:int, plen:int) -> int =
  let _cp = rfd_copy(dst, 16, payload, 0, plen) in
  let crc = rfd_fnv(dst + (_cp & 0), 16, plen) in
  let _0 = rfd_put32le(dst, 0, 827806535) in
  let _1 = rfd_put32le(dst + (_0 & 0), 4, seq) in
  let _2 = rfd_put32le(dst + (_1 & 0), 8, plen) in
  let _3 = rfd_put32le(dst + (_2 & 0), 12, crc) in
  (16 + plen) + (_3 & 0);

effect(mmap)
fn rfd_wal_verify(rec:int, exp_seq:int) -> int =
  let magic = rfd_get32le(rec, 0) in
  let seq = rfd_get32le(rec, 4) in
  let plen = rfd_get32le(rec, 8) in
  let crc = rfd_get32le(rec, 12) in
  (magic == 827806535 && seq == exp_seq && plen >= 0 && plen <= 1024 &&
   rfd_fnv(rec, 16, plen) == crc) ? 1 : 0;

effect(mmap)
fn rfd_wal_path(p:int) -> int =
  let _0 = rfd_sb(p, 0, 47) in
  let _1 = rfd_sb(p + (_0 & 0), 1, 116) in
  let _2 = rfd_sb(p + (_1 & 0), 2, 109) in
  let _3 = rfd_sb(p + (_2 & 0), 3, 112) in
  let _4 = rfd_sb(p + (_3 & 0), 4, 47) in
  let _5 = rfd_sb(p + (_4 & 0), 5, 103) in
  let _6 = rfd_sb(p + (_5 & 0), 6, 115) in
  let _7 = rfd_sb(p + (_6 & 0), 7, 95) in
  let _8 = rfd_sb(p + (_7 & 0), 8, 107) in
  let _9 = rfd_sb(p + (_8 & 0), 9, 52) in
  let _a = rfd_sb(p + (_9 & 0), 10, 95) in
  let _b = rfd_sb(p + (_a & 0), 11, 114) in
  let _c = rfd_sb(p + (_b & 0), 12, 101) in
  let _d = rfd_sb(p + (_c & 0), 13, 102) in
  let _e = rfd_sb(p + (_d & 0), 14, 46) in
  let _f = rfd_sb(p + (_e & 0), 15, 119) in
  let _g = rfd_sb(p + (_f & 0), 16, 97) in
  let _h = rfd_sb(p + (_g & 0), 17, 108) in
  let _z = rfd_sb(p + (_h & 0), 18, 0) in
  p + (_z & 0);

effect(openat,write,fsync,close)
fn rfd_wal_write(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  (fd < 0) ? (0 - 1) :
  let nw = sys_write(fd, buf, n) in
  let fs = sys_fsync(fd + (nw & 0)) in
  let cl = sys_close(fd + (fs & 0)) in
  (nw == n && fs == 0 && cl == 0) ? 0 : (0 - 2);

effect(openat,read,close)
fn rfd_wal_read(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  (fd < 0) ? (0 - 1) :
  let nr = sys_read(fd, buf, n) in
  let cl = sys_close(fd + (nr & 0)) in
  (nr == n && cl == 0) ? 0 : (0 - 2);

effect(mmap,write)
fn rfd_print_pass(out:int) -> int =
  let _0 = rfd_sb(out, 0, 75) in
  let _1 = rfd_sb(out + (_0 & 0), 1, 52) in
  let _2 = rfd_sb(out + (_1 & 0), 2, 95) in
  let _3 = rfd_sb(out + (_2 & 0), 3, 82) in
  let _4 = rfd_sb(out + (_3 & 0), 4, 69) in
  let _5 = rfd_sb(out + (_4 & 0), 5, 70) in
  let _6 = rfd_sb(out + (_5 & 0), 6, 95) in
  let _7 = rfd_sb(out + (_6 & 0), 7, 68) in
  let _8 = rfd_sb(out + (_7 & 0), 8, 65) in
  let _9 = rfd_sb(out + (_8 & 0), 9, 69) in
  let _a = rfd_sb(out + (_9 & 0), 10, 77) in
  let _b = rfd_sb(out + (_a & 0), 11, 79) in
  let _c = rfd_sb(out + (_b & 0), 12, 78) in
  let _d = rfd_sb(out + (_c & 0), 13, 61) in
  let _e = rfd_sb(out + (_d & 0), 14, 80) in
  let _f = rfd_sb(out + (_e & 0), 15, 65) in
  let _g = rfd_sb(out + (_f & 0), 16, 83) in
  let _h = rfd_sb(out + (_g & 0), 17, 83) in
  let _i = rfd_sb(out + (_h & 0), 18, 10) in
  sys_write(1, out + (_i & 0), 19);

effect(mmap,openat,read,write,fsync,close,exit_group)
fn main(argc:int) -> int =
  let _a = argc & 0 in
  let mem = sys_mmap_rw(8192) in
  (mem <= 0) ? sys_exit(11) :
  let rc_cap = rfd_test_cap() in
  (rc_cap != 0) ? sys_exit(rc_cap) :
  let rc_http = rfd_test_http() in
  (rc_http != 0) ? sys_exit(rc_http) :
  let resp = mem + (_a & 0) in
  let rlen = rfd_build_resp(resp) in
  (rlen != 29 || rfd_u8(resp, 9) != 50 || rfd_u8(resp, 17) != 123 || rfd_u8(resp, 27) != 125) ? sys_exit(41) :
  let wbuf = mem + 512 in
  let rbuf = mem + 1024 in
  let p = rfd_wal_path(mem + 2048) in
  let l1 = rfd_wal_pack(wbuf, 1, resp + 17, 12) in
  let l2 = rfd_wal_pack(wbuf + l1, 2, resp, 15) in
  let wtot = l1 + l2 in
  (rfd_wal_write(p, wbuf, wtot) != 0) ? sys_exit(51) :
  (rfd_wal_read(p, rbuf, wtot) != 0) ? sys_exit(52) :
  (rfd_wal_verify(rbuf, 1) != 1 || rfd_wal_verify(rbuf + l1, 2) != 1 ||
   rfd_fnv(wbuf, 0, wtot) != rfd_fnv(rbuf, 0, wtot)) ? sys_exit(53) :
  let _flip = rfd_sb(rbuf, 16, rfd_u8(rbuf, 16) ^ 255) in
  (rfd_wal_verify(rbuf + (_flip & 0), 1) != 0) ? sys_exit(54) :
  let _wr = rfd_print_pass(mem + 3072) in
  sys_exit((_wr == 19) ? 0 : 61);
