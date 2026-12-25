// Pure-GS zero-libc port of integration_legacy_js_audit_gate.c
// Deterministic static ELF64, O_NOFOLLOW + lstat hardening, iterative DFS.

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;

fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;

fn rd16(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8);

fn rd32(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);

fn rd64(p:int, off:int) -> int =
  (rd32(p, off) & 4294967295) | ((rd32(p, off + 4) & 4294967295) << 32);

fn wr32(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in
  let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in
  wr_b(b3, off + 3, v >> 24);

fn wr64(b:int, off:int, v:int) -> int =
  let b1 = wr32(b, off, v) in
  wr32(b1, off + 4, v >> 32);

effect(mmap)
fn buf_alloc(n:int) -> int = sys_mmap_rw(n);

effect(openat)
fn fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 196608, 0);

effect(openat)
fn fx_lstat(p:int, st:int) -> int = sys_lstat(p, st);

effect(getdents64)
fn fx_getdents64(fd:int, buf:int, cnt:int) -> int = sys_getdents64(fd, buf, cnt);

effect(close)
fn fx_close(fd:int) -> int = sys_close(fd);

effect(exit_group)
fn fail_exit(code:int) -> int = sys_exit(code);

fn cstr_len_step(st:int, i:int) -> int =
  let done = rd64(st, 8) in
  (done != 0) ? st :
  let p = rd64(st, 0) in
  (ub(p, i) == 0) ? wr64(wr64(st, 8, 1), 16, i) : st;

fn cstr_len(p:int, scr:int, maxl:int) -> int =
  let s0 = wr64(wr64(wr64(scr, 0, p), 8, 0), 16, maxl) in
  let s1 = iterate(cstr_len_step, maxl, s0) in
  rd64(s1, 16);

fn cstr_eq_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  (done != 0) ? st :
  let a = rd64(st, 0) in
  let b = rd64(st, 8) in
  let ca = ub(a, i) in
  let cb = ub(b, i) in
  (ca != cb) ? wr64(wr64(st, 16, 1), 24, 0) :
  (ca == 0) ? wr64(wr64(st, 16, 1), 24, 1) : st;

fn cstr_eq(a:int, b:int, scr:int, maxl:int) -> int =
  let s0 = wr64(wr64(wr64(wr64(scr, 0, a), 8, b), 16, 0), 24, 0) in
  let s1 = iterate(cstr_eq_step, maxl, s0) in
  rd64(s1, 24);

fn is_dot(p:int) -> int =
  (ub(p, 0) == 46 && ub(p, 1) == 0) ? 1 : 0;

fn is_dotdot(p:int) -> int =
  (ub(p, 0) == 46 && ub(p, 1) == 46 && ub(p, 2) == 0) ? 1 : 0;

fn ends_with_js(p:int, n:int) -> int =
  (n >= 3 && ub(p, n - 3) == 46 && ub(p, n - 2) == 106 && ub(p, n - 1) == 115) ? 1 : 0;

fn ends_with_mjs(p:int, n:int) -> int =
  (n >= 4 && ub(p, n - 4) == 46 && ub(p, n - 3) == 109 && ub(p, n - 2) == 106 && ub(p, n - 1) == 115) ? 1 : 0;

// Check substring ".mcpbackup." (11 bytes)
fn match_mcpbak_at(p:int, i:int) -> int =
  (ub(p, i) == 46 && ub(p, i+1) == 109 && ub(p, i+2) == 99 && ub(p, i+3) == 112 &&
   ub(p, i+4) == 98 && ub(p, i+5) == 97 && ub(p, i+6) == 99 && ub(p, i+7) == 107 &&
   ub(p, i+8) == 117 && ub(p, i+9) == 112 && ub(p, i+10) == 46) ? 1 : 0;

fn has_mcpbak_step(st:int, i:int) -> int =
  let found = rd64(st, 8) in
  (found != 0) ? st :
  let p = rd64(st, 0) in
  (match_mcpbak_at(p, i) == 1) ? wr64(st, 8, 1) : st;

fn has_mcpbak(p:int, n:int, scr:int) -> int =
  (n < 11) ? 0 :
  let s0 = wr64(wr64(scr, 0, p), 8, 0) in
  let s1 = iterate(has_mcpbak_step, n - 10, s0) in
  rd64(s1, 8);

fn copy_bytes_step(st:int, i:int) -> int =
  let dst = rd64(st, 0) in
  let src = rd64(st, 8) in
  let doff = rd64(st, 16) in
  let d1 = wr_b(dst, doff + i, ub(src, i)) in
  wr64(st, 0, d1);

fn copy_bytes(dst:int, doff:int, src:int, n:int, scr:int) -> int =
  (n <= 0) ? dst :
  let s0 = wr64(wr64(wr64(scr, 0, dst), 8, src), 16, doff) in
  let s1 = iterate(copy_bytes_step, n, s0) in
  rd64(s1, 0);

fn join_path(out:int, cap:int, a:int, la:int, b:int, lb:int, scr:int) -> int =
  (la == 0) ?
  (
    (lb + 1 > cap) ? (0 - 1) :
    let o1 = copy_bytes(out, 0, b, lb, scr) in
    let o2 = wr_b(o1, lb, 0) in
    (o2 >= 0) ? lb : lb
  ) :
  (
    let need_slash = (ub(a, la - 1) == 47) ? 0 : 1 in
    let tot = la + need_slash + lb in
    (tot + 1 > cap) ? (0 - 1) :
    let o1 = copy_bytes(out, 0, a, la, scr) in
    let o2 = (need_slash == 1) ? wr_b(o1, la, 47) : o1 in
    let o3 = copy_bytes(o2, la + need_slash, b, lb, scr) in
    let o4 = wr_b(o3, tot, 0) in
    (o4 >= 0) ? tot : tot
  );

// Pinned 14-file allowlist relative to integration/ (zero-rodata byte comparisons)
fn eq_allow_0(p:int) -> int = (ub(p,0)==104 && ub(p,1)==116 && ub(p,2)==116 && ub(p,3)==112 && ub(p,4)==47 && ub(p,5)==102 && ub(p,6)==114 && ub(p,7)==111 && ub(p,8)==110 && ub(p,9)==116 && ub(p,10)==101 && ub(p,11)==110 && ub(p,12)==100 && ub(p,13)==46 && ub(p,14)==109 && ub(p,15)==106 && ub(p,16)==115 && ub(p,17)==0) ? 1 : 0;
fn eq_allow_1(p:int) -> int = (ub(p,0)==104 && ub(p,1)==116 && ub(p,2)==116 && ub(p,3)==112 && ub(p,4)==47 && ub(p,5)==118 && ub(p,6)==101 && ub(p,7)==114 && ub(p,8)==105 && ub(p,9)==102 && ub(p,10)==121 && ub(p,11)==46 && ub(p,12)==109 && ub(p,13)==106 && ub(p,14)==115 && ub(p,15)==0) ? 1 : 0;
fn eq_allow_2(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==104 && ub(p,8)==116 && ub(p,9)==116 && ub(p,10)==112 && ub(p,11)==49 && ub(p,12)==47 && ub(p,13)==98 && ub(p,14)==117 && ub(p,15)==105 && ub(p,16)==108 && ub(p,17)==100 && ub(p,18)==46 && ub(p,19)==109 && ub(p,20)==106 && ub(p,21)==115 && ub(p,22)==0) ? 1 : 0;
fn eq_allow_3(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==106 && ub(p,8)==115 && ub(p,9)==111 && ub(p,10)==110 && ub(p,11)==47 && ub(p,12)==98 && ub(p,13)==117 && ub(p,14)==105 && ub(p,15)==108 && ub(p,16)==100 && ub(p,17)==45 && ub(p,18)==115 && ub(p,19)==116 && ub(p,20)==114 && ub(p,21)==101 && ub(p,22)==97 && ub(p,23)==109 && ub(p,24)==46 && ub(p,25)==109 && ub(p,26)==106 && ub(p,27)==115 && ub(p,28)==0) ? 1 : 0;
fn eq_allow_4(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==106 && ub(p,8)==115 && ub(p,9)==111 && ub(p,10)==110 && ub(p,11)==47 && ub(p,12)==114 && ub(p,13)==117 && ub(p,14)==110 && ub(p,15)==116 && ub(p,16)==105 && ub(p,17)==109 && ub(p,18)==101 && ub(p,19)==46 && ub(p,20)==109 && ub(p,21)==106 && ub(p,22)==115 && ub(p,23)==0) ? 1 : 0;
fn eq_allow_5(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==107 && ub(p,12)==101 && ub(p,13)==121 && ub(p,14)==101 && ub(p,15)==100 && ub(p,16)==46 && ub(p,17)==109 && ub(p,18)==106 && ub(p,19)==115 && ub(p,20)==0) ? 1 : 0;
fn eq_allow_6(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==118 && ub(p,12)==105 && ub(p,13)==115 && ub(p,14)==117 && ub(p,15)==97 && ub(p,16)==108 && ub(p,17)==45 && ub(p,18)==111 && ub(p,19)==98 && ub(p,20)==115 && ub(p,21)==101 && ub(p,22)==114 && ub(p,23)==118 && ub(p,24)==97 && ub(p,25)==116 && ub(p,26)==105 && ub(p,27)==111 && ub(p,28)==110 && ub(p,29)==46 && ub(p,30)==109 && ub(p,31)==106 && ub(p,32)==115 && ub(p,33)==0) ? 1 : 0;
fn eq_allow_7(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==118 && ub(p,12)==105 && ub(p,13)==115 && ub(p,14)==117 && ub(p,15)==97 && ub(p,16)==108 && ub(p,17)==45 && ub(p,18)==114 && ub(p,19)==101 && ub(p,20)==118 && ub(p,21)==105 && ub(p,22)==101 && ub(p,23)==119 && ub(p,24)==46 && ub(p,25)==109 && ub(p,26)==106 && ub(p,27)==115 && ub(p,28)==0) ? 1 : 0;
fn eq_allow_8(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==118 && ub(p,12)==105 && ub(p,13)==101 && ub(p,14)==119 && ub(p,15)==112 && ub(p,16)==111 && ub(p,17)==114 && ub(p,18)==116 && ub(p,19)==46 && ub(p,20)==109 && ub(p,21)==106 && ub(p,22)==115 && ub(p,23)==0) ? 1 : 0;
fn eq_allow_9(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==118 && ub(p,12)==105 && ub(p,13)==115 && ub(p,14)==117 && ub(p,15)==97 && ub(p,16)==108 && ub(p,17)==45 && ub(p,18)==107 && ub(p,19)==110 && ub(p,20)==111 && ub(p,21)==119 && ub(p,22)==108 && ub(p,23)==101 && ub(p,24)==100 && ub(p,25)==103 && ub(p,26)==101 && ub(p,27)==46 && ub(p,28)==109 && ub(p,29)==106 && ub(p,30)==115 && ub(p,31)==0) ? 1 : 0;
fn eq_allow_10(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==118 && ub(p,12)==105 && ub(p,13)==115 && ub(p,14)==117 && ub(p,15)==97 && ub(p,16)==108 && ub(p,17)==45 && ub(p,18)==114 && ub(p,19)==101 && ub(p,20)==118 && ub(p,21)==105 && ub(p,22)==115 && ub(p,23)==105 && ub(p,24)==111 && ub(p,25)==110 && ub(p,26)==46 && ub(p,27)==109 && ub(p,28)==106 && ub(p,29)==115 && ub(p,30)==0) ? 1 : 0;
fn eq_allow_11(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==98 && ub(p,12)==114 && ub(p,13)==111 && ub(p,14)==119 && ub(p,15)==115 && ub(p,16)==101 && ub(p,17)==114 && ub(p,18)==46 && ub(p,19)==109 && ub(p,20)==106 && ub(p,21)==115 && ub(p,22)==0) ? 1 : 0;
fn eq_allow_12(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==99 && ub(p,12)==104 && ub(p,13)==114 && ub(p,14)==111 && ub(p,15)==109 && ub(p,16)==105 && ub(p,17)==117 && ub(p,18)==109 && ub(p,19)==46 && ub(p,20)==109 && ub(p,21)==106 && ub(p,22)==115 && ub(p,23)==0) ? 1 : 0;
fn eq_allow_13(p:int) -> int = (ub(p,0)==110 && ub(p,1)==97 && ub(p,2)==116 && ub(p,3)==105 && ub(p,4)==118 && ub(p,5)==101 && ub(p,6)==45 && ub(p,7)==97 && ub(p,8)==112 && ub(p,9)==112 && ub(p,10)==47 && ub(p,11)==100 && ub(p,12)==101 && ub(p,13)==115 && ub(p,14)==107 && ub(p,15)==116 && ub(p,16)==111 && ub(p,17)==112 && ub(p,18)==46 && ub(p,19)==109 && ub(p,20)==106 && ub(p,21)==115 && ub(p,22)==0) ? 1 : 0;

fn find_allowlist(rel:int, scr:int) -> int =
  (scr >= 0 && eq_allow_0(rel) == 1) ? 0 :
  (eq_allow_1(rel) == 1) ? 1 :
  (eq_allow_2(rel) == 1) ? 2 :
  (eq_allow_3(rel) == 1) ? 3 :
  (eq_allow_4(rel) == 1) ? 4 :
  (eq_allow_5(rel) == 1) ? 5 :
  (eq_allow_6(rel) == 1) ? 6 :
  (eq_allow_7(rel) == 1) ? 7 :
  (eq_allow_8(rel) == 1) ? 8 :
  (eq_allow_9(rel) == 1) ? 9 :
  (eq_allow_10(rel) == 1) ? 10 :
  (eq_allow_11(rel) == 1) ? 11 :
  (eq_allow_12(rel) == 1) ? 12 :
  (eq_allow_13(rel) == 1) ? 13 :
  (0 - 1);

effect(write)
fn write_u64_rev_step(st:int, i:int) -> int =
  let fd = rd64(st, 0) in
  let b = rd64(st, 8) in
  let n = rd64(st, 16) in
  let _w = sys_write_byte(fd, ub(b, n - 1 - i)) in
  (_w >= 0) ? st : st;

fn u64_to_rev_step(st:int, i:int) -> int =
  let v = rd64(st, 0) in
  let n = rd64(st, 8) in
  let b = rd64(st, 16) in
  (v == 0) ? st :
  let b1 = wr_b(b, n, 48 + (v % 10)) in
  wr64(wr64(wr64(st, 16, b1), 0, v / 10), 8, n + 1);

effect(write, mmap)
fn emit_u64(fd:int, v:int, scr:int) -> int =
  (v == 0) ? sys_write_byte(fd, 48) :
  let b = buf_alloc(32) in
  let s1 = wr64(wr64(wr64(scr, 0, v), 8, 0), 16, b) in
  let s2 = iterate(u64_to_rev_step, 24, s1) in
  let n = rd64(s2, 8) in
  let r1 = wr64(wr64(wr64(scr, 0, fd), 8, b), 16, n) in
  let r2 = iterate(write_u64_rev_step, n, r1) in
  (rd64(r2, 16) >= 0) ? 0 : 0;

effect(write)
fn write_cstr_step(st:int, i:int) -> int =
  let done = rd64(st, 16) in
  (done != 0) ? st :
  let fd = rd64(st, 0) in
  let p = rd64(st, 8) in
  let c = ub(p, i) in
  (c == 0) ? wr64(st, 16, 1) :
  let _w = sys_write_byte(fd, c) in
  (_w >= 0) ? st : st;

effect(write)
fn emit_cstr(fd:int, p:int, scr:int, maxl:int) -> int =
  let s1 = wr64(wr64(wr64(scr, 0, fd), 8, p), 16, 0) in
  let s2 = iterate(write_cstr_step, maxl, s1) in
  (rd64(s2, 16) >= 0) ? 0 : 0;

effect(write, exit_group)
fn fail_msg(code:int, kind:int, detail:int, scr:int) -> int =
  let w0 = sys_write(2, "FAIL ", 5) in
  let w1 =
    (kind == 1) ? sys_write(2, "ERR_BAD_ARGS", 12) :
    (kind == 2) ? sys_write(2, "ERR_ROOT_MISSING", 16) :
    (kind == 3) ? sys_write(2, "ERR_SYMLINK_ROOT", 16) :
    (kind == 4) ? sys_write(2, "ERR_ROOT_NOT_DIR", 16) :
    (kind == 5) ? sys_write(2, "ERR_MAX_DEPTH", 13) :
    (kind == 6) ? sys_write(2, "ERR_STAT_DIR", 12) :
    (kind == 7) ? sys_write(2, "ERR_SYMLINK_DIR", 15) :
    (kind == 8) ? sys_write(2, "ERR_NOT_DIR", 11) :
    (kind == 9) ? sys_write(2, "ERR_OPEN_DIR", 12) :
    (kind == 10) ? sys_write(2, "ERR_GETDENTS", 12) :
    (kind == 11) ? sys_write(2, "ERR_PATH_TOO_LONG", 17) :
    (kind == 12) ? sys_write(2, "ERR_RELPATH_TOO_LONG", 20) :
    (kind == 13) ? sys_write(2, "ERR_SYMLINK", 11) :
    (kind == 14) ? sys_write(2, "ERR_FORBIDDEN_BACKUP", 20) :
    (kind == 15) ? sys_write(2, "ERR_STAT_ENTRY", 14) :
    sys_write(2, "ERR_UNALLOWLISTED_JS", 20) in
  let w2 = (detail != 0 && ub(detail, 0) != 0) ? (sys_write(2, ": ", 2) + emit_cstr(2, detail, scr, 1024)) : 0 in
  let w3 = sys_write_byte(2, 10) in
  (w0 + w1 + w2 + w3 >= 0) ? fail_exit(code) : fail_exit(code);

// Queue & context layout inside single arena `mem` (600,000 B):
//   0..32767:       dent_buf (32768 B)
//   32768..32927:   stat_buf (160 B)
//   32928..32991:   seen[14] (64 B)
//   32992..34015:   child_buf (1024 B)
//   34016..35039:   rel_child_buf (1024 B)
//   35040..35167:   scr (128 B)
//   35168..35295:   scr2 (128 B)
//   35296..35423:   d_st (128 B) - getdents loop state
//   35424..35551:   ctx (128 B):
//     0: mem
//     8: head
//     16: tail
//     24: found_total
//     32: superseded_found
//     40: active_found
//     48: err_code
//     56: err_kind
//     64: err_detail
//   36864..:        dir queue (256 slots * 2056 B = 526336 B):
//     slot + 0:     path[1024]
//     slot + 1024:  rel[1024]
//     slot + 2048:  depth (u64)

fn slot_ptr(mem:int, idx:int) -> int = mem + 36864 + idx * 2056;

effect(openat, write, close, exit_group)
fn process_entry_step(st:int, iter_i:int) -> int =
  let ctx = rd64(st, 0) in
  (rd64(ctx, 48) != 0) ? st :
  let pos = rd64(st, 8) in
  let nread = rd64(st, 16) in
  (pos >= nread) ? st :
  let mem = rd64(ctx, 0) in
  let dent = mem in
  let reclen = rd16(dent, pos + 16) in
  let dtype = ub(dent, pos + 18) in
  let name = dent + pos + 19 in
  let next_pos = pos + reclen in
  let st1 = wr64(st, 8, next_pos) in
  (is_dot(name) == 1 || is_dotdot(name) == 1) ? st1 :
  (
    let dir_p = rd64(st1, 24) in
    let rel_p = rd64(st1, 32) in
    let depth = rd64(st1, 40) in
    let dir_len = rd64(st1, 48) in
    let rel_len = rd64(st1, 56) in
    let child = mem + 32992 in
    let rel_child = mem + 34016 in
    let scr = mem + 35040 in
    let scr2 = mem + 35168 in
    let stbuf = mem + 32768 in
    let nlen = cstr_len(name, scr, 256) in
    let clen = join_path(child, 1024, dir_p, dir_len, name, nlen, scr) in
    (clen < 0) ? (let c0 = wr64(wr64(wr64(ctx, 48, 8), 56, 11), 64, name) in (c0 >= 0) ? st1 : st1) :
    let rlen = join_path(rel_child, 1024, rel_p, rel_len, name, nlen, scr) in
    (rlen < 0) ? (let c0 = wr64(wr64(wr64(ctx, 48, 8), 56, 12), 64, name) in (c0 >= 0) ? st1 : st1) :
    (dtype == 10) ? (let c0 = wr64(wr64(wr64(ctx, 48, 4), 56, 13), 64, child) in (c0 >= 0) ? st1 : st1) :
    (has_mcpbak(name, nlen, scr) == 1) ? (let c0 = wr64(wr64(wr64(ctx, 48, 5), 56, 14), 64, child) in (c0 >= 0) ? st1 : st1) :
    let ls = fx_lstat(child, stbuf) in
    (ls < 0) ? (let c0 = wr64(wr64(wr64(ctx, 48, 7), 56, 15), 64, child) in (c0 >= 0) ? st1 : st1) :
    let cm = rd32(stbuf, 24) & 61440 in
    (cm == 40960) ? (let c0 = wr64(wr64(wr64(ctx, 48, 4), 56, 13), 64, child) in (c0 >= 0) ? st1 : st1) :
    (cm == 16384 || dtype == 4) ?
    (
      let tail = rd64(ctx, 16) in
      ((depth + 1) >= 8 || tail >= 2048) ? (let c0 = wr64(wr64(wr64(ctx, 48, 8), 56, 5), 64, child) in (c0 >= 0) ? st1 : st1) :
      (
        let sp = slot_ptr(mem, tail) in
        let p1 = copy_bytes(sp, 0, child, clen, scr) in
        let p2 = wr_b(p1, clen, 0) in
        let p3 = copy_bytes(p2, 1024, rel_child, rlen, scr) in
        let p4 = wr_b(p3, 1024 + rlen, 0) in
        let p5 = wr64(p4, 2048, depth + 1) in
        let c1 = wr64(ctx, 16, tail + 1) in
        (p5 >= 0 && c1 >= 0) ? st1 : st1
      )
    ) :
    (cm == 32768 && (ends_with_js(name, nlen) == 1 || ends_with_mjs(name, nlen) == 1)) ?
    (
      let idx = find_allowlist(rel_child, scr2) in
      (idx < 0) ? (let c0 = wr64(wr64(wr64(ctx, 48, 5), 56, 16), 64, rel_child) in (c0 >= 0) ? st1 : st1) :
      let seen = mem + 32928 in
      (ub(seen, idx) == 0) ?
      (
        let s1 = wr_b(seen, idx, 1) in
        let c1 = wr64(ctx, 24, rd64(ctx, 24) + 1) in
        let c2 = (idx < 11) ? wr64(c1, 32, rd64(c1, 32) + 1) : wr64(c1, 40, rd64(c1, 40) + 1) in
        (s1 >= 0 && c2 >= 0) ? st1 : st1
      ) : st1
    ) : st1
  );

effect(openat, getdents64, write, close, exit_group)
fn getdents_loop_step(st:int, iter_i:int) -> int =
  let ctx = rd64(st, 0) in
  let done = rd64(st, 8) in
  (done != 0 || rd64(ctx, 48) != 0) ? st :
  let fd = rd64(st, 16) in
  let mem = rd64(ctx, 0) in
  let nread = fx_getdents64(fd, mem, 32768) in
  (nread < 0) ? (let c0 = wr64(wr64(wr64(ctx, 48, 3), 56, 10), 64, rd64(st, 24)) in (c0 >= 0) ? wr64(st, 8, 1) : wr64(st, 8, 1)) :
  (nread == 0) ? wr64(st, 8, 1) :
  let est = mem + 35296 in
  let e0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(est, 0, ctx), 8, 0), 16, nread), 24, rd64(st, 24)), 32, rd64(st, 32)), 40, rd64(st, 56)), 48, rd64(st, 40)), 56, rd64(st, 48)) in
  let e1 = iterate(process_entry_step, 1024, e0) in
  (rd64(e1, 8) >= 0) ? st : st;

effect(openat, getdents64, write, close, exit_group)
fn walk_queue_step(ctx:int, iter_i:int) -> int =
  (rd64(ctx, 48) != 0) ? ctx :
  let head = rd64(ctx, 8) in
  let tail = rd64(ctx, 16) in
  (head >= tail) ? ctx :
  let c1 = wr64(ctx, 8, head + 1) in
  let mem = rd64(c1, 0) in
  let sp = slot_ptr(mem, head) in
  let dir_p = sp in
  let rel_p = sp + 1024 in
  let depth = rd64(sp, 2048) in
  let scr = mem + 35040 in
  let stbuf = mem + 32768 in
  (depth >= 8) ? wr64(wr64(wr64(c1, 48, 8), 56, 5), 64, dir_p) :
  let ls = fx_lstat(dir_p, stbuf) in
  (ls < 0) ? wr64(wr64(wr64(c1, 48, 3), 56, 6), 64, dir_p) :
  let m = rd32(stbuf, 24) & 61440 in
  (m == 40960) ? wr64(wr64(wr64(c1, 48, 4), 56, 7), 64, dir_p) :
  (m != 16384) ? wr64(wr64(wr64(c1, 48, 3), 56, 8), 64, dir_p) :
  let fd = fx_open_dir(dir_p) in
  (fd < 0) ? wr64(wr64(wr64(c1, 48, 3), 56, 9), 64, dir_p) :
  let dir_len = cstr_len(dir_p, scr, 1024) in
  let rel_len = cstr_len(rel_p, scr, 1024) in
  let gst = mem + 35424 - 0 + 128 in
  let g0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(gst, 0, c1), 8, 0), 16, fd), 24, dir_p), 32, rel_p), 40, dir_len), 48, rel_len), 56, depth) in
  let g1 = iterate(getdents_loop_step, 128, g0) in
  let cl = (rd64(g1, 8) >= 0) ? fx_close(rd64(g1, 16)) : 0 in
  (cl >= 0) ? c1 : c1;

effect(write, mmap)
fn emit_audit_ok(c1:int, scr:int) -> int =
  let w0 = sys_write(1, "INTEGRATION_LEGACY_JS_AUDIT_GATE=PASS found=", 44) in
  let w1 = (w0 >= 0) ? emit_u64(1, rd64(c1, 24), scr) : 0 in
  let w2 = (w1 >= 0) ? sys_write(1, "/14 superseded=", 15) : 0 in
  let w3 = (w2 >= 0) ? emit_u64(1, rd64(c1, 32), scr) : 0 in
  let w4 = (w3 >= 0) ? sys_write(1, " active_host=", 13) : 0 in
  let w5 = (w4 >= 0) ? emit_u64(1, rd64(c1, 40), scr) : 0 in
  let w6 = (w5 >= 0) ? sys_write(1, " unallowlisted=0 bak=0 syms=0", 29) : 0 in
  let w7 = (w6 >= 0) ? sys_write_byte(1, 10) : 0 in
  (w7 >= 0) ? 0 : 0;

effect(openat, getdents64, write, close, mmap, exit_group)
fn run_audit(root:int) -> int =
  let mem = buf_alloc(4260000) in
  let scr = mem + 35040 in
  let stbuf = mem + 32768 in
  let ls = fx_lstat(root, stbuf) in
  (ls < 0) ? fail_msg(3, 2, root, scr) :
  let rm = rd32(stbuf, 24) & 61440 in
  (rm == 40960) ? fail_msg(4, 3, root, scr) :
  (rm != 16384) ? fail_msg(3, 4, root, scr) :
  let rl = cstr_len(root, scr, 1024) in
  (rl >= 1024) ? fail_msg(8, 11, root, scr) :
  let sp0 = slot_ptr(mem, 0) in
  let s1 = copy_bytes(sp0, 0, root, rl, scr) in
  let s2 = wr_b(s1, rl, 0) in
  let s3 = wr_b(s2, 1024, 0) in
  let s4 = wr64(s3, 2048, 0) in
  let ctx = mem + 35424 in
  let c0 = wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(wr64(ctx, 0, mem), 8, 0), 16, 1), 24, 0), 32, 0), 40, 0), 48, 0), 56, 0), 64, 0) in
  let c1 = (s4 >= 0) ? iterate(walk_queue_step, 2048, c0) : c0 in
  let err = rd64(c1, 48) in
  (err != 0) ? fail_msg(err, rd64(c1, 56), rd64(c1, 64), scr) :
  emit_audit_ok(c1, scr);

effect(write, exit_group)
fn fail_usage() -> int =
  let w = sys_write(2, "FAIL ERR_BAD_ARGS: usage: integration_legacy_js_audit_gate.elf <integration_dir>", 80) + sys_write_byte(2, 10) in
  (w >= 0) ? fail_exit(2) : fail_exit(2);

effect(openat, getdents64, write, close, mmap, exit_group)
fn main() -> int =
  let ac = cli_argc() in
  let a1 = cli_argv_ptr(1) in
  (ac != 2 || a1 == 0 || ub(a1, 0) == 0) ? fail_usage() :
  sys_exit(run_audit(a1));
