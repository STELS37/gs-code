import "gs_ob_common.gs"
import "std/slice.gs"

// tools/gs-canon/gs_target_router.gs
// Migrated rd32/rd64/wr32/wr64/cstr_len onto std/slice.gs (--dep std/slice.gs).
// Pure-GS Zero-Libc Multi-Target Capability Router (DET=1, zero_libc=1)
// Enforces fail-closed platform capability contracts before codegen and across gs.projects.jsonl.
// Capability bitmask:
//   bit 0 (  1): compute          (pure deterministic math/state, audio buffer synthesis)
//   bit 1 (  2): fs_ro            (openat/read/close)
//   bit 2 (  4): fs_rw            (write/rename/unlink; storage_cas = fs_ro|fs_rw = 6)
//   bit 3 (  8): net_tcp          (socket/connect/bind/accept)
//   bit 4 ( 16): net_udp          (sendto/recvfrom)
//   bit 5 ( 32): clock            (clock_gettime/timers, frame_budget_ms)
//   bit 6 ( 64): proc_exec        (vfork/execve/wait4/pipe2)
//   bit 7 (128): seccomp_landlock (prctl/seccomp/landlock)
//   bit 8 (256): wasm_linear_mem  (WASM linear memory host)
//   bit 9 (512): frame_surface    (interactive graphics/audio surface)
// Subcommands:
//   --selftest
//   check <target> <req_mask>
//   check-file <target> <file.gs>
//   check-projects <gs.projects.jsonl>

/// gs_target_router: sset (st, idx, v) -> int = (st + (bslice_put_u64_le(st, idx * 8, v) & 0));.
fn sset(st:int, idx:int, v:int) -> int = (st + (buf_set_u64(st, idx * 8, v) & 0));


/// gs_target_router: parse uint (p) -> int =.
fn parse_uint(p:int) -> int =
  let r = iterate(parse_uint_step, 10, 0, p) in
  r < 0 ? (0 - r - 1) : r;

/// gs_target_router: ob put (st, b) -> int =.
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 4000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);





effect(write, mmap)

// Target capability matrix (fail-closed: unknown target returns -1)
// x86_64-linux : 1|2|4|8|16|32|64|128 = 255 (headless full Linux zero-libc)
// aarch64-linux: 1|2|32               = 35  (compute + fs_ro + clock proven via QEMU)
// wasm32       : 1|256                = 257 (compute + wasm_linear_mem proven via GSE4)
// web          : 1|256|512            = 769 (compute + wasm_linear_mem + frame_surface)
// android      : 1|32|512             = 545 (planned: compute + clock + frame_surface)
/// gs_target_router: target sup mask (p) -> int =.
fn target_sup_mask(p:int) -> int =
  let c0 = ub(p, 0) in
  let c1 = ub(p, 1) in
  let c2 = ub(p, 2) in
  (c0 == 120 && c1 == 56 && c2 == 54) ? 255 :
  (c0 == 97 && c1 == 97 && c2 == 114) ? 35 :
  (c0 == 119 && c1 == 97 && c2 == 115) ? 257 :
  (c0 == 119 && c1 == 101 && c2 == 98) ? 769 :
  (c0 == 97 && c1 == 110 && c2 == 100) ? 545 : (0 - 1);

/// gs_target_router: cap name mask ext (ln, c0, c1, c2, ...) -> int =.
fn cap_name_mask_ext(ln:int, c0:int, c1:int, c2:int, c4:int) -> int =
  (ln == 7 && c0 == 101 && c1 == 102 && c2 == 102) ? 1 :       // effects
  (ln == 9 && c0 == 105 && c1 == 111 && c2 == 95) ? 1 :        // io_framed
  (ln == 7 && c0 == 115 && c1 == 116 && c2 == 111) ? 4 :       // storage
  (ln == 7 && c0 == 110 && c1 == 101 && c4 == 111) ? 8 :       // network
  (ln == 11 && c0 == 116 && c1 == 105 && c2 == 109) ? 32 :     // timers_time
  (ln == 13 && c0 == 108 && c1 == 105 && c2 == 110) ? 256 :    // linear_memory
  (ln == 8 && c0 == 103 && c1 == 114 && c2 == 97) ? 512 :      // graphics
  (0 - 1);

// Capability string to bitmask (passport + ci/platform-capabilities.json; unknown returns -1)
/// gs_target_router: cap name mask (buf, p, ln) -> int =.
fn cap_name_mask(buf:int, p:int, ln:int) -> int =
  ln <= 0 ? (0 - 1) :
  let c0 = ub(buf, p) in
  let c1 = ln > 1 ? ub(buf, p + 1) : 0 in
  let c2 = ln > 2 ? ub(buf, p + 2) : 0 in
  let c3 = ln > 3 ? ub(buf, p + 3) : 0 in
  let c4 = ln > 4 ? ub(buf, p + 4) : 0 in
  let c6 = ln > 6 ? ub(buf, p + 6) : 0 in
  (ln == 7 && c0 == 99 && c1 == 111 && c2 == 109) ? 1 :        // compute
  (ln == 5 && c0 == 97 && c1 == 117 && c2 == 100) ? 1 :        // audio (deterministic buf)
  (ln == 5 && c0 == 102 && c1 == 115 && c3 == 114) ? 2 :       // fs_ro
  (ln == 5 && c0 == 102 && c1 == 115 && c3 == 119) ? 4 :       // fs_rw
  (ln == 11 && c0 == 115 && c1 == 116 && c2 == 111) ? 6 :      // storage_cas (fs_ro|fs_rw)
  (ln == 7 && c0 == 110 && c1 == 101 && c4 == 116) ? 8 :       // net_tcp
  (ln == 7 && c0 == 110 && c1 == 101 && c4 == 117) ? 16 :      // net_udp
  (ln == 5 && c0 == 99 && c1 == 108 && c2 == 111) ? 32 :       // clock
  (ln == 15 && c0 == 102 && c1 == 114 && c6 == 98) ? 32 :      // frame_budget_ms
  (ln == 9 && c0 == 112 && c1 == 114 && c2 == 111) ? 64 :      // proc_exec
  (ln == 16 && c0 == 115 && c1 == 101 && c2 == 99) ? 128 :     // seccomp_landlock
  (ln == 15 && c0 == 119 && c1 == 97 && c2 == 115) ? 256 :     // wasm_linear_mem
  (ln == 13 && c0 == 102 && c1 == 114 && c6 == 115) ? 512 :    // frame_surface
  cap_name_mask_ext(ln, c0, c1, c2, c4);

// Read file into st + 8192 (up to 524288 B)
effect(read, mmap)
/// gs_target_router: read fd step (acc, i, st) -> int =.
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 8192 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n;

effect(openat, read, close, mmap)
/// gs_target_router: read file (st, path) -> int =.
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

/// gs_target_router: m4 (buf, pos, n, a, ...) -> int =.
fn m4(buf:int, pos:int, n:int, a:int, b:int, c:int, d:int) -> int =
  (pos + 4 <= n && ub(buf, pos) == a && ub(buf, pos + 1) == b && ub(buf, pos + 2) == c && ub(buf, pos + 3) == d) ? 1 : 0;

/// gs_target_router: m2 (buf, pos, n, a, ...) -> int =.
fn m2(buf:int, pos:int, n:int, a:int, b:int) -> int =
  (pos + 2 <= n && ub(buf, pos) == a && ub(buf, pos + 1) == b) ? 1 : 0;

/// gs_target_router: m3 (buf, pos, n, a, ...) -> int =.
fn m3(buf:int, pos:int, n:int, a:int, b:int, c:int) -> int =
  (pos + 3 <= n && ub(buf, pos) == a && ub(buf, pos + 1) == b && ub(buf, pos + 2) == c) ? 1 : 0;

/// gs_target_router: scan sys tok (buf, i, n) -> int =.
fn scan_sys_tok(buf:int, i:int, n:int) -> int =
  m4(buf, i, n, 115, 121, 115, 95) == 0 ? 0 :
  (m4(buf, i + 4, n, 111, 112, 101, 110) == 1 ? 2 : 0) |
  (m4(buf, i + 4, n, 115, 111, 99, 107) == 1 ? 8 : 0) |
  (m4(buf, i + 4, n, 115, 101, 110, 100) == 1 ? 16 : 0) |
  (m4(buf, i + 4, n, 99, 108, 111, 99) == 1 ? 32 : 0) |
  ((m4(buf, i + 4, n, 101, 120, 101, 99) == 1 || m4(buf, i + 4, n, 102, 111, 114, 107) == 1 || m4(buf, i + 4, n, 118, 102, 111, 114) == 1) ? 64 : 0) |
  (m4(buf, i + 4, n, 115, 101, 99, 99) == 1 ? 128 : 0);

/// gs_target_router: scan gs tok (buf, i, n) -> int =.
fn scan_gs_tok(buf:int, i:int, n:int) -> int =
  m3(buf, i, n, 103, 115, 95) == 0 ? 0 :
  let j = i + 3 in
  let st_b = ((m4(buf, j, n, 102, 105, 108, 101) == 1 && m4(buf, j + 4, n, 95, 111, 112, 101) == 1) ||
              (m4(buf, j, n, 109, 109, 97, 112) == 1 && m3(buf, j + 4, n, 95, 107, 118) == 1) ||
              (m4(buf, j, n, 115, 121, 115, 99) == 1 && m4(buf, j + 4, n, 97, 108, 108, 95) == 1)) ? 4 : 0 in
  let net_b = ((m4(buf, j, n, 104, 116, 116, 112) == 1 && j + 4 < n && ub(buf, j + 4) == 95) ||
               m3(buf, j, n, 119, 115, 95) == 1 ||
               m4(buf, j, n, 116, 99, 112, 95) == 1 ||
               m4(buf, j, n, 116, 108, 115, 95) == 1) ? 8 : 0 in
  let tm_b = ((m4(buf, j, n, 99, 108, 111, 99) == 1 && m4(buf, j + 4, n, 107, 95, 110, 115) == 1) ||
              (m4(buf, j, n, 116, 105, 109, 101) == 1 && m2(buf, j + 4, n, 114, 95) == 1)) ? 32 : 0 in
  let gr_b = ((m4(buf, j, n, 100, 114, 97, 119) == 1 && j + 4 < n && ub(buf, j + 4) == 95) ||
              (m4(buf, j, n, 112, 110, 103, 95) == 1 && m4(buf, j + 4, n, 101, 110, 99, 111) == 1) ||
              (m4(buf, j, n, 114, 97, 115, 116) == 1 && m3(buf, j + 4, n, 101, 114, 95) == 1)) ? 512 : 0 in
  let au_b = ((m4(buf, j, n, 97, 117, 100, 105) == 1 && m2(buf, j + 4, n, 111, 95) == 1) ||
              (m4(buf, j, n, 112, 99, 109, 95) == 1 && m4(buf, j + 4, n, 119, 114, 105, 116) == 1)) ? 1024 : 0 in
  st_b | net_b | tm_b | gr_b | au_b;

/// gs_target_router: scan misc tok (buf, i, n, c0) -> int =.
fn scan_misc_tok(buf:int, i:int, n:int, c0:int) -> int =
  c0 == 102 ? (m3(buf, i, n, 102, 115, 95) == 1 && (m4(buf, i + 3, n, 114, 101, 97, 100) == 1 || (m4(buf, i + 3, n, 119, 114, 105, 116) == 1 && i + 7 < n && ub(buf, i + 7) == 101)) ? 4 : 0) :
  c0 == 110 ? (m4(buf, i, n, 110, 101, 116, 95) == 1 && m4(buf, i + 4, n, 117, 110, 105, 120) == 1 ? 8 : 0) :
  c0 == 101 ? (m4(buf, i, n, 101, 112, 111, 108) == 1 && m4(buf, i + 4, n, 108, 95, 119, 97) == 1 && m2(buf, i + 8, n, 105, 116) == 1 ? 8 : 0) :
  c0 == 99  ? (m4(buf, i, n, 99, 108, 111, 99) == 1 && m4(buf, i + 4, n, 107, 95, 103, 101) == 1 && m4(buf, i + 8, n, 116, 116, 105, 109) == 1 ? 32 : 0) : 0;

// Single-pass capability inference: direct syscalls + ALL AUTO_CAP_PATTERNS from gs-multi-target-router.py
// Slots: 10=n, 11=mask
/// gs_target_router: scan caps step (acc, i, st) -> int =.
fn scan_caps_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 10) in
  i >= n ? acc :
  let buf = st + 8192 in
  let c0 = ub(buf, i) in
  (c0 != 115 && c0 != 103 && c0 != 110 && c0 != 101 && c0 != 102 && c0 != 99) ? acc :
  let m = sget(st, 11) in
  let add = c0 == 115 ? scan_sys_tok(buf, i, n) : c0 == 103 ? scan_gs_tok(buf, i, n) : scan_misc_tok(buf, i, n, c0) in
  let nm = m | add in
  let s1 = nm != m ? sset(st, 11, nm) : st in
  acc + (s1 & 0);

/// gs_target_router: scan buf mask (st, len) -> int =.
fn scan_buf_mask(st:int, len:int) -> int =
  let s0 = sset(sset(st, 10, len), 11, 1) in
  let r = iterate(scan_caps_step, len, 0, s0) in
  sget(s0 + (r & 0), 11);

// === check-projects <gs.projects.jsonl> ===
// Slots: 20=ls, 21=le, 22=cap_pos, 23=tgt_pos, 24=req_mask, 25=line_err, 26=in_q, 27=q_start
//        28=kv_stage(0=key,1=colon,2=val), 29=key_start, 30=v_cnt, 31=total_n, 32=total_v, 33=total_f, 34=cur_pos, 35=file_len
/// gs_target_router: find keys step (acc, i, st) -> int =.
fn find_keys_step(acc:int, i:int, st:int) -> int =
  let ls = sget(st, 20) in
  let le = sget(st, 21) in
  let p = ls + i in
  p >= le ? acc :
  let buf = st + 8192 in
  // Match "capabilities":[  -> "cap + abil + itie + s":[
  let is_cap = (sget(st, 22) < 0 && m4(buf, p, le, 34, 99, 97, 112) == 1 && m4(buf, p + 4, le, 97, 98, 105, 108) == 1 && m4(buf, p + 12, le, 115, 34, 58, 91) == 1) ? 1 : 0 in
  let s1 = is_cap == 1 ? sset(st, 22, p + 16) : st in
  // Match "targets":{ -> "tar + gets + ":{
  let is_tgt = (sget(s1, 23) < 0 && m4(buf, p, le, 34, 116, 97, 114) == 1 && m4(buf, p + 4, le, 103, 101, 116, 115) == 1 && ub(buf, p + 8) == 34 && ub(buf, p + 9) == 58 && ub(buf, p + 10) == 123) ? 1 : 0 in
  let s2 = is_tgt == 1 ? sset(s1, 23, p + 11) : s1 in
  acc + (s2 & 0);

/// gs_target_router: parse caps arr step (acc, i, st) -> int =.
fn parse_caps_arr_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let le = sget(st, 21) in
  let p = sget(st, 22) + i in
  p >= le ? 1 :
  let buf = st + 8192 in
  let c = ub(buf, p) in
  let in_q = sget(st, 26) in
  in_q == 0 ? (
    c == 93 ? 1 : // ']' end of array
    c == 34 ? (let u = sset(sset(st, 26, 1), 27, p + 1) in 0 + (u & 0)) : 0
  ) : (
    c == 34 ? (
      let qs = sget(st, 27) in
      let cm = cap_name_mask(buf, qs, p - qs) in
      let s1 = cm < 0 ? sset(st, 25, 1) : sset(st, 24, sget(st, 24) | cm) in
      let s2 = sset(s1, 26, 0) in
      0 + (s2 & 0)
    ) : 0
  );

/// gs_target_router: parse tgts obj step (acc, i, st) -> int =.
fn parse_tgts_obj_step(acc:int, i:int, st:int) -> int =
  acc != 0 ? acc :
  let le = sget(st, 21) in
  let p = sget(st, 23) + i in
  p >= le ? 1 :
  let buf = st + 8192 in
  let c = ub(buf, p) in
  let in_q = sget(st, 26) in
  let stg = sget(st, 28) in
  in_q == 0 ? (
    c == 125 ? 1 : // '}' end of targets object
    c == 34 ? (let u = sset(sset(st, 26, 1), 27, p + 1) in 0 + (u & 0)) : 0
  ) : (
    c == 34 ? (
      let qs = sget(st, 27) in
      let s0 = sset(st, 26, 0) in
      stg == 0 ? (
        // Finished key string -> save key_start, expect value next
        let s1 = sset(sset(s0, 29, qs), 28, 1) in
        0 + (s1 & 0)
      ) : (
        // Finished value string -> if "verified" (v,e,r), verify target capability mask!
        let is_ver = (p - qs == 8 && ub(buf, qs) == 118 && ub(buf, qs + 1) == 101 && ub(buf, qs + 2) == 114) ? 1 : 0 in
        let s1 = is_ver == 1 ? (
          let sup = target_sup_mask(buf + sget(s0, 29)) in
          let req = sget(s0, 24) in
          let ok = (sup >= 0 && (req & (2047 - sup)) == 0) ? 1 : 0 in
          let s_a = sset(s0, 30, sget(s0, 30) + 1) in
          ok == 1 ? s_a : sset(s_a, 25, 1)
        ) : s0 in
        let s2 = sset(s1, 28, 0) in
        0 + (s2 & 0)
      )
    ) : 0
  );

// Verify single JSONL line [ls, le) in st+8192. Returns 1 if PASS, 0 if FAIL.
/// gs_target_router: check project line [effect(pure, mmap)] (st, ls, le) -> int =.
effect(pure, mmap) fn check_project_line(st:int, ls:int, le:int) -> int =
  let s0 = sset(sset(sset(sset(st, 20, ls), 21, le), 22, 0 - 1), 23, 0 - 1) in
  let s1 = sset(sset(sset(sset(s0, 24, 0), 25, 0), 26, 0), 30, 0) in
  let r0 = iterate(find_keys_step, le - ls, 0, s1) in
  let s2 = s1 + (r0 & 0) in
  let cp = sget(s2, 22) in
  let tp = sget(s2, 23) in
  (cp < 0 || tp < 0) ? 0 :
  let r1 = iterate(parse_caps_arr_step, le - cp, 0, sset(s2, 26, 0)) in
  let s3 = s2 + (r1 & 0) in
  let r2 = iterate(parse_tgts_obj_step, le - tp, 0, sset(sset(s3, 26, 0), 28, 0)) in
  let s4 = s3 + (r2 & 0) in
  (sget(s4, 25) == 0 && sget(s4, 24) > 0 && sget(s4, 30) > 0) ? 1 : 0;

/// gs_target_router: find nl step (acc, i, st) -> int =.
fn find_nl_step(acc:int, i:int, st:int) -> int =
  acc >= 0 ? acc :
  let flen = sget(st, 35) in
  let p = sget(st, 34) + i in
  p >= flen ? flen :
  ub(st + 8192, p) == 10 ? p : (0 - 1);

/// gs_target_router: projects line step (acc, i, st) -> int =.
fn projects_line_step(acc:int, i:int, st:int) -> int =
  let pos = sget(st, 34) in
  let flen = sget(st, 35) in
  pos >= flen ? acc :
  let nl = iterate(find_nl_step, 4096, 0 - 1, st) in
  let le = nl < 0 ? flen : nl in
  let nxt = le < flen ? (le + 1) : flen in
  let s_n = sset(st, 34, nxt) in
  le <= pos ? (acc + (s_n & 0)) :
  let ok = check_project_line(s_n, pos, le) in
  let s1 = sset(s_n, 31, sget(s_n, 31) + 1) in
  let s2 = sset(s1, 32, sget(s1, 32) + sget(s1, 30)) in
  let s3 = ok == 1 ? s2 : sset(s2, 33, sget(s2, 33) + 1) in
  acc + (s3 & 0);

effect(write, mmap)
/// gs_target_router: run check projects (st, flen) -> int =.
fn run_check_projects(st:int, flen:int) -> int =
  let s0 = sset(sset(sset(sset(sset(st, 31, 0), 32, 0), 33, 0), 34, 0), 35, flen) in
  let r = iterate(projects_line_step, 512, 0, s0) in
  let s1 = s0 + (r & 0) in
  let tn = sget(s1, 31) in
  let tv = sget(s1, 32) in
  let tf = sget(s1, 33) in
  let ok = (tn > 0 && tf == 0) ? 1 : 0 in
  let o = ob_put4(sset(s1, 0, 0), 71, 83, 95, 84) in // GS_T
  let o = ob_put4(o, 71, 84, 95, 80) in              // GT_P
  let o = ob_put4(o, 82, 79, 74, 95) in              // ROJ_
  let o = ok == 1 ? ob_put(ob_put(o, 79), 75) : ob_put4(o, 70, 65, 73, 76) in
  let o = ob_put_int(ob_put4(o, 32, 110, 61, 32), tn) in
  let o = ob_put_int(ob_put4(o, 32, 118, 61, 32), tv) in
  let o = ob_put_int(ob_put4(o, 32, 102, 61, 32), tf) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (ok == 1 ? 0 : 1) + (fl & 0);

effect(write, mmap)
/// gs_target_router: emit decision (st, sup, req) -> int =.
fn emit_decision(st:int, sup:int, req:int) -> int =
  let miss = (sup < 0 || req < 0) ? req : (req & (2047 - sup)) in
  let ok = (sup >= 0 && req >= 0 && miss == 0) ? 1 : 0 in
  let o = ob_put4(sset(st, 0, 0), 71, 83, 95, 84) in // GS_T
  let o = ob_put4(o, 71, 84, 95, ok == 1 ? 79 : 68) in
  let o = ok == 1 ? ob_put(o, 75) : ob_put4(o, 69, 78, 89, 32) in
  let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), req) in
  let o = ob_put_int(ob_put4(o, 32, 115, 61, 32), sup) in
  let o = ob_put_int(ob_put4(o, 32, 109, 61, 32), miss) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_target_router: p put4 (b, off, c0, c1, ...) -> int =.
fn p_put4(b:int, off:int, c0:int, c1:int, c2:int, c3:int) -> int =
  let p1 = wr_b(b, off, c0) in
  let p2 = wr_b(p1, off + 1, c1) in
  let p3 = wr_b(p2, off + 2, c2) in
  let p4 = wr_b(p3, off + 3, c3) in
  off + 4 + (p4 & 0);

effect(write, mmap)
/// gs_target_router: run selftest (st) -> int =.
fn run_selftest(st:int) -> int =
  let ok1 = ((1 & (2047 - 257)) == 0) ? 1 : 0 in
  let ok2 = ((8 & (2047 - 257)) == 8) ? 1 : 0 in
  let ok3 = ((33 & (2047 - 35)) == 0) ? 1 : 0 in
  let ok4 = ((128 & (2047 - 35)) == 128) ? 1 : 0 in
  let ok5 = ((512 & (2047 - 255)) == 512) ? 1 : 0 in
  let ok6 = ((75 & (2047 - 255)) == 0) ? 1 : 0 in
  // 7: Synthetic valid project JSONL: {"targets":{"x86_64":"verified"},"capabilities":["compute","clock"]}
  let b = st + 8192 in
  let o = p_put4(b, 0, 123, 34, 116, 97) in       // {"ta
  let o = p_put4(b, o, 114, 103, 101, 116) in     // rget
  let o = p_put4(b, o, 115, 34, 58, 123) in       // s":{
  let o = p_put4(b, o, 34, 120, 56, 54) in        // "x86
  let o = p_put4(b, o, 95, 54, 52, 34) in         // _64"
  let o = p_put4(b, o, 58, 34, 118, 101) in       // :"ve
  let o = p_put4(b, o, 114, 105, 102, 105) in     // rifi
  let o = p_put4(b, o, 101, 100, 34, 125) in      // ed"}
  let o = p_put4(b, o, 44, 34, 99, 97) in         // ,"ca
  let o = p_put4(b, o, 112, 97, 98, 105) in       // pabi
  let o = p_put4(b, o, 108, 105, 116, 105) in     // liti
  let o = p_put4(b, o, 101, 115, 34, 58) in       // es":
  let o = p_put4(b, o, 91, 34, 99, 111) in        // ["co
  let o = p_put4(b, o, 109, 112, 117, 116) in     // mput
  let o = p_put4(b, o, 101, 34, 44, 34) in        // e","
  let o = p_put4(b, o, 99, 108, 111, 99) in       // cloc
  let o = p_put4(b, o, 107, 34, 93, 125) in       // k"]}
  let ok7 = check_project_line(st, 0, o) in
  // 8: Change target "x86_64" -> "wasm32" (clock=32 unsupported on wasm32=257 -> MUST FAIL!)
  let u1 = wr_b(b, 13, 119) in
  let u2 = wr_b(b + (u1 & 0), 14, 97) in
  let u3 = wr_b(b + (u2 & 0), 15, 115) in
  let ok8 = check_project_line(st + (u3 & 0), 0, o) == 0 ? 1 : 0 in
  let ok = (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1 && ok6 == 1 && ok7 == 1 && ok8 == 1) ? 1 : 0 in
  let o0 = ob_put4(sset(st, 0, 0), 71, 83, 95, 84) in
  let o1 = ob_put4(o0, 71, 84, 95, 83) in
  let o2 = ob_put4(o1, 84, 95, ok == 1 ? 79 : 70, ok == 1 ? 75 : 65) in
  let o3 = ob_put(o2, 10) in
  let fl = ob_flush(o3) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_target_router: is check file (p) -> int = ub(p, 0) == 99 && ub(p, 5) == 45 && ub(p, 6) == 102 ? 1 : 0;.
fn is_check_file(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 45 && ub(p, 6) == 102 && ub(p, 7) == 105 && ub(p, 8) == 108 && ub(p, 9) == 101 && ub(p, 10) == 0 ? 1 : 0;
/// gs_target_router: is check cap (p) -> int = exact match check-cap.
fn is_check_cap(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 45 && ub(p, 6) == 99 && ub(p, 7) == 97 && ub(p, 8) == 112 && ub(p, 9) == 0 ? 1 : 0;
/// gs_target_router: is check projects (p) -> int = exact match check-projects.
fn is_check_projects(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 45 && ub(p, 6) == 112 && ub(p, 7) == 114 && ub(p, 8) == 111 && ub(p, 9) == 106 && ub(p, 10) == 101 && ub(p, 11) == 99 && ub(p, 12) == 116 && ub(p, 13) == 115 && ub(p, 14) == 0 ? 1 : 0;
/// gs_target_router: is check (p) -> int = exact match check.
fn is_check(p:int) -> int = ub(p, 0) == 99 && ub(p, 1) == 104 && ub(p, 2) == 101 && ub(p, 3) == 99 && ub(p, 4) == 107 && ub(p, 5) == 0 ? 1 : 0;

effect(openat, read, close, write, mmap, exit_group)
/// gs_target_router: main (argc_dummy) -> int =.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(589824) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_check_projects(a1) == 1 ? (
    argc < 3 ? sys_exit(201) :
    let n = read_file(st, cli_argv_ptr(2)) in
    n <= 0 ? sys_exit(2) :
    sys_exit(run_check_projects(st, n))
  ) :
  argc < 4 ? sys_exit(201) :
  let sup = target_sup_mask(cli_argv_ptr(2)) in
  is_check(a1) == 1 ? (
    let req = parse_uint(cli_argv_ptr(3)) in
    sys_exit(emit_decision(st, sup, req))
  ) :
  is_check_cap(a1) == 1 ? (
    let cp = cli_argv_ptr(3) in
    let req = cap_name_mask(cp, 0, bslice_cstr_len(cp, 128)) in
    sys_exit(emit_decision(st, sup, req))
  ) :
  is_check_file(a1) == 1 ? (
    let n = read_file(st, cli_argv_ptr(3)) in
    n <= 0 ? sys_exit(2) :
    let req = scan_buf_mask(st, n) in
    sys_exit(emit_decision(st, sup, req))
  ) : sys_exit(201);
