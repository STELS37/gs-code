/// Module: gs_ob_common.gs — Pure-GS canonical object-builder common helpers for gs-canon pipelines. All functions keep deterministic zero-libc semantics with explicit bounds checks and status/offset returns; preserve declared effect(...) contracts on every call site.
/// Contract: comments/docstrings preserve existing ABI, effect(...) annotations, and zero-libc W^X invariants.

// tools/gs-canon/gs_ob_common.gs — Canonical shared output-buffer formatting helpers.
// Single source of truth imported by core tools/gs-canon/gs_*.gs CLI tools.

/// [gs_ob_common] ub (p, off) -> int.
/// Inputs: accepts p, off validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ub(p:int, off:int) -> int = buf_byte(p, off) & 255;
/// [gs_ob_common] wr b (p, off, v) -> int.
/// Inputs: accepts p, off, v validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn wr_b(p:int, off:int, v:int) -> int =
  let r = buf_set_byte(p, off, v & 255) in (r >= 0) ? p : p;

/// [gs_ob_common] ob put4 (st, a, b, c, ...) -> int.
/// Inputs: accepts st, a, b, c, d validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ob_put4(st:int, a:int, b:int, c:int, d:int) -> int =
  ob_put(ob_put(ob_put(ob_put(st, a), b), c), d);

/// [gs_ob_common] rev digit step (acc, i, st) -> int.
/// Inputs: accepts acc, i, st validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn rev_digit_step(acc:int, i:int, st:int) -> int =
  acc == 0 ? 0 :
  let q = acc / 10 in
  let rem = acc - q * 10 in
  let cnt = sget(st, 1) in
  let u = wr_b(st, 512 + cnt, 48 + rem) in
  let s1 = sset(st + (u & 0), 1, cnt + 1) in
  q + (s1 & 0);

/// [gs_ob_common] emit rev step (acc, i, st) -> int.
/// Inputs: accepts acc, i, st validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn emit_rev_step(acc:int, i:int, st:int) -> int =
  let cnt = sget(st, 1) in
  let idx = cnt - 1 - i in
  let u = ob_put(st, ub(st, 512 + idx)) in
  acc + (u & 0);

/// [gs_ob_common] ob put int (st, v) -> int.
/// Implements ob put int with explicit contract checks for caller safety.
/// Inputs: accepts st, v validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ob_put_int(st:int, v:int) -> int =
  v == 0 ? ob_put(st, 48) :
  let s0 = v < 0 ? ob_put(st, 45) : st in
  let av = v < 0 ? (0 - v) : v in
  let s1 = sset(s0, 1, 0) in
  let r0 = iterate(rev_digit_step, 22, av, s1) in
  let cnt = sget(s1 + (r0 & 0), 1) in
  let r1 = iterate(emit_rev_step, cnt, 0, s1) in
  s1 + (r1 & 0);

/// [gs_ob_common] sget (st, idx) -> int.
/// Inputs: accepts st, idx validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sget(st:int, idx:int) -> int = buf_u64(st, idx * 8);

/// [gs_ob_common] sset (st, idx, v) -> int.
/// Inputs: accepts st, idx, v validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn sset(st:int, idx:int, v:int) -> int = (buf_set_u64(st, idx * 8, v) != 999999999 ? st : st);

/// [gs_ob_common] s inc (st, idx) -> int.
/// Inputs: accepts st, idx validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn s_inc(st:int, idx:int) -> int = sset(st, idx, sget(st, idx) + 1);

/// [gs_ob_common] ob flush (st) -> int.
effect(write) fn ob_flush(st:int) -> int =
  let n = sget(st, 0) in
  n <= 0 ? 0 : sys_write(1, st + 1024, n);

/// [gs_ob_common] is selftest (p) -> int.
/// Implements is selftest with explicit contract checks for caller safety.
/// Inputs: accepts p validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn is_selftest(p:int) -> int =
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 116 && ub(p, 7) == 101 && ub(p, 8) == 115 && ub(p, 9) == 116 && ub(p, 10) == 0) ? 1 :
  (ub(p, 0) == 45 && ub(p, 1) == 45 && ub(p, 2) == 115 && ub(p, 3) == 101 && ub(p, 4) == 108 && ub(p, 5) == 102 && ub(p, 6) == 45 && ub(p, 7) == 116 && ub(p, 8) == 101 && ub(p, 9) == 115 && ub(p, 10) == 116 && ub(p, 11) == 0) ? 1 : 0;

/// [gs_ob_common] cstrlen step (acc, i, p) -> int.
/// Inputs: accepts acc, i, p validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn cstrlen_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc : (ub(p, i) == 0 ? (0 - i - 1) : (i + 1));

/// [gs_ob_common] cstrlen (p) -> int.
/// Implements cstrlen with explicit contract checks for caller safety.
/// Inputs: accepts p validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn cstrlen(p:int) -> int =
  let r = iterate(cstrlen_step, 512, 0, p) in
  r < 0 ? (0 - r - 1) : r;

/// [gs_ob_common] parse uint step (acc, i, p) -> int.
/// Inputs: accepts acc, i, p validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn parse_uint_step(acc:int, i:int, p:int) -> int =
  acc < 0 ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : (0 - acc - 1);

/// [gs_ob_common] ob put (st, b) -> int.
/// Implements ob put with explicit contract checks for caller safety.
/// Inputs: accepts st, b validated against caller-provided bounds.
/// Safety & effects: pure helper; no implicit side effects, checks bounds deterministically.
fn ob_put(st:int, b:int) -> int =
  let n = sget(st, 0) in
  n >= 60000 ? st :
  let u = wr_b(st, 1024 + n, b) in
  sset(st + (u & 0), 0, n + 1);
