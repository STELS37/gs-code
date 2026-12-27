import "gs_ob_common.gs"
// tools/gs-canon/gs_impact.gs
// Pure-GS Zero-Libc Semantic Impact Engine (DET=1, zero_libc=1)
// Given a symbol name and a list of .gs files, finds exact definitions (fn <sym>)
// and all caller/reference sites across files without Python/grep.
// Subcommands:
//   --selftest
//   scan <symbol> <file1.gs> [file2.gs ...]

import "std/slice.gs"


/// gs_impact: is ident (c) -> int =.
fn is_ident(c:int) -> int =
  (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 ? 1 : 0;

// Output buffer at st + 1024 (up to 60000 B)


/// gs_impact: ob cstr step (acc, i, st) -> int =.
fn ob_cstr_step(acc:int, i:int, st:int) -> int =
  let u = ob_put(st, ub(sget(st, 28), i)) in acc + (u & 0);

/// gs_impact: ob put cstr (st, p) -> int =.
fn ob_put_cstr(st:int, p:int) -> int =
  let l = cstrlen(p) in
  let s0 = sset(st, 28, p) in
  let r = iterate(ob_cstr_step, l, 0, s0) in
  s0 + (r & 0);

// Read file into st + 65536 (up to 524288 B)
effect(read, mmap)
/// gs_impact: read fd step (acc, i, st) -> int =.
fn read_fd_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 524288 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 524288 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), st + 65536 + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : (n > chunk ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n);

effect(openat, read, close, mmap)
/// gs_impact: read file (st, path) -> int =.
fn read_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(read_fd_step, 16, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

// Match symbol at buf+pos (slot 10=sym_ptr, 11=sym_len, 12=buf_len, 13=pos)
/// gs_impact: sym eq step (acc, i, st) -> int =.
fn sym_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (ub(st + 65536, sget(st, 13) + i) == ub(sget(st, 10), i)) ? 1 : 0;

// Slots per file: 14=defs_in_file, 15=refs_in_file
// Global totals: 20=total_defs, 21=total_refs, 22=impacted_files, 23=argc
/// gs_impact: scan buf step (acc, i, st) -> int =.
fn scan_buf_step(acc:int, i:int, st:int) -> int =
  let n = sget(st, 12) in
  let sl = sget(st, 11) in
  i + sl > n ? acc :
  let buf = st + 65536 in
  ub(buf, i) != ub(sget(st, 10), 0) ? acc :
  let prev_ok = (i == 0 || is_ident(ub(buf, i - 1)) == 0) ? 1 : 0 in
  let next_ok = (i + sl == n || is_ident(ub(buf, i + sl)) == 0) ? 1 : 0 in
  (prev_ok == 0 || next_ok == 0) ? acc :
  let s0 = sset(st, 13, i) in
  let eq = iterate(sym_eq_step, sl, 1, s0) in
  eq == 0 ? acc :
  // Check if preceded by "fn " (definition)
  let is_def = (i >= 3 && ub(buf, i - 3) == 102 && ub(buf, i - 2) == 110 && ub(buf, i - 1) == 32) ? 1 : 0 in
  let s1 = is_def == 1 ? s_inc(s0, 14) : s_inc(s0, 15) in
  acc + (s1 & 0);

/// gs_impact: scan loaded buf (st, n) -> int =.
fn scan_loaded_buf(st:int, n:int) -> int =
  let s0 = sset(sset(sset(st, 12, n), 14, 0), 15, 0) in
  let r = iterate(scan_buf_step, n, 0, s0) in
  s0 + (r & 0);

effect(openat, read, close, mmap)
/// gs_impact: scan argv step (acc, i, st) -> int =.
fn scan_argv_step(acc:int, i:int, st:int) -> int =
  let argc = sget(st, 23) in
  (i + 3 >= argc) ? acc :
  let path = cli_argv_ptr(i + 3) in
  let n = read_file(st, path) in
  n <= 0 ? acc :
  let s1 = scan_loaded_buf(st, n) in
  let d = sget(s1, 14) in
  let rf = sget(s1, 15) in
  (d == 0 && rf == 0) ? acc :
  let s2 = sset(sset(s_inc(s1, 22), 20, sget(s1, 20) + d), 21, sget(s1, 21) + rf) in
  let o = ob_put_cstr(s2, path) in
  let o = ob_put_int(ob_put4(o, 32, 100, 61, 32), d) in
  let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), rf) in
  let o = ob_put(o, 10) in
  acc + (o & 0);

/// gs_impact: put b (base, off, b) -> int =.
fn put_b(base:int, off:int, b:int) -> int =
  let u = wr_b(base, off, b) in off + 1 + (u & 0);

// === P2 Math Core Semantic Verifier & Impact Oracle (salt block 139320..139339) ===
// Explicit verdict lattice: 0=PROVEN, 1=BOUNDED_PASS, 2=UNKNOWN, 3=REFUTED
/// gs_impact: verdict proven () -> int.
fn verdict_proven() -> int = 0;
/// gs_impact: verdict bounded pass () -> int.
fn verdict_bounded_pass() -> int = 1;
/// gs_impact: verdict unknown () -> int.
fn verdict_unknown() -> int = 2;
/// gs_impact: verdict refuted () -> int.
fn verdict_refuted() -> int = 3;

/// gs_impact: oracle salt base () -> int.
fn oracle_salt_base() -> int = 139320;
/// gs_impact: oracle salt count () -> int.
fn oracle_salt_count() -> int = 20;
/// gs_impact: oracle salt mix (salt, v) -> int.
fn oracle_salt_mix(salt:int, v:int) -> int =
  ((salt ^ v) * 16777619) & 2147483647;

// (a) Multi-event sequence verifier: 0=INIT -> 1=PROPOSE -> 2=VERIFY -> 3=COMMIT -> 4=OBSERVE, 5=ABORT
/// gs_impact: ev step valid (cur_state, ev, e_prev, e_cur) -> int.
fn ev_step_valid(cur_state:int, ev:int, e_prev:int, e_cur:int) -> int =
  e_cur <= e_prev ? 0 :
  (cur_state == 0 && ev == 1) ? 1 :
  (cur_state == 1 && (ev == 2 || ev == 5)) ? 1 :
  (cur_state == 2 && (ev == 3 || ev == 5)) ? 1 :
  (cur_state == 3 && ev == 4) ? 1 : 0;

/// gs_impact: verify event seq4 (e1, e2, e3, e4, ep0, ep1) -> int.
fn verify_event_seq4(e1:int, e2:int, e3:int, e4:int, ep0:int, ep1:int) -> int =
  ev_step_valid(0, e1, ep0, ep1) == 0 ? verdict_refuted() :
  ev_step_valid(e1, e2, ep1, ep1 + 1) == 0 ? verdict_refuted() :
  ev_step_valid(e2, e3, ep1 + 1, ep1 + 2) == 0 ? verdict_refuted() :
  (e4 == 0 ? verdict_bounded_pass() :
   (ev_step_valid(e3, e4, ep1 + 2, ep1 + 3) == 0 ? verdict_refuted() : verdict_bounded_pass()));

// (b) Effect substitution & escalation verifier over capability bitmask lattice
// Bits: 1=READ, 2=WRITE, 4=NET, 8=EXEC, 16=MMAP
/// gs_impact: verify effect sub (allowed_mask, declared_mask, used_mask) -> int.
fn verify_effect_sub(allowed_mask:int, declared_mask:int, used_mask:int) -> int =
  (allowed_mask < 0 || declared_mask < 0 || used_mask < 0) ? verdict_refuted() :
  ((used_mask & allowed_mask) != used_mask) ? verdict_refuted() :
  ((declared_mask & allowed_mask) != declared_mask) ? verdict_refuted() :
  (used_mask != declared_mask) ? verdict_refuted() :
  verdict_proven();

// (c) Bad state migration verifier (no downgrade, no lossy field drop, backfill & checksum required)
/// gs_impact: verify state mig (v_old, v_new, f_old, f_new, cksum_ok, backfill_ok) -> int.
fn verify_state_mig(v_old:int, v_new:int, f_old:int, f_new:int, cksum_ok:int, backfill_ok:int) -> int =
  (v_old < 1 || v_new <= v_old) ? verdict_refuted() :
  (f_old < 0 || f_new < 0) ? verdict_refuted() :
  ((f_new & f_old) != f_old) ? verdict_refuted() :
  (((f_new ^ f_old) != 0) && backfill_ok != 1) ? verdict_refuted() :
  cksum_ok != 1 ? verdict_refuted() :
  verdict_proven();

// (d) Invariant-preserving wrong behavior detector:
// Simple invariant (non-negative & total sum conserved) may hold while full transfer contract breaks.
/// gs_impact: simple inv ok (a0, b0, a1, b1) -> int.
fn simple_inv_ok(a0:int, b0:int, a1:int, b1:int) -> int =
  (a1 >= 0 && b1 >= 0 && (a1 + b1 == a0 + b0)) ? 1 : 0;

/// gs_impact: verify contract vs inv (a0, b0, a1, b1, amt, meta_ok) -> int.
fn verify_contract_vs_inv(a0:int, b0:int, a1:int, b1:int, amt:int, meta_ok:int) -> int =
  let inv = simple_inv_ok(a0, b0, a1, b1) in
  inv != 1 ? verdict_refuted() :
  (amt <= 0 || a0 < amt) ? verdict_refuted() :
  (a1 != (a0 - amt) || b1 != (b0 + amt)) ? verdict_refuted() :
  meta_ok != 1 ? verdict_refuted() :
  verdict_proven();

// Strict 5-tuple proof reuse check: source, types, preconditions, context, checker must match identically.
/// gs_impact: proof reuse verdict (src_eq, typ_eq, pre_eq, ctx_eq, chk_eq) -> int.
fn proof_reuse_verdict(src_eq:int, typ_eq:int, pre_eq:int, ctx_eq:int, chk_eq:int) -> int =
  (src_eq == 1 && typ_eq == 1 && pre_eq == 1 && ctx_eq == 1 && chk_eq == 1) ? verdict_proven() :
  verdict_unknown();

/// gs_impact: proof reuse salt check (salt, h_src, h_typ, h_pre, h_ctx, h_chk) -> int.
fn proof_reuse_salt_check(salt:int, h_src:int, h_typ:int, h_pre:int, h_ctx:int, h_chk:int) -> int =
  oracle_salt_mix(oracle_salt_mix(oracle_salt_mix(oracle_salt_mix(oracle_salt_mix(salt, h_src), h_typ), h_pre), h_ctx), h_chk);

/// gs_impact: oracle seq neg ok (s) -> int.
fn oracle_seq_neg_ok(s:int) -> int =
  (verify_event_seq4(1, 3, 4, 0, s, s + 1) == verdict_refuted() ? 1 : 0) +
  (verify_event_seq4(1, 2, 3, 3, s, s + 1) == verdict_refuted() ? 1 : 0) +
  (verify_event_seq4(1, 5, 3, 0, s, s + 1) == verdict_refuted() ? 1 : 0) +
  (verify_event_seq4(1, 2, 4, 0, s, s + 1) == verdict_refuted() ? 1 : 0) +
  (verify_event_seq4(1, 2, 3, 4, s + 5, s + 4) == verdict_refuted() ? 1 : 0);

/// gs_impact: oracle eff neg ok () -> int.
fn oracle_eff_neg_ok() -> int =
  (verify_effect_sub(1, 1, 2) == verdict_refuted() ? 1 : 0) +
  (verify_effect_sub(17, 17, 24) == verdict_refuted() ? 1 : 0) +
  (verify_effect_sub(1, 1, 5) == verdict_refuted() ? 1 : 0) +
  (verify_effect_sub(1, 1, 0 - 1) == verdict_refuted() ? 1 : 0);

/// gs_impact: oracle mig neg ok () -> int.
fn oracle_mig_neg_ok() -> int =
  (verify_state_mig(2, 1, 7, 7, 1, 1) == verdict_refuted() ? 1 : 0) +
  (verify_state_mig(1, 2, 7, 3, 1, 1) == verdict_refuted() ? 1 : 0) +
  (verify_state_mig(1, 2, 3, 7, 1, 0) == verdict_refuted() ? 1 : 0) +
  (verify_state_mig(1, 2, 3, 7, 0, 1) == verdict_refuted() ? 1 : 0);

/// gs_impact: oracle inv neg ok () -> int.
fn oracle_inv_neg_ok() -> int =
  (simple_inv_ok(100, 50, 120, 30) == 1 && verify_contract_vs_inv(100, 50, 120, 30, 20, 1) == verdict_refuted() ? 1 : 0) +
  (simple_inv_ok(100, 50, 100, 50) == 1 && verify_contract_vs_inv(100, 50, 100, 50, 20, 1) == verdict_refuted() ? 1 : 0) +
  (simple_inv_ok(100, 50, 80, 70) == 1 && verify_contract_vs_inv(100, 50, 80, 70, 20, 0) == verdict_refuted() ? 1 : 0) +
  (simple_inv_ok(100, 50, 80, 70) == 1 && verify_contract_vs_inv(100, 50, 80, 70, 0, 1) == verdict_refuted() ? 1 : 0);

/// gs_impact: oracle reuse neg ok () -> int.
fn oracle_reuse_neg_ok() -> int =
  (proof_reuse_verdict(0, 1, 1, 1, 1) == verdict_unknown() ? 1 : 0) +
  (proof_reuse_verdict(1, 0, 1, 1, 1) == verdict_unknown() ? 1 : 0) +
  (proof_reuse_verdict(1, 1, 0, 1, 1) == verdict_unknown() ? 1 : 0) +
  (proof_reuse_verdict(1, 1, 1, 0, 1) == verdict_unknown() ? 1 : 0) +
  (proof_reuse_verdict(1, 1, 1, 1, 0) == verdict_unknown() ? 1 : 0);

/// gs_impact: oracle pos ok (s) -> int.
fn oracle_pos_ok(s:int) -> int =
  let salt_ok = (proof_reuse_salt_check(s, 11, 22, 33, 44, 55) != proof_reuse_salt_check(s + 19, 11, 22, 33, 44, 55)) ? 1 : 0 in
  (verify_event_seq4(1, 2, 3, 4, s, s + 1) == verdict_bounded_pass() ? 1 : 0) +
  (verify_effect_sub(17, 17, 17) == verdict_proven() ? 1 : 0) +
  (verify_state_mig(1, 2, 3, 7, 1, 1) == verdict_proven() ? 1 : 0) +
  (verify_contract_vs_inv(100, 50, 80, 70, 20, 1) == verdict_proven() ? 1 : 0) +
  (proof_reuse_verdict(1, 1, 1, 1, 1) == verdict_proven() ? 1 : 0) +
  salt_ok;

/// gs_impact: oracle verify all () -> int.
fn oracle_verify_all() -> int =
  let s = oracle_salt_base() in
  (oracle_pos_ok(s) == 6 &&
   oracle_seq_neg_ok(s) == 5 &&
   oracle_eff_neg_ok() == 4 &&
   oracle_mig_neg_ok() == 4 &&
   oracle_inv_neg_ok() == 4 &&
   oracle_reuse_neg_ok() == 5) ? 1 : 0;


// === P2 Direction B: Real-source effect/Atlas extraction (salt block 140340..140359) ===
/// gs_impact: extract salt base () -> int.
fn extract_salt_base() -> int = 140340;
/// gs_impact: extract salt count () -> int.
fn extract_salt_count() -> int = 20;

/// gs_impact: is check source (p) -> int.
fn is_check_source(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 99 && ub(p, 3) == 104 && ub(p, 4) == 101 && ub(p, 5) == 99 && ub(p, 6) == 107 && ub(p, 7) == 45 && ub(p, 8) == 115 && ub(p, 9) == 111 && ub(p, 10) == 117 && ub(p, 11) == 114 && ub(p, 12) == 99 && ub(p, 13) == 101 && ub(p, 14) == 0 ? 1 : 0;

/// gs_impact: eff tok read (buf, p, l) -> int.
fn eff_tok_read(buf:int, p:int, l:int) -> int =
  (l == 4 && ub(buf, p) == 114 && ub(buf, p+1) == 101 && ub(buf, p+2) == 97 && ub(buf, p+3) == 100) ? 1 :
  (l == 4 && ub(buf, p) == 115 && ub(buf, p+1) == 116 && ub(buf, p+2) == 97 && ub(buf, p+3) == 116) ? 1 :
  (l == 5 && ub(buf, p) == 102 && ub(buf, p+1) == 115 && ub(buf, p+2) == 95 && ub(buf, p+3) == 114 && ub(buf, p+4) == 111) ? 1 :
  (l == 5 && ub(buf, p) == 102 && ub(buf, p+1) == 115 && ub(buf, p+2) == 116 && ub(buf, p+3) == 97 && ub(buf, p+4) == 116) ? 1 :
  (l == 5 && ub(buf, p) == 108 && ub(buf, p+1) == 115 && ub(buf, p+2) == 116 && ub(buf, p+3) == 97 && ub(buf, p+4) == 116) ? 1 :
  (l == 5 && ub(buf, p) == 112 && ub(buf, p+1) == 114 && ub(buf, p+2) == 101 && ub(buf, p+3) == 97 && ub(buf, p+4) == 100) ? 1 :
  (l == 6 && ub(buf, p) == 111 && ub(buf, p+1) == 112 && ub(buf, p+2) == 101 && ub(buf, p+3) == 110 && ub(buf, p+4) == 97 && ub(buf, p+5) == 116) ? 1 :
  (l >= 8 && ub(buf, p) == 103 && ub(buf, p+1) == 101 && ub(buf, p+2) == 116 && ub(buf, p+3) == 100 && ub(buf, p+4) == 101) ? 1 : 0;

/// gs_impact: eff tok write (buf, p, l) -> int.
fn eff_tok_write(buf:int, p:int, l:int) -> int =
  (l == 5 && ub(buf, p) == 119 && ub(buf, p+1) == 114 && ub(buf, p+2) == 105 && ub(buf, p+3) == 116 && ub(buf, p+4) == 101) ? 2 :
  (l == 5 && ub(buf, p) == 102 && ub(buf, p+1) == 115 && ub(buf, p+2) == 95 && ub(buf, p+3) == 114 && ub(buf, p+4) == 119) ? 2 :
  (l == 5 && ub(buf, p) == 102 && ub(buf, p+1) == 115 && ub(buf, p+2) == 121 && ub(buf, p+3) == 110 && ub(buf, p+4) == 99) ? 2 :
  (l == 6 && ub(buf, p) == 114 && ub(buf, p+1) == 101 && ub(buf, p+2) == 110 && ub(buf, p+3) == 97 && ub(buf, p+4) == 109 && ub(buf, p+5) == 101) ? 2 :
  (l == 6 && ub(buf, p) == 112 && ub(buf, p+1) == 119 && ub(buf, p+2) == 114 && ub(buf, p+3) == 105 && ub(buf, p+4) == 116 && ub(buf, p+5) == 101) ? 2 :
  (l == 6 && ub(buf, p) == 102 && ub(buf, p+1) == 99 && ub(buf, p+2) == 104 && ub(buf, p+3) == 109 && ub(buf, p+4) == 111 && ub(buf, p+5) == 100) ? 2 :
  (l == 7 && ub(buf, p) == 109 && ub(buf, p+1) == 107 && ub(buf, p+2) == 100 && ub(buf, p+3) == 105 && ub(buf, p+4) == 114 && ub(buf, p+5) == 97 && ub(buf, p+6) == 116) ? 2 :
  (l == 8 && ub(buf, p) == 117 && ub(buf, p+1) == 110 && ub(buf, p+2) == 108 && ub(buf, p+3) == 105 && ub(buf, p+4) == 110 && ub(buf, p+5) == 107 && ub(buf, p+6) == 97 && ub(buf, p+7) == 116) ? 2 : 0;

/// gs_impact: eff tok net (buf, p, l) -> int.
fn eff_tok_net(buf:int, p:int, l:int) -> int =
  (l == 3 && ub(buf, p) == 110 && ub(buf, p+1) == 101 && ub(buf, p+2) == 116) ? 4 :
  (l >= 4 && ub(buf, p) == 110 && ub(buf, p+1) == 101 && ub(buf, p+2) == 116 && ub(buf, p+3) == 95) ? 4 :
  (l == 4 && ub(buf, p) == 98 && ub(buf, p+1) == 105 && ub(buf, p+2) == 110 && ub(buf, p+3) == 100) ? 4 :
  (l == 6 && ub(buf, p) == 115 && ub(buf, p+1) == 111 && ub(buf, p+2) == 99 && ub(buf, p+3) == 107 && ub(buf, p+4) == 101 && ub(buf, p+5) == 116) ? 4 :
  (l == 6 && ub(buf, p) == 108 && ub(buf, p+1) == 105 && ub(buf, p+2) == 115 && ub(buf, p+3) == 116 && ub(buf, p+4) == 101 && ub(buf, p+5) == 110) ? 4 :
  (l == 6 && ub(buf, p) == 97 && ub(buf, p+1) == 99 && ub(buf, p+2) == 99 && ub(buf, p+3) == 101 && ub(buf, p+4) == 112 && ub(buf, p+5) == 116) ? 4 :
  (l == 6 && ub(buf, p) == 115 && ub(buf, p+1) == 101 && ub(buf, p+2) == 110 && ub(buf, p+3) == 100 && ub(buf, p+4) == 116 && ub(buf, p+5) == 111) ? 4 :
  (l == 7 && ub(buf, p) == 99 && ub(buf, p+1) == 111 && ub(buf, p+2) == 110 && ub(buf, p+3) == 110 && ub(buf, p+4) == 101 && ub(buf, p+5) == 99 && ub(buf, p+6) == 116) ? 4 :
  (l == 8 && ub(buf, p) == 114 && ub(buf, p+1) == 101 && ub(buf, p+2) == 99 && ub(buf, p+3) == 118 && ub(buf, p+4) == 102 && ub(buf, p+5) == 114 && ub(buf, p+6) == 111 && ub(buf, p+7) == 109) ? 4 : 0;

/// gs_impact: eff tok exec (buf, p, l) -> int.
fn eff_tok_exec(buf:int, p:int, l:int) -> int =
  (l == 4 && ub(buf, p) == 112 && ub(buf, p+1) == 114 && ub(buf, p+2) == 111 && ub(buf, p+3) == 99) ? 8 :
  (l == 4 && ub(buf, p) == 102 && ub(buf, p+1) == 111 && ub(buf, p+2) == 114 && ub(buf, p+3) == 107) ? 8 :
  (l == 4 && ub(buf, p) == 107 && ub(buf, p+1) == 105 && ub(buf, p+2) == 108 && ub(buf, p+3) == 108) ? 8 :
  (l == 4 && ub(buf, p) == 101 && ub(buf, p+1) == 120 && ub(buf, p+2) == 101 && ub(buf, p+3) == 99) ? 8 :
  (l == 5 && ub(buf, p) == 99 && ub(buf, p+1) == 108 && ub(buf, p+2) == 111 && ub(buf, p+3) == 110 && ub(buf, p+4) == 101) ? 8 :
  (l == 5 && ub(buf, p) == 119 && ub(buf, p+1) == 97 && ub(buf, p+2) == 105 && ub(buf, p+3) == 116 && ub(buf, p+4) == 52) ? 8 :
  (l == 6 && ub(buf, p) == 101 && ub(buf, p+1) == 120 && ub(buf, p+2) == 101 && ub(buf, p+3) == 99 && ub(buf, p+4) == 118 && ub(buf, p+5) == 101) ? 8 : 0;

/// gs_impact: eff tok mmap (buf, p, l) -> int.
fn eff_tok_mmap(buf:int, p:int, l:int) -> int =
  (l == 3 && ub(buf, p) == 98 && ub(buf, p+1) == 117 && ub(buf, p+2) == 102) ? 16 :
  (l == 3 && ub(buf, p) == 109 && ub(buf, p+1) == 101 && ub(buf, p+2) == 109) ? 16 :
  (l >= 4 && ub(buf, p) == 109 && ub(buf, p+1) == 109 && ub(buf, p+2) == 97 && ub(buf, p+3) == 112) ? 16 :
  (l == 6 && ub(buf, p) == 109 && ub(buf, p+1) == 117 && ub(buf, p+2) == 110 && ub(buf, p+3) == 109 && ub(buf, p+4) == 97 && ub(buf, p+5) == 112) ? 16 :
  (l == 8 && ub(buf, p) == 109 && ub(buf, p+1) == 112 && ub(buf, p+2) == 114 && ub(buf, p+3) == 111 && ub(buf, p+4) == 116 && ub(buf, p+5) == 101 && ub(buf, p+6) == 99 && ub(buf, p+7) == 116) ? 16 : 0;

/// gs_impact: eff tok bit (buf, p, l) -> int.
fn eff_tok_bit(buf:int, p:int, l:int) -> int =
  eff_tok_read(buf, p, l) | eff_tok_write(buf, p, l) | eff_tok_net(buf, p, l) | eff_tok_exec(buf, p, l) | eff_tok_mmap(buf, p, l);

/// gs_impact: tok end step (acc, i, st) -> int.
fn tok_end_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let buf = sget(st, 50) in
  let pos = sget(st, 51) + i in
  let n = sget(st, 52) in
  (pos >= n || is_ident(ub(buf, pos)) == 0) ? (0 - i - 1) : (i + 1);

/// gs_impact: ident len at (st, buf, pos, n) -> int.
fn ident_len_at(st:int, buf:int, pos:int, n:int) -> int =
  let s0 = sset(sset(sset(st, 50, buf), 51, pos), 52, n) in
  let r = iterate(tok_end_step, 40, 0, s0) in
  r < 0 ? (0 - r - 1) : r;

/// gs_impact: is effect kw (buf, i, n) -> int.
fn is_effect_kw(buf:int, i:int, n:int) -> int =
  (i + 7 <= n &&
   ub(buf, i) == 101 && ub(buf, i+1) == 102 && ub(buf, i+2) == 102 &&
   ub(buf, i+3) == 101 && ub(buf, i+4) == 99 && ub(buf, i+5) == 116 &&
   ub(buf, i+6) == 40) ? 1 : 0;

/// gs_impact: scan eff list step (acc, i, st) -> int.
// acc: 0=ready, 1=in_ident, <0=done
fn scan_eff_list_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let buf = sget(st, 45) in
  let pos = sget(st, 46) + i in
  let n = sget(st, 47) in
  pos >= n ? (0 - 1) :
  let c = ub(buf, pos) in
  (c == 41 || c == 10 || c == 9) ? (0 - 1) :
  is_ident(c) == 0 ? 0 :
  acc == 1 ? 1 :
  let l = ident_len_at(st, buf, pos, n) in
  let b = eff_tok_bit(buf, pos, l) in
  let slot = sget(st, 48) in
  let u = b != 0 ? sset(st, slot, sget(st, slot) | b) : st in
  1 + (u & 0);

/// gs_impact: scan eff mask range (st, buf, start, n, slot, max_len) -> int.
fn scan_eff_mask_range(st:int, buf:int, start:int, n:int, slot:int, max_len:int) -> int =
  let s0 = sset(sset(sset(sset(st, 45, buf), 46, start), 47, n), 48, slot) in
  let r = iterate(scan_eff_list_step, max_len, 0, s0) in
  s0 + (r & 0);

/// gs_impact: scan src comment skip (acc, i, st) -> int.
fn scan_src_ws_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let buf = st + 65536 in
  let pos = sget(st, 33) + i in
  let n = sget(st, 12) in
  pos >= n ? (0 - 1) :
  let c = ub(buf, pos) in
  (c == 32 || c == 9) ? (i + 1) : (0 - i - 1);

/// gs_impact: scan src line is comment (st, line_start, n) -> int.
fn scan_src_line_is_comment(st:int, line_start:int, n:int) -> int =
  let s0 = sset(st, 33, line_start) in
  let r = iterate(scan_src_ws_step, 32, 0, s0) in
  let off = r < 0 ? (0 - r - 1) : r in
  let p = line_start + off in
  (p + 2 <= n && ub(st + 65536, p) == 47 && ub(st + 65536, p + 1) == 47) ? 1 : 0;

/// gs_impact: scan src step (acc, i, st) -> int.
// slot 34 lex mode: 0=code, 1=line_comment, 2=string, 3=string_escape
fn scan_src_step(acc:int, i:int, st:int) -> int =
  let buf = st + 65536 in
  let n = sget(st, 12) in
  let s_init = i == 0 ? sset(st, 34, 0) : st in
  let mode = sget(s_init, 34) in
  let c = ub(buf, i) in
  mode == 1 ? (
    let u = c == 10 ? sset(s_init, 34, 0) : s_init in
    acc + (u & 0)
  ) :
  mode == 3 ? (
    let u = sset(s_init, 34, c == 10 ? 0 : 2) in
    acc + (u & 0)
  ) :
  mode == 2 ? (
    let u = c == 92 ? sset(s_init, 34, 3) :
            (c == 34 || c == 10) ? sset(s_init, 34, 0) : s_init in
    acc + (u & 0)
  ) :
  (c == 47 && i + 1 < n && ub(buf, i + 1) == 47) ? (
    let u = sset(s_init, 34, 1) in
    acc + (u & 0)
  ) :
  c == 34 ? (
    let u = sset(s_init, 34, 2) in
    acc + (u & 0)
  ) :
  // Check declared effect(...)
  let prev_ok = (i == 0 || is_ident(ub(buf, i - 1)) == 0) ? 1 : 0 in
  let u1 = (prev_ok == 1 && is_effect_kw(buf, i, n) == 1) ? (
    let s1 = sset(s_init, 32, 1) in
    scan_eff_mask_range(s1, buf, i + 7, n, 30, 512)
  ) : s_init in
  // Check used sys_* call site
  let u2 = (prev_ok == 1 && i + 5 <= n &&
            ub(buf, i) == 115 && ub(buf, i+1) == 121 && ub(buf, i+2) == 115 && ub(buf, i+3) == 95) ? (
    let l = ident_len_at(u1, buf, i + 4, n) in
    let b = eff_tok_bit(buf, i + 4, l) in
    b != 0 ? sset(u1, 31, sget(u1, 31) | b) : u1
  ) : u1 in
  acc + (u2 & 0);

/// gs_impact: atlas read step (acc, i, st) -> int.
effect(read) fn atlas_read_step(acc:int, i:int, st:int) -> int =
  sget(st, 3) != 0 ? acc :
  acc >= 8388608 ? (let u = sset(st, 3, 1) in acc + (u & 0)) :
  let rem = 8388608 - acc in
  let chunk = rem > 65536 ? 65536 : rem in
  let n = sys_read(sget(st, 2), sget(st, 38) + acc, chunk) in
  n <= 0 ? (let u = sset(st, 3, 1) in acc + (u & 0)) : (n > chunk ? (let u = sset(st, 3, 1) in acc + (u & 0)) : acc + n);

effect(openat, read, close, mmap)
/// gs_impact: read atlas file (st, path) -> int.
fn read_atlas_file(st:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let s0 = sset(sset(st, 2, fd), 3, 0) in
  let n = iterate(atlas_read_step, 130, 0, s0) in
  let cl = sys_close(fd + (n & 0)) in
  n + (cl & 0);

/// gs_impact: path eq step (acc, i, st) -> int.
fn path_eq_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  (ub(sget(st, 38), sget(st, 42) + i) == ub(sget(st, 40), i)) ? 1 : 0;

/// gs_impact: atlas find col4 step (acc, i, st) -> int.
// acc = tab count seen; stops when tab count reaches 3 by returning 0 - i - 1
fn atlas_find_col4_step(acc:int, i:int, st:int) -> int =
  acc < 0 ? acc :
  let abuf = sget(st, 38) in
  let pos = sget(st, 42) + i in
  let n = sget(st, 39) in
  pos >= n ? (0 - 999999) :
  let c = ub(abuf, pos) in
  c == 10 ? (0 - 999999) :
  c == 9 ? (acc == 2 ? (0 - i - 2) : acc + 1) : acc;

/// gs_impact: atlas scan step (acc, i, st) -> int.
fn atlas_scan_step(acc:int, i:int, st:int) -> int =
  let abuf = sget(st, 38) in
  let n = sget(st, 39) in
  (i != 0 && ub(abuf, i - 1) != 10) ? acc :
  ub(abuf, i) == 35 ? acc :
  let pl = sget(st, 41) in
  i + pl >= n ? acc :
  ub(abuf, i + pl) != 58 ? acc :
  let s0 = sset(st, 42, i) in
  let eq = iterate(path_eq_step, pl, 1, s0) in
  eq == 0 ? acc :
  let t = iterate(atlas_find_col4_step, 320, 0, s0) in
  t > 0 - 2 ? acc :
  t <= 0 - 999999 ? acc :
  let off = (0 - t) - 2 in
  let s1 = sset(s0, 37, 1) in
  // Scan column 4 effect list until tab (9) or newline (10)
  let s2 = scan_eff_mask_range(s1, abuf, i + off + 1, n, 35, 160) in
  acc + (s2 & 0);

/// gs_impact: source verdict (hd, dm, um, ha, af, am) -> int.
fn source_verdict(hd:int, dm:int, um:int, ha:int, af:int, am:int) -> int =
  (hd == 1 && ((um & dm) != um)) ? verdict_refuted() :
  (ha == 1 && af == 1 && ((um & am) != um)) ? verdict_refuted() :
  hd == 0 ? verdict_unknown() :
  (ha == 1 && af == 0) ? verdict_unknown() :
  (dm == um && (ha == 0 || am == dm)) ? verdict_proven() :
  verdict_bounded_pass();

effect(openat, read, close, write, mmap)
/// gs_impact: run check source (st, src_path, has_atlas, atlas_path) -> int.
fn run_check_source(st:int, src_path:int, has_atlas:int, atlas_path:int) -> int =
  let p = (ub(src_path, 0) == 46 && ub(src_path, 1) == 47) ? (src_path + 2) : src_path in
  let pl = cstrlen(p) in
  let s0 = sset(sset(sset(sset(sset(st, 30, 0), 31, 0), 32, 0), 34, 0), 35, 0) in
  let s0 = sset(sset(sset(sset(s0, 36, has_atlas), 37, 0), 40, p), 41, pl) in
  let n = read_file(s0, src_path) in
  n <= 0 ? (
    let o = ob_put8(sset(s0, 0, 0), 86, 69, 82, 68, 73, 67, 84, 61) in
    let o = ob_put8(o, 85, 78, 75, 78, 79, 87, 78, 32) in
    let o = ob_put8(o, 114, 101, 97, 115, 111, 110, 61, 117) in
    let o = ob_put8(o, 110, 114, 101, 97, 100, 97, 98, 108) in
    let o = ob_put(ob_put(o, 101), 10) in
    let fl = ob_flush(o) in
    verdict_unknown() + (fl & 0)
  ) :
  let s1 = sset(s0, 12, n) in
  let r_src = iterate(scan_src_step, n, 0, s1) in
  let s2 = s1 + (r_src & 0) in
  let s3 = has_atlas == 1 ? (
    let abuf = sys_mmap_rw(8388608) in
    abuf < 0 ? s2 :
    let s2b = sset(s2, 38, abuf) in
    let an = read_atlas_file(s2b, atlas_path) in
    an <= 0 ? s2b :
    let s2c = sset(s2b, 39, an) in
    let ra = iterate(atlas_scan_step, an, 0, s2c) in
    s2c + (ra & 0)
  ) : s2 in
  let hd = sget(s3, 32) in
  let dm = sget(s3, 30) in
  let um = sget(s3, 31) in
  let af = sget(s3, 37) in
  let am = sget(s3, 35) in
  let v = source_verdict(hd, dm, um, has_atlas, af, am) in
  let o = ob_put8(sset(s3, 0, 0), 86, 69, 82, 68, 73, 67, 84, 61) in
  let o = v == verdict_proven() ? sset(ob_put8(o, 80, 82, 79, 86, 69, 78, 32, 0), 0, 15) :
          v == verdict_bounded_pass() ? sset(ob_put8(ob_put8(o, 66, 79, 85, 78, 68, 69, 68, 95), 80, 65, 83, 83, 32, 0, 0, 0), 0, 21) :
          v == verdict_unknown() ? ob_put8(o, 85, 78, 75, 78, 79, 87, 78, 32) :
          ob_put8(o, 82, 69, 70, 85, 84, 69, 68, 32) in
  let o = ob_put4(o, 100, 101, 99, 108) in
  let o = ob_put_int(ob_put(o, 61), dm) in
  let o = ob_put(o, 32) in
  let o = ob_put4(o, 117, 115, 101, 100) in
  let o = ob_put_int(ob_put(o, 61), um) in
  let o = ob_put8(o, 32, 97, 116, 108, 97, 115, 61, 0) in
  let o = ob_put_int(sset(o, 0, sget(o, 0) - 1), am) in
  let o = ob_put4(o, 32, 104, 100, 61) in
  let o = ob_put_int(o, hd) in
  let o = ob_put4(o, 32, 104, 97, 61) in
  let o = ob_put_int(o, has_atlas) in
  let o = ob_put4(o, 32, 97, 102, 61) in
  let o = ob_put_int(o, af) in
  let o = ob_put8(o, 32, 115, 97, 108, 116, 61, 49, 52) in
  let o = ob_put8(o, 48, 51, 52, 48, 46, 46, 49, 52) in
  let o = ob_put8(o, 48, 51, 53, 57, 32, 102, 105, 108) in
  let o = ob_put(ob_put(o, 101), 61) in
  let o = ob_put_cstr(o, src_path) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  v + (fl & 0);

/// gs_impact: is verify oracle (p) -> int.
fn is_verify_oracle(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 118 && ub(p, 3) == 101 && ub(p, 4) == 114 && ub(p, 5) == 105 && ub(p, 6) == 102 && ub(p, 7) == 121 && ub(p, 8) == 45 && ub(p, 9) == 111 && ub(p, 10) == 114 && ub(p, 11) == 97 && ub(p, 12) == 99 && ub(p, 13) == 108 && ub(p, 14) == 101 && ub(p, 15) == 0 ? 1 : 0;

/// gs_impact: is verify neg (p) -> int.
fn is_verify_neg(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 118 && ub(p, 3) == 101 && ub(p, 4) == 114 && ub(p, 5) == 105 && ub(p, 6) == 102 && ub(p, 7) == 121 && ub(p, 8) == 45 && ub(p, 9) == 110 && ub(p, 10) == 101 && ub(p, 11) == 103 && ub(p, 12) == 97 && ub(p, 13) == 116 && ub(p, 14) == 105 && ub(p, 15) == 118 && ub(p, 16) == 101 && ub(p, 17) == 0 ? 1 : 0;

effect(write, fs_ro, mmap)
/// gs_impact: run verify oracle (st) -> int.
fn run_verify_oracle(st:int) -> int =
  let s = oracle_salt_base() in
  let pos = oracle_pos_ok(s) in
  let n_seq = oracle_seq_neg_ok(s) in
  let n_eff = oracle_eff_neg_ok() in
  let n_mig = oracle_mig_neg_ok() in
  let n_inv = oracle_inv_neg_ok() in
  let n_reu = oracle_reuse_neg_ok() in
  let tot_neg = n_seq + n_eff + n_mig + n_inv + n_reu in
  let ok = (pos == 6 && tot_neg == 22) ? 1 : 0 in
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 71, 83, 95, 73, 77, 80, 95, 79) in
  let o = ob_put8(o, 82, 65, 67, 76, 69, 95, ok == 1 ? 79 : 70, ok == 1 ? 75 : 65) in
  let o = ob_put8(o, 32, 115, 97, 108, 116, 61, 49, 51) in
  let o = ob_put8(o, 57, 51, 50, 48, 46, 46, 49, 51) in
  let o = ob_put8(o, 57, 51, 51, 57, 32, 112, 111, 115) in
  let o = ob_put_int(ob_put(o, 61), pos) in
  let o = ob_put8(o, 32, 114, 101, 102, 117, 116, 101, 100) in
  let o = ob_put_int(ob_put(o, 61), tot_neg) in
  let o = ob_put(ob_put(ob_put(o, 47), 50), 50) in
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  (ok == 1 ? 0 : 3) + (fl & 0);

effect(write, fs_ro, mmap)
/// gs_impact: run verify neg (st, mode_ptr) -> int.
fn run_verify_neg(st:int, mode_ptr:int) -> int =
  let s = oracle_salt_base() in
  let c0 = ub(mode_ptr, 0) in
  let v =
    c0 == 115 ? verify_event_seq4(1, 3, 4, 0, s, s + 1) :
    c0 == 101 ? verify_effect_sub(1, 1, 2) :
    c0 == 109 ? verify_state_mig(2, 1, 7, 7, 1, 1) :
    c0 == 105 ? verify_contract_vs_inv(100, 50, 120, 30, 20, 1) :
    c0 == 114 ? proof_reuse_verdict(0, 1, 1, 1, 1) :
    verdict_unknown() in
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 86, 69, 82, 68, 73, 67, 84, 61) in
  let o = v == verdict_proven() ? ob_put8(o, 80, 82, 79, 86, 69, 78, 10, 0) :
          v == verdict_bounded_pass() ? ob_put8(o, 66, 79, 85, 78, 68, 69, 68, 10) :
          v == verdict_unknown() ? ob_put8(o, 85, 78, 75, 78, 79, 87, 78, 10) :
          ob_put8(o, 82, 69, 70, 85, 84, 69, 68, 10) in
  let o = (v == verdict_proven()) ? sset(o, 0, sget(o, 0) - 1) : o in
  let fl = ob_flush(o) in
  v + (fl & 0);

effect(write, fs_ro, mmap)
/// gs_impact: run selftest (st) -> int =.
fn run_selftest(st:int) -> int =
  // Symbol "foo" at st+256
  let u0 = put_b(st + 256, 0, 102) in
  let u1 = put_b(st + 256, u0, 111) in
  let u2 = put_b(st + 256, u1, 111) in
  let u3 = put_b(st + 256, u2, 0) in
  // Buffer "fn foo()=1;foo()+foobar()" at st+65536 (1 def, 1 ref, foobar ignored!)
  let b = st + 65536 in
  let o = put_b(b, 0, 102) in
  let o = put_b(b, o, 110) in
  let o = put_b(b, o, 32) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 40) in
  let o = put_b(b, o, 41) in
  let o = put_b(b, o, 59) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 40) in
  let o = put_b(b, o, 41) in
  let o = put_b(b, o, 43) in
  let o = put_b(b, o, 102) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 111) in
  let o = put_b(b, o, 98) in
  let o = put_b(b, o, 97) in
  let o = put_b(b, o, 114) in
  let s0 = sset(sset(st + (u3 & 0), 10, st + 256), 11, 3) in
  let s1 = scan_loaded_buf(s0, o) in
  let ok = (sget(s1, 14) == 1 && sget(s1, 15) == 1 && oracle_verify_all() == 1) ? 1 : 0 in
  let ob = ob_put4(sset(s1, 0, 0), 71, 83, 95, 73) in // GS_I
  let ob = ob_put4(ob, 77, 80, 95, 83) in             // MP_S
  let ob = ob_put4(ob, 84, 95, ok == 1 ? 79 : 70, ok == 1 ? 75 : 65) in
  let ob = ob_put(ob, 10) in
  let fl = ob_flush(ob) in
  (ok == 1 ? 0 : 1) + (fl & 0);

/// gs_impact: is scan (p) -> int = ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 ? 1 : 0;.
fn is_scan(p:int) -> int = ub(p, 0) == 115 && ub(p, 1) == 99 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 0 ? 1 : 0;

/// gs_impact: is list domains (p) -> int =.
fn is_list_domains(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 108 && ub(p, 3) == 105 && ub(p, 4) == 115 && ub(p, 5) == 116 && ub(p, 6) == 45 && ub(p, 7) == 100 && ub(p, 8) == 111 && ub(p, 9) == 109 && ub(p, 10) == 97 && ub(p, 11) == 105 && ub(p, 12) == 110 && ub(p, 13) == 115 && ub(p, 14) == 0 ? 1 : 0;
/// gs_impact: is dry run (p) -> int =.
fn is_dry_run(p:int) -> int =
  ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 100 && ub(p, 3) == 114 && ub(p, 4) == 121 && ub(p, 5) == 45 && ub(p, 6) == 114 && ub(p, 7) == 117 && ub(p, 8) == 110 && ub(p, 9) == 0 ? 1 : 0;
/// gs_impact: is plan (p) -> int =.
fn is_plan(p:int) -> int =
  ub(p, 0) == 112 && ub(p, 1) == 108 && ub(p, 2) == 97 && ub(p, 3) == 110 && ub(p, 4) == 0 ? 1 : 0;
/// gs_impact: is help (p) -> int =.
fn is_help(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 104 && ub(p, 2) == 0) ||
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 104 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 112 && ub(p, 6) == 0) ? 1 : 0;

/// gs_impact: ob put8 (st, a, b, c, ...) -> int =.
fn ob_put8(st:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> int =
  ob_put4(ob_put4(st, a, b, c, d), e, f, g, h);

effect(write, fs_ro, mmap)
/// gs_impact: run list domains (st) -> int =.
fn run_list_domains(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 111,102,102,105, 99,101, 95,101) in // office_e
  let o = ob_put8(o, 120, 97, 99,116, 32, 49, 53, 10) in // xact 15\n
  let o = ob_put8(o, 111,102,102,105, 99,101, 95, 50) in // office_2
  let o = ob_put8(o,  48, 52, 56, 32, 57, 10, 99, 97) in // 048 9\nca
  let o = ob_put8(o, 116, 97,108,111,103, 32, 54, 10) in // talog 6\n
  let o = ob_put8(o, 103,114,101,101,110, 99,104, 97) in // greencha
  let o = ob_put8(o, 116, 95,101, 50,101, 32, 50, 48) in // t_e2e 20
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 115,108,116,101,115,104,107, 97) in // slteshka
  let o = ob_put8(o,  95,101, 50,101, 32, 50, 48, 10) in // _e2e 20\n
  let o = ob_put8(o, 112,114,111,111,102, 95,114,101) in // proof_re
  let o = ob_put8(o,  99,101,105,112,116, 32, 49, 53) in // ceipt 15
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 108,111, 99, 97,108, 95, 97, 99) in // local_ac
  let o = ob_put8(o, 116,105,118, 97,116,101, 32, 49) in // tivate 1
  let o = ob_put(ob_put(o, 53), 10) in
  let o = ob_put8(o, 116,114,105, 97,100, 95,118,101) in // triad_ve
  let o = ob_put8(o, 114,105,102,105,101,114, 32, 50) in // rifier 2
  let o = ob_put(ob_put(o, 48), 10) in
  let o = ob_put8(o, 115,121,109,115,116,111,114,101) in // symstore
  let o = ob_put4(o,  32, 50, 48, 10) in
  let o = ob_put8(o, 112,107,103, 95, 99,108,105, 32) in // pkg_cli
  let o = ob_put4(o,  50, 48, 10,103) in
  let o = ob_put8(o, 115, 95,114,117,110, 95,116, 99) in // s_run_tc
  let o = ob_put4(o, 102,112, 32, 49) in
  let o = ob_put(ob_put(o, 52), 10) in
  let o = ob_put8(o, 115,108,116,101,115,104,107, 97) in // slteshka
  let o = ob_put8(o,  95,115,101, 99, 95,103,117, 97) in // _sec_gua
  let o = ob_put4(o, 114,100, 32, 54) in
  let o = ob_put(o, 10) in
  let o = ob_put8(o, 115,101,115,115,105,111,110, 95) in // session_
  let o = ob_put8(o, 108,111,111,112, 32, 55, 10,114) in // loop 7\nr
  let o = ob_put8(o, 101, 99,111,114,100, 95,101,109) in // ecord_em
  let o = ob_put8(o, 105,116,116,101,114, 32, 55, 10) in // itter 7\n
  let o = ob_put8(o, 115,121,109,115,116,111,114,101) in // symstore
  let o = ob_put8(o,  95,105,110, 99,114, 32, 54, 10) in // _incr 6\n
  let o = ob_put8(o, 103,115, 95,109,105,110,105, 95) in // gs_mini_
  let o = ob_put8(o, 108,111,119,101,114, 32, 54, 10) in // lower 6\n
  let o = ob_put8(o, 102,114, 97,109,101, 95,115,101) in // frame_se
  let o = ob_put8(o, 115,115,105,111,110, 95,112,111) in // ssion_po
  let o = ob_put8(o, 111,108, 32, 54, 10, 84, 79, 84) in // ol 6\nTOT
  let o = ob_put8(o,  65, 76, 32, 50, 49, 50, 10,  0) in // AL 212\n\0
  let o = sset(o, 0, sget(o, 0) - 1) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(write, fs_ro, mmap)
/// gs_impact: run help (st) -> int =.
fn run_help(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o, 103,115, 95,105,109,112, 97, 99) in // gs_impac
  let o = ob_put8(o, 116, 58, 32, 45, 45,115,101,108) in // t: --sel
  let o = ob_put8(o, 102,116,101,115,116,124, 45, 45) in // ftest|--
  let o = ob_put8(o, 108,105,115,116, 45,100,111,109) in // list-dom
  let o = ob_put8(o,  97,105,110,115,124, 45, 45,100) in // ains|--d
  let o = ob_put8(o, 114,121, 45,114,117,110,124,115) in // ry-run|s
  let o = ob_put8(o,  99, 97,110,124,112,108, 97,110) in // can|plan
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(write, fs_ro, mmap)
/// gs_impact: run dry run (st) -> int =.
fn run_dry_run(st:int) -> int =
  let o = sset(st, 0, 0) in
  let o = ob_put8(o,  71, 83, 95, 73, 77, 80, 95, 68) in // GS_IMP_D
  let o = ob_put8(o,  82, 89, 95, 82, 85, 78, 32,111) in // RY_RUN o
  let o = ob_put8(o, 107, 61, 49, 32,100,111,109, 97) in // k=1 doma
  let o = ob_put8(o, 105,110,115, 61, 49, 55, 32,116) in // ins=17 t
  let o = ob_put8(o, 111,116, 97,108, 61, 50, 49, 50) in // otal=212
  let o = ob_put(o, 10) in
  let fl = ob_flush(o) in
  0 + (fl & 0);

effect(openat, read, close, write, mmap, exit_group)
/// gs_impact: main (argc_dummy) -> int =.
fn main(argc_dummy:int) -> int =
  let argc = cli_argc() in
  argc < 2 ? sys_exit(201) :
  let st = sys_mmap_rw(655360) in
  st < 0 ? sys_exit(202) :
  let a1 = cli_argv_ptr(1) in
  is_help(a1) == 1 ? sys_exit(run_help(st)) :
  is_selftest(a1) == 1 ? sys_exit(run_selftest(st)) :
  is_list_domains(a1) == 1 ? sys_exit(run_list_domains(st)) :
  is_dry_run(a1) == 1 ? sys_exit(run_dry_run(st)) :
  is_verify_oracle(a1) == 1 ? sys_exit(run_verify_oracle(st)) :
  is_verify_neg(a1) == 1 ? (argc < 3 ? sys_exit(201) : sys_exit(run_verify_neg(st, cli_argv_ptr(2)))) :
  is_check_source(a1) == 1 ? (argc < 3 ? sys_exit(201) : (argc >= 4 ? sys_exit(run_check_source(st, cli_argv_ptr(2), 1, cli_argv_ptr(3))) : sys_exit(run_check_source(st, cli_argv_ptr(2), 0, 0)))) :
  (is_scan(a1) == 1 || is_plan(a1) == 1) ? (
    argc < 4 ? sys_exit(201) :
    let sym = cli_argv_ptr(2) in
    let sl = cstrlen(sym) in
    sl <= 0 ? sys_exit(201) :
    let s0 = sset(sset(sset(sset(st, 0, 0), 10, sym), 11, sl), 23, argc) in
    let s1 = sset(sset(sset(s0, 20, 0), 21, 0), 22, 0) in
    let cnt = argc - 3 in
    let r = iterate(scan_argv_step, cnt, 0, s1) in
    let s2 = s1 + (r & 0) in
    let o = ob_put4(s2, 71, 83, 95, 73) in // GS_I
    let o = ob_put4(o, 77, 80, 95, 79) in  // MP_O
    let o = ob_put(o, 75) in
    let o = ob_put_int(ob_put4(o, 32, 100, 61, 32), sget(s2, 20)) in
    let o = ob_put_int(ob_put4(o, 32, 114, 61, 32), sget(s2, 21)) in
    let o = ob_put_int(ob_put4(o, 32, 102, 61, 32), sget(s2, 22)) in
    let o = ob_put(o, 10) in
    let fl = ob_flush(o) in
    sys_exit(0 + (fl & 0))
  ) : sys_exit(201);
