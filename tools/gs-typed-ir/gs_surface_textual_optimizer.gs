import "tools/gs-typed-ir/gs_surface_lowering_core.gs"
import "tools/gs-typed-ir/gs_surface_decl_env.gs"
import "tools/gs-typed-ir/gs_typed_ir_frontend.gs"
// Post-lowering bounded textual optimizer. The caller validates raw TIR before this pass.
// Public entry opt_tir_post modifies only the provided bridge arena. No parser or backend entry.

// === Phase 6F: Safe Post-Lowering TIR Optimizer (Unreachable DCE, Copy-Prop, Pure-Temp DCE) ===
// Operates on emitted TIR in m + o_out() (length st_g(m, 16)) when o_opt_no() == 0.
// Strictly preserves:
//   - all slice_get / slice_set bounds checks and OOB_TRAP semantics
//   - all get / set / arena / control-flow statements
//   - exact bit-for-bit IEEE-754 f32 parity across x86_64, AArch64, WASM32
/// Return arena offset pointer for opt buf.
fn o_opt_buf() -> int = 2916352;  // 512 KiB temp copy of TIR
/// Return arena offset pointer for opt ln.
fn o_opt_ln()  -> int = 3440640;  // 2048 * 32B: [off, len, dead, 0]
/// Return arena offset pointer for opt st.
fn o_opt_st()  -> int = 3506176;  // state header
/// Return arena offset pointer for opt cp.
fn o_opt_cp()  -> int = 3506688;  // 256 * 32B: [dst_off, dst_len, src_off, src_len]

/// TIR optimizer pass helper: g.
effect(mmap) fn op_g(m:int, o:int) -> int = buf_u64(m + o_opt_st(), o);
/// TIR optimizer pass helper: s.
effect(mmap) fn op_s(m:int, o:int, v:int) -> int = w28_sttb_p64(m + o_opt_st(), o, v);

/// TIR optimizer pass helper: is id c.
fn op_is_id_c(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;


/// TIR optimizer pass helper: eq s.
effect(mmap) fn op_eq_s(idx:int, i:int, m:int) -> int =
  (idx != 0) ? idx : (
    let p1 = op_g(m, 80) in let p2 = op_g(m, 88) in
    (w28_sttb_ub(p1, i) == w28_sttb_ub(p2, i)) ? 0 : 1
  );


/// TIR optimizer pass helper: match bytes.
effect(mmap) fn op_match_bytes(m:int, p1:int, p2:int, len:int) -> int =
  let _0 = op_s(m, 80, p1) + op_s(m, 88, p2) in
  (iterate(op_eq_s, len, _0 & 0, m) == 0) ? 1 : 0;


/// TIR optimizer pass helper: find nl s.
effect(mmap) fn op_find_nl_s(p:int, _i:int, m:int) -> int =
  let blen = op_g(m, 24) in
  (p < 0 || p >= blen) ? (0 - 1) : (
    (w28_sttb_ub(m + o_opt_buf(), p) == 10) ? p : (p + 1)
  );

// Split m + o_opt_buf() [0..blen) into lines in o_opt_ln()

/// TIR optimizer pass helper: split s.
effect(mmap) fn op_split_s(pos:int, _i:int, m:int) -> int =
  let blen = op_g(m, 24) in
  let n = op_g(m, 0) in
  (pos < 0 || pos >= blen || n >= 2040) ? (0 - 1) : (
    let bp = m + o_opt_buf() in
    // find '\n'
    let _0 = op_s(m, 96, pos) in
    let j = iterate(op_find_nl_s, 512, pos, m) in
    let endp = (j < 0) ? blen : j in
    let le = m + o_opt_ln() + n * 32 in
    let _1 = w28_sttb_p64(le, 0, pos) + w28_sttb_p64(le, 8, endp - pos) + w28_sttb_p64(le, 16, 0) + w28_sttb_p64(le, 24, 0) in
    let _2 = op_s(m, 0, n + 1) in
    let np = (j < 0) ? blen : (j + 1) in
    np + ((_0 + _1 + _2) & 0)
  );


/// TIR optimizer pass helper: split lines.
effect(mmap) fn op_split_lines(m:int, blen:int) -> int =
  let _0 = op_s(m, 0, 0) + op_s(m, 24, blen) in
  let _1 = iterate(op_split_s, 2040, _0 & 0, m) in
  op_g(m, 0) + (_1 & 0);

// Pass A: unreachable statements after `return ` in the same brace block

/// TIR optimizer pass helper: unreach s.
effect(mmap) fn op_unreach_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
    let lp = m + o_opt_buf() + lo in
    let dead_d = op_g(m, 16) in
    let depth = op_g(m, 32) in
    let is_close = (ll >= 1 && w28_sttb_ub(lp, 0) == 125) ? 1 : 0 in
    let is_open = (ll >= 1 && w28_sttb_ub(lp, ll - 1) == 123 && is_close == 0) ? 1 : 0 in
    let is_ret = (ll >= 7 && w28_sttb_ub(lp, 0) == 114 && w28_sttb_ub(lp, 1) == 101 && w28_sttb_ub(lp, 2) == 116 &&
                  w28_sttb_ub(lp, 3) == 117 && w28_sttb_ub(lp, 4) == 114 && w28_sttb_ub(lp, 5) == 110 && w28_sttb_ub(lp, 6) == 32) ? 1 : 0 in
    let _0 = (is_close != 0) ? (
               let nd = (depth > 0) ? (depth - 1) : 0 in
               let ndd = (dead_d == depth) ? (0 - 1) : dead_d in
               op_s(m, 32, nd) + op_s(m, 16, ndd)
             ) :
             (dead_d >= 0 && depth >= dead_d && is_open == 0) ? (
               w28_sttb_p64(le, 16, 1)
             ) :
             (is_ret != 0 && dead_d < 0) ? (
               op_s(m, 16, depth)
             ) :
             (is_open != 0 && dead_d < 0) ? (
               op_s(m, 32, depth + 1)
             ) : 0 in
    (idx + 1) + (_0 & 0)
  );

// Preserve memory operations, checked integer quotient/remainder, checked
// f32_to_i64 and the typed capability select until Typed IR validation. A checked arithmetic
// operation must execute in its authored control region even if unused;
// a proven nontrapping arithmetic expression may be folded by later passes.
// Removing an unused select here would hide an invalid condition type.

/// TIR optimizer pass helper: has eff s.
effect(mmap) fn op_has_eff_s(pos:int, _i:int, m:int) -> int =
  let len = op_g(m, 104) in
  (pos < 0 || pos >= len) ? pos : (
    let p = op_g(m, 96) in
    let rem = len - pos in
    let ch = w28_sttb_ub(p,pos) in
    let hit =
      (ch == 47 || ch == 37) ? 1 :
      (rem >= 11 && ch == 102 && w28_sttb_ub(p,pos+1)==51 && w28_sttb_ub(p,pos+2)==50 &&
       w28_sttb_ub(p,pos+3)==95 && w28_sttb_ub(p,pos+4)==116 && w28_sttb_ub(p,pos+5)==111 &&
       w28_sttb_ub(p,pos+6)==95 && w28_sttb_ub(p,pos+7)==105 && w28_sttb_ub(p,pos+8)==54 &&
       w28_sttb_ub(p,pos+9)==52 && w28_sttb_ub(p,pos+10)==40) ? 1 :
      (rem >= 6 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 108 && w28_sttb_ub(p, pos+2) == 105 && w28_sttb_ub(p, pos+3) == 99 && w28_sttb_ub(p, pos+4) == 101 && w28_sttb_ub(p, pos+5) == 95) ? 1 :
      (rem >= 7 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 108 && w28_sttb_ub(p, pos+3) == 101 && w28_sttb_ub(p, pos+4) == 99 && w28_sttb_ub(p, pos+5) == 116 && w28_sttb_ub(p, pos+6) == 40) ? 1 :
      (rem >= 6 && w28_sttb_ub(p, pos) == 97 && w28_sttb_ub(p, pos+1) == 114 && w28_sttb_ub(p, pos+2) == 101 && w28_sttb_ub(p, pos+3) == 110 && w28_sttb_ub(p, pos+4) == 97 && w28_sttb_ub(p, pos+5) == 40) ? 1 :
      (rem >= 4 && w28_sttb_ub(p, pos) == 103 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 116 && w28_sttb_ub(p, pos+3) == 40) ? 1 :
      (rem >= 4 && w28_sttb_ub(p, pos) == 115 && w28_sttb_ub(p, pos+1) == 101 && w28_sttb_ub(p, pos+2) == 116 && w28_sttb_ub(p, pos+3) == 40) ? 1 :
      0 in
    (hit != 0) ? (0 - 1) : (pos + 1)
  );


/// TIR optimizer pass helper: line has effect.
effect(mmap) fn op_line_has_effect(m:int, lp:int, ll:int) -> int =
  let _0 = op_s(m, 96, lp) + op_s(m, 104, ll) in
  (iterate(op_has_eff_s, ll, _0 & 0, m) < 0) ? 1 : 0;

// Parse `let <id>: <ty> = <rhs>;`
// Sets st+112 = id_off_in_buf, st+120 = id_len, st+128 = rhs_off_in_buf, st+136 = rhs_len; returns 1 if matched

/// TIR optimizer pass helper: skip id s.
effect(mmap) fn op_skip_id_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos >= endp) ? pos : (
    (op_is_id_c(w28_sttb_ub(m + o_opt_buf(), pos)) != 0) ? (pos + 1) : pos
  );


/// TIR optimizer pass helper: skip ws s.
effect(mmap) fn op_skip_ws_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos >= endp) ? pos : (
    (w28_sttb_ub(m + o_opt_buf(), pos) == 32) ? (pos + 1) : pos
  );


/// TIR optimizer pass helper: parse let.
effect(mmap) fn op_parse_let(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  (ll < 12 || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
    let _0 = op_s(m, 104, endp) in
    let id_s = lo + 4 in
    let id_e = iterate(op_skip_id_s, 64, id_s + (_0 & 0), m) in
    (id_e <= id_s) ? 0 : (
      let p1 = iterate(op_skip_ws_s, 8, id_e, m) in
      (p1 >= endp || w28_sttb_ub(bp, p1) != 58) ? 0 : (
        let p2 = iterate(op_skip_ws_s, 8, p1 + 1, m) in
        let ty_e = iterate(op_skip_id_s, 16, p2, m) in
        let p3 = iterate(op_skip_ws_s, 8, ty_e, m) in
        (p3 >= endp || w28_sttb_ub(bp, p3) != 61) ? 0 : (
          let rhs_s = iterate(op_skip_ws_s, 8, p3 + 1, m) in
          let rhs_e = endp - 1 in
          (rhs_e <= rhs_s) ? 0 : (
            let _1 = op_s(m, 112, id_s) + op_s(m, 120, id_e - id_s) +
                     op_s(m, 128, rhs_s) + op_s(m, 136, rhs_e - rhs_s) in
            1 + (_1 & 0)
          )
        )
      )
    )
  );

// Check if rhs [ro..ro+rl) is a simple copy target (single identifier or int literal, no spaces/parens)

/// TIR optimizer pass helper: is simple s.
effect(mmap) fn op_is_simple_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 144) in
  (pos < 0 || pos >= endp) ? pos : (
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (op_is_id_c(c) != 0 || c == 45) ? (pos + 1) : (0 - 1)
  );


/// TIR optimizer pass helper: is simple atom.
effect(mmap) fn op_is_simple_atom(m:int, ro:int, rl:int) -> int =
  (rl <= 0 || rl > 32) ? 0 : (
    let _0 = op_s(m, 144, ro + rl) in
    (iterate(op_is_simple_s, rl, ro + (_0 & 0), m) >= 0) ? 1 : 0
  );

// Search for whole-identifier [id_off..id_off+id_len) inside line [lo..lo+ll)

/// TIR optimizer pass helper: find id s.
effect(mmap) fn op_find_id_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 152) in
  let id_len = op_g(m, 120) in
  (pos < 0 || pos + id_len > endp) ? pos : (
    let bp = m + o_opt_buf() in
    let id_off = op_g(m, 112) in
    let prev_ok = (pos == op_g(m, 160) || op_is_id_c(w28_sttb_ub(bp, pos - 1)) == 0) ? 1 : 0 in
    let next_ok = (pos + id_len == endp || op_is_id_c(w28_sttb_ub(bp, pos + id_len)) == 0) ? 1 : 0 in
    (prev_ok != 0 && next_ok != 0 && op_match_bytes(m, bp + pos, bp + id_off, id_len) != 0) ?
      (0 - 1) : (pos + 1)
  );


/// TIR optimizer pass helper: line uses id.
effect(mmap) fn op_line_uses_id(m:int, lo:int, ll:int) -> int =
  let _0 = op_s(m, 152, lo + ll) + op_s(m, 160, lo) in
  (iterate(op_find_id_s, ll, lo + (_0 & 0), m) < 0) ? 1 : 0;

// Check if any OTHER live line j != skip_idx uses id (st+112, st+120)

/// TIR optimizer pass helper: any use s.
effect(mmap) fn op_any_use_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    let skip_i = op_g(m, 40) in
    (j == skip_i) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        (op_line_uses_id(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

// Pass B: pure unused temp/let DCE (any live `let <id>: <ty> = <pure>;` with 0 uses anywhere else)

/// TIR optimizer pass helper: dce s.
effect(mmap) fn op_dce_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let lp = m + o_opt_buf() + lo in
      (op_line_has_effect(m, lp, ll) != 0) ? (idx + 1) : (
        (op_parse_let(m, lo, ll) == 0) ? (idx + 1) : (
          let _0 = op_s(m, 40, idx) in
          let used = (iterate(op_any_use_s, n, _0 & 0, m) < 0) ? 1 : 0 in
          let _1 = (used == 0) ? (w28_sttb_p64(le, 16, 1) + op_s(m, 8, 1)) : 0 in
          (idx + 1) + (_1 & 0)
        )
      )
    )
  );

// Collect trivial `_tN` copy aliases into o_opt_cp()

/// TIR optimizer pass helper: is tmp off.
effect(mmap) fn op_is_tmp_off(m:int, off:int, len:int) -> int =
  let p = m + o_opt_buf() + off in
  (len >= 3 && w28_sttb_ub(p, 0) == 95 && w28_sttb_ub(p, 1) == 116 && bslice_is_digit(w28_sttb_ub(p, 2)) != 0) ? 1 : 0;


/// TIR optimizer pass helper: cp find s.
effect(mmap) fn op_cp_find_s(k:int, _i:int, m:int) -> int =
  let cnt = op_g(m, 64) in
  (k < 0 || k >= cnt) ? (0 - 1) : (
    let ce = m + o_opt_cp() + k * 32 in
    let dl = buf_u64(ce, 8) in
    let il = op_g(m, 176) in
    (dl == il && op_match_bytes(m, m + o_opt_buf() + buf_u64(ce, 0), m + o_opt_buf() + op_g(m, 168), dl) != 0) ?
      k : (k + 1)
  );

// === Phase 6J: Redundant self-assign elimination & safe immutable i64 const-prop ===

/// TIR optimizer pass helper: is signed int s.
effect(mmap) fn op_is_signed_int_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 144) in
  (pos < 0 || pos >= endp) ? pos : (
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (bslice_is_digit(c) != 0) ? (pos + 1) : (0 - 1)
  );


/// TIR optimizer pass helper: is signed int lit.
effect(mmap) fn op_is_signed_int_lit(m:int, ro:int, rl:int) -> int =
  (rl <= 0 || rl > 20) ? 0 : (
    let bp = m + o_opt_buf() in
    let neg = (w28_sttb_ub(bp, ro) == 45) ? 1 : 0 in
    let ds = ro + neg in
    let dl = rl - neg in
    (dl <= 0) ? 0 : (
      let _0 = op_s(m, 144, ro + rl) in
      (iterate(op_is_signed_int_s, dl, ds + (_0 & 0), m) >= 0) ? 1 : 0
    )
  );

// Check that `let <id>: <ty> = ...;` has exact type `i64` (never f32/ptr/slice)

/// TIR optimizer pass helper: let ty is i64.
effect(mmap) fn op_let_ty_is_i64(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  let _0 = op_s(m, 104, endp) in
  let id_e = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
  let p1 = iterate(op_skip_ws_s, 8, id_e, m) in
  (p1 >= endp || w28_sttb_ub(bp, p1) != 58) ? 0 : (
    let p2 = iterate(op_skip_ws_s, 8, p1 + 1, m) in
    let ty_e = iterate(op_skip_id_s, 16, p2, m) in
    (ty_e - p2 == 3 && w28_sttb_ub(bp, p2) == 105 && w28_sttb_ub(bp, p2 + 1) == 54 && w28_sttb_ub(bp, p2 + 2) == 52) ? 1 : 0
  );

// Check exact pattern `assign(<id>, <id>);` (same identifier on both sides)

/// TIR optimizer pass helper: is assign self.
effect(mmap) fn op_is_assign_self(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let endp = lo + ll in
  (ll < 12 || w28_sttb_ub(bp, lo) != 97 || w28_sttb_ub(bp, lo+1) != 115 || w28_sttb_ub(bp, lo+2) != 115 ||
   w28_sttb_ub(bp, lo+3) != 105 || w28_sttb_ub(bp, lo+4) != 103 || w28_sttb_ub(bp, lo+5) != 110 || w28_sttb_ub(bp, lo+6) != 40 ||
   w28_sttb_ub(bp, endp - 2) != 41 || w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
    let _0 = op_s(m, 104, endp) in
    let a1_s = iterate(op_skip_ws_s, 8, lo + 7 + (_0 & 0), m) in
    let a1_e = iterate(op_skip_id_s, 64, a1_s, m) in
    let a1_l = a1_e - a1_s in
    (a1_l <= 0) ? 0 : (
      let p1 = iterate(op_skip_ws_s, 8, a1_e, m) in
      (p1 >= endp || w28_sttb_ub(bp, p1) != 44) ? 0 : (
        let a2_s = iterate(op_skip_ws_s, 8, p1 + 1, m) in
        let a2_e = iterate(op_skip_id_s, 64, a2_s, m) in
        let a2_l = a2_e - a2_s in
        let p2 = iterate(op_skip_ws_s, 8, a2_e, m) in
        (a2_l == a1_l && p2 == endp - 2 && op_match_bytes(m, bp + a1_s, bp + a2_s, a1_l) != 0) ? 1 : 0
      )
    )
  );

// Pass R: eliminate redundant `assign(x, x);`

/// TIR optimizer pass helper: rassign s.
effect(mmap) fn op_rassign_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      (op_is_assign_self(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (
        let _0 = w28_sttb_p64(le, 16, 1) + op_s(m, 8, 1) in
        (idx + 1) + (_0 & 0)
      ) : (idx + 1)
    )
  );

// Check if line [lo..lo+ll) is `assign(<id>, ...)` matching st+112/120

/// TIR optimizer pass helper: line mutates id.
effect(mmap) fn op_line_mutates_id(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
  (ll < 10 || w28_sttb_ub(bp, lo) != 97 || w28_sttb_ub(bp, lo+1) != 115 || w28_sttb_ub(bp, lo+2) != 115 ||
   w28_sttb_ub(bp, lo+3) != 105 || w28_sttb_ub(bp, lo+4) != 103 || w28_sttb_ub(bp, lo+5) != 110 || w28_sttb_ub(bp, lo+6) != 40) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let a1_s = iterate(op_skip_ws_s, 8, lo + 7 + (_0 & 0), m) in
    let a1_e = iterate(op_skip_id_s, 64, a1_s, m) in
    (a1_e - a1_s == id_l && op_match_bytes(m, bp + a1_s, bp + id_o, id_l) != 0) ? 1 : 0
  );

// Check if any OTHER live line j != skip_i mutates id or redeclares id (let/fn shadowing guard)

/// TIR optimizer pass helper: any mut or redecl s.
effect(mmap) fn op_any_mut_or_redecl_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    let skip_i = op_g(m, 40) in
    (j == skip_i) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
        let bp = m + o_opt_buf() in
        let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
        let is_mut = op_line_mutates_id(m, lo, ll) in
        let is_fn_hdr = (ll >= 3 && w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 110 && w28_sttb_ub(bp, lo+2) == 32) ? 1 : 0 in
        let is_fn_hit = (is_fn_hdr != 0 && op_line_uses_id(m, lo, ll) != 0) ? 1 : 0 in
        let is_let_hdr = (ll >= 6 && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 && w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32) ? 1 : 0 in
        let is_redecl = (is_let_hdr != 0 && ll > 4 + id_l &&
                         op_match_bytes(m, bp + lo + 4, bp + id_o, id_l) != 0 &&
                         op_is_id_c(w28_sttb_ub(bp, lo + 4 + id_l)) == 0) ? 1 : 0 in
        // A canonical for header introduces and implicitly mutates its
        // induction slot. A same-frame repeated let with this spelling is
        // not an immutable destination, even when its RHS is a literal.
        let loop_binds = (op_is_for_open(m, lo, ll) != 0 && op_g(m, 272) == id_l &&
                          op_match_bytes(m, bp + op_g(m, 264), bp + id_o, id_l) != 0) ? 1 : 0 in
        (is_mut != 0 || is_fn_hit != 0 || is_redecl != 0 || loop_binds != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

/// Count prior definitions of an immutable copy source, rejecting all writes.
effect(mmap) fn op_cp_source_defs_s(count:int, j:int, m:int) -> int =
  (count < 0) ? count : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0) ? count : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
      let mut = op_line_mutates_id(m, lo, ll) in
      // A loop-bound identifier has an implicit mutation; do not propagate it.
      let header = (ll >= 3 && ((w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 110 && w28_sttb_ub(bp, lo+2) == 32) ||
                    (w28_sttb_ub(bp, lo) == 102 && w28_sttb_ub(bp, lo+1) == 111 && w28_sttb_ub(bp, lo+2) == 114))) ? 1 : 0 in
      let header_use = (header != 0 && op_line_uses_id(m, lo, ll) != 0) ? 1 : 0 in
      let def = (ll > 4 + id_l && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 &&
                 w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32 &&
                 op_match_bytes(m, bp + lo + 4, bp + id_o, id_l) != 0 &&
                 op_is_id_c(w28_sttb_ub(bp, lo + 4 + id_l)) == 0) ? 1 : 0 in
      (mut != 0 || header_use != 0 || (def != 0 && (count != 0 || j >= op_g(m, 40)))) ? (0 - 1) : count + def
    )
  );

/// Substitution is valid only for a literal or a uniquely defined, unwritten source.
effect(mmap) fn op_cp_source_stable(m:int, off:int, len:int, n:int) -> int =
  (op_is_signed_int_lit(m, off, len) != 0) ? 1 : (
    let old_o = op_g(m, 112) in let old_l = op_g(m, 120) in
    let reg = op_s(m, 112, off) + op_s(m, 120, len) in
    let ok = iterate(op_cp_source_defs_s, n, reg & 0, m) in
    let restore = op_s(m, 112, old_o) + op_s(m, 120, old_l) in
    (ok == 1 ? 1 : 0) + (restore & 0)
  );


/// TIR optimizer pass helper: cp collect s.
effect(mmap) fn op_cp_collect_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_parse_let(m, lo, ll) == 0) ? (idx + 1) : (
        let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
        let rhs_o = op_g(m, 128) in let rhs_l = op_g(m, 136) in
        let cnt = op_g(m, 64) in
        let is_tmp = (op_is_tmp_off(m, id_o, id_l) != 0 && (op_is_simple_atom(m, rhs_o, rhs_l) != 0 || op_is_signed_int_lit(m, rhs_o, rhs_l) != 0)) ? 1 : 0 in
        let is_c64_cand = (is_tmp == 0 && op_let_ty_is_i64(m, lo, ll) != 0 && op_is_signed_int_lit(m, rhs_o, rhs_l) != 0) ? 1 : 0 in
        let _sv = op_s(m, 40, idx) in
        // A temporary-looking name is not proof of immutability.
        // Both the copied destination and original source must stay stable.
        let cp_ok = ((is_tmp != 0 || is_c64_cand != 0) &&
                     iterate(op_any_mut_or_redecl_s, n, _sv & 0, m) >= 0 &&
                     op_cp_source_stable(m, rhs_o, rhs_l, n) != 0) ? 1 : 0 in
        let _q = op_s(m, 168, id_o) + op_s(m, 176, id_l) in
        let dup = (cnt > 0 && iterate(op_cp_find_s, cnt, _q & 0, m) >= 0) ? 1 : 0 in
        (cp_ok != 0 && dup == 0 && cnt < 250) ? (
          let ce = m + o_opt_cp() + cnt * 32 in
          let _0 = w28_sttb_p64(ce, 0, id_o) + w28_sttb_p64(ce, 8, id_l) + w28_sttb_p64(ce, 16, rhs_o) + w28_sttb_p64(ce, 24, rhs_l) in
          let _1 = op_s(m, 64, cnt + 1) in
          (idx + 1) + ((_0 + _1) & 0)
        ) : (idx + 1)
      )
    )
  );

// Emit one line to m + o_out() replacing any trivial `_tN` alias in o_opt_cp()
// (only after `let <id>: <ty> = ` or on non-let lines)

/// TIR optimizer pass helper: emit line cp s.
effect(mmap) fn op_emit_line_cp_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 184) in
  (pos < 0 || pos >= endp) ? endp : (
    let bp = m + o_opt_buf() in
    let c = w28_sttb_ub(bp, pos) in
    (op_is_id_c(c) == 0) ? (
      let _0 = out_b(m, c) in
      (pos + 1) + (_0 & 0)
    ) : (
      let _0 = op_s(m, 104, endp) in
      let ie = iterate(op_skip_id_s, 64, pos + (_0 & 0), m) in
      let il = ie - pos in
      let _1 = op_s(m, 168, pos) + op_s(m, 176, il) in
      let can_sub = (pos >= op_g(m, 192)) ? 1 : 0 in
      let prev_c = (pos > 0) ? w28_sttb_ub(bp, pos - 1) : 0 in
      let next_c = (ie < endp) ? w28_sttb_ub(bp, ie) : 0 in
      let k = (can_sub != 0 && prev_c != 46 && next_c != 58) ?
              iterate(op_cp_find_s, op_g(m, 64), _1 & 0, m) : (0 - 1) in
      let _2 = (k >= 0 && k < op_g(m, 64)) ? (
                 let ce = m + o_opt_cp() + k * 32 in
                 out_slice(m, bp + buf_u64(ce, 16), buf_u64(ce, 24)) + op_s(m, 8, 1)
               ) : out_slice(m, bp + pos, il) in
      ie + (_2 & 0)
    )
  );


/// TIR optimizer pass helper: rebuild s.
effect(mmap) fn op_rebuild_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) != 0) ? (idx + 1) : (
      let _sh = op_s(m, 352, idx + 1) in
      let _h = (op_is_for_open(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ?
               iterate(op_emit_hoisted_s, n - (idx + 1), idx + 1 + (_sh & 0), m) : 0 in
      let _e = op_emit_one_idx(m, idx + (_h & 0)) in
      (idx + 1) + ((_h + _e) & 0)
    )
  );


// === Phase 6G: Single-Exit Inline Guard Elimination, LICM, and i64 Strength Reduction ===
// Helper: check if line [lp..lp+ll) starts with exact ASCII sequence `let _d` (digits) `: i64 = 0;`

/// TIR optimizer pass helper: skip dig s.
effect(mmap) fn op_skip_dig_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 104) in
  (pos < 0 || pos >= endp) ? pos : (
    (bslice_is_digit(w28_sttb_ub(m + o_opt_buf(), pos)) != 0) ? (pos + 1) : pos
  );

// Check line `i` is `let _d<N>: i64 = 0;`; if so stores _d<N> off/len at st+200/208 and returns 1

/// TIR optimizer pass helper: is d init.
effect(mmap) fn op_is_d_init(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 17 || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, lo+4) != 95 || w28_sttb_ub(bp, lo+5) != 100) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let de = iterate(op_skip_dig_s, 12, lo + 6 + (_0 & 0), m) in
    (de <= lo + 6 || de + 10 != lo + ll) ? 0 : (
      // ": i64 = 0;"
      (buf_u64(bp, de) == 2323048391416291386 &&
       w28_sttb_ub(bp, de+8) == 48 && w28_sttb_ub(bp, de+9) == 59) ? (
        let _1 = op_s(m, 200, lo + 4) + op_s(m, 208, de - (lo + 4)) in
        1 + (_1 & 0)
      ) : 0
    )
  );

// Check line is `let _t<K>: i64 = <_dN> == 0;`; stores _t<K> off/len at st+216/224

/// TIR optimizer pass helper: is d cmp.
effect(mmap) fn op_is_d_cmp(m:int, lo:int, ll:int, d_off:int, d_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 17 + d_len || w28_sttb_ub(bp, lo) != 108 || w28_sttb_ub(bp, lo+1) != 101 || w28_sttb_ub(bp, lo+2) != 116 || w28_sttb_ub(bp, lo+3) != 32 ||
   w28_sttb_ub(bp, lo+4) != 95 || w28_sttb_ub(bp, lo+5) != 116) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let te = iterate(op_skip_dig_s, 12, lo + 6 + (_0 & 0), m) in
    (te <= lo + 6 || te + 8 + d_len + 6 != lo + ll) ? 0 : (
      // ": i64 = "
      (buf_u64(bp, te) == 2323048391416291386 &&
       op_match_bytes(m, bp + te + 8, bp + d_off, d_len) != 0 &&
       w28_sttb_ub(bp, te + 8 + d_len) == 32 && w28_sttb_ub(bp, te + 9 + d_len) == 61 && w28_sttb_ub(bp, te + 10 + d_len) == 61 &&
       w28_sttb_ub(bp, te + 11 + d_len) == 32 && w28_sttb_ub(bp, te + 12 + d_len) == 48 && w28_sttb_ub(bp, te + 13 + d_len) == 59) ? (
        let _1 = op_s(m, 216, lo + 4) + op_s(m, 224, te - (lo + 4)) in
        1 + (_1 & 0)
      ) : 0
    )
  );

// Check line is `if (<_tK>) {`

/// TIR optimizer pass helper: is if open.
effect(mmap) fn op_is_if_open(m:int, lo:int, ll:int, t_off:int, t_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll != 4 + t_len + 3) ? 0 : (
    (w28_sttb_ub(bp, lo) == 105 && w28_sttb_ub(bp, lo+1) == 102 && w28_sttb_ub(bp, lo+2) == 32 && w28_sttb_ub(bp, lo+3) == 40 &&
     op_match_bytes(m, bp + lo + 4, bp + t_off, t_len) != 0 &&
     w28_sttb_ub(bp, lo + 4 + t_len) == 41 && w28_sttb_ub(bp, lo + 5 + t_len) == 32 && w28_sttb_ub(bp, lo + 6 + t_len) == 123) ? 1 : 0
  );

// Check line is `assign(<_dN>, 1);`

/// TIR optimizer pass helper: is d set1.
effect(mmap) fn op_is_d_set1(m:int, lo:int, ll:int, d_off:int, d_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll != 7 + d_len + 5) ? 0 : (
    (w28_sttb_ub(bp, lo) == 97 && w28_sttb_ub(bp, lo+1) == 115 && w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 105 &&
     w28_sttb_ub(bp, lo+4) == 103 && w28_sttb_ub(bp, lo+5) == 110 && w28_sttb_ub(bp, lo+6) == 40 &&
     op_match_bytes(m, bp + lo + 7, bp + d_off, d_len) != 0 &&
     w28_sttb_ub(bp, lo + 7 + d_len) == 44 && w28_sttb_ub(bp, lo + 8 + d_len) == 32 && w28_sttb_ub(bp, lo + 9 + d_len) == 49 &&
     w28_sttb_ub(bp, lo + 10 + d_len) == 41 && w28_sttb_ub(bp, lo + 11 + d_len) == 59) ? 1 : 0
  );

// Brace matcher starting from line after an opening `{` line; st+232 = depth (starts at 1), returns closing line idx or -1

/// TIR optimizer pass helper: find close s.
effect(mmap) fn op_find_close_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  let d = op_g(m, 232) in
  (idx < 0 || idx >= n || d <= 0) ? idx : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let is_c = (ll >= 1 && w28_sttb_ub(bp, lo) == 125) ? 1 : 0 in
      let is_o = (ll >= 1 && w28_sttb_ub(bp, lo + ll - 1) == 123 && is_c == 0) ? 1 : 0 in
      let nd = (is_c != 0) ? (d - 1) : ((is_o != 0) ? (d + 1) : d) in
      let _0 = op_s(m, 232, nd) in
      (nd == 0) ? idx : ((idx + 1) + (_0 & 0))
    )
  );


/// TIR optimizer pass helper: find close brace.
effect(mmap) fn op_find_close_brace(m:int, start_idx:int) -> int =
  let n = op_g(m, 0) in
  let _0 = op_s(m, 232, 1) in
  let r = iterate(op_find_close_s, n, start_idx + (_0 & 0), m) in
  (op_g(m, 232) == 0 && r >= start_idx && r < n) ? r : (0 - 1);

// Check if id (st+112, st+120) is used in any live line except st+240, st+248, st+256

/// TIR optimizer pass helper: any use excl3 s.
effect(mmap) fn op_any_use_excl3_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j < 0 || j >= n) ? j : (
    (j == op_g(m, 240) || j == op_g(m, 248) || j == op_g(m, 256)) ? (j + 1) : (
      let le = m + o_opt_ln() + j * 32 in
      (buf_u64(le, 16) != 0) ? (j + 1) : (
        (op_line_uses_id(m, buf_u64(le, 0), buf_u64(le, 8)) != 0) ? (0 - 1) : (j + 1)
      )
    )
  );

// Pass G: Single-exit inline guard elimination

/// TIR optimizer pass helper: unwrap guard s.
effect(mmap) fn op_unwrap_guard_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx + 4 >= n) ? n : (
    let l0 = m + o_opt_ln() + idx * 32 in
    let l1 = m + o_opt_ln() + (idx + 1) * 32 in
    let l2 = m + o_opt_ln() + (idx + 2) * 32 in
    (buf_u64(l0, 16) != 0 || buf_u64(l1, 16) != 0 || buf_u64(l2, 16) != 0) ? (idx + 1) : (
      (op_is_d_init(m, buf_u64(l0, 0), buf_u64(l0, 8)) == 0) ? (idx + 1) : (
        let d_off = op_g(m, 200) in let d_len = op_g(m, 208) in
        (op_is_d_cmp(m, buf_u64(l1, 0), buf_u64(l1, 8), d_off, d_len) == 0) ? (idx + 1) : (
          let t_off = op_g(m, 216) in let t_len = op_g(m, 224) in
          (op_is_if_open(m, buf_u64(l2, 0), buf_u64(l2, 8), t_off, t_len) == 0) ? (idx + 1) : (
            let ci = op_find_close_brace(m, idx + 3) in
            (ci <= idx + 3) ? (idx + 1) : (
              let l_prev = m + o_opt_ln() + (ci - 1) * 32 in
              let l_cls = m + o_opt_ln() + ci * 32 in
              (buf_u64(l_prev, 16) != 0 || op_is_d_set1(m, buf_u64(l_prev, 0), buf_u64(l_prev, 8), d_off, d_len) == 0) ? (idx + 1) : (
                // Ensure _dN has NO other uses anywhere
                let _s = op_s(m, 112, d_off) + op_s(m, 120, d_len) +
                         op_s(m, 240, idx) + op_s(m, 248, idx + 1) + op_s(m, 256, ci - 1) in
                let other_d = (iterate(op_any_use_excl3_s, n, _s & 0, m) < 0) ? 1 : 0 in
                // Ensure _tK has NO other uses anywhere except l1 and l2
                let _st = op_s(m, 112, t_off) + op_s(m, 120, t_len) +
                          op_s(m, 240, idx + 1) + op_s(m, 248, idx + 2) + op_s(m, 256, idx + 2) in
                let other_t = (iterate(op_any_use_excl3_s, n, _st & 0, m) < 0) ? 1 : 0 in
                (other_d != 0 || other_t != 0) ? (idx + 1) : (
                  let _d = w28_sttb_p64(l0, 16, 1) + w28_sttb_p64(l1, 16, 1) + w28_sttb_p64(l2, 16, 1) +
                           w28_sttb_p64(l_prev, 16, 1) + w28_sttb_p64(l_cls, 16, 1) + op_s(m, 8, 1) in
                  (idx + 3) + (_d & 0)
                )
              )
            )
          )
        )
      )
    )
  );

// === Pass L: Safe Loop-Invariant Code Motion (LICM) for `for(iv, ...)` ===
// Check if line is `for(<iv>, ...)` ending with `{`; stores iv off/len at st+264/272

/// TIR optimizer pass helper: is for open.
effect(mmap) fn op_is_for_open(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 12 || w28_sttb_ub(bp, lo) != 102 || w28_sttb_ub(bp, lo+1) != 111 || w28_sttb_ub(bp, lo+2) != 114 ||
   w28_sttb_ub(bp, lo+3) != 40 || w28_sttb_ub(bp, lo + ll - 1) != 123) ? 0 : (
    let _0 = op_s(m, 104, lo + ll) in
    let ive = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
    (ive <= lo + 4 || ive >= lo + ll || w28_sttb_ub(bp, ive) != 44) ? 0 : (
      let _1 = op_s(m, 264, lo + 4) + op_s(m, 272, ive - (lo + 4)) in
      1 + (_1 & 0)
    )
  );

// Check if line is `assign(<id>, ...` matching st+112/120

/// TIR optimizer pass helper: line assigns id.
effect(mmap) fn op_line_assigns_id(m:int, lo:int, ll:int, id_off:int, id_len:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 7 + id_len + 1) ? 0 : (
    (w28_sttb_ub(bp, lo) == 97 && w28_sttb_ub(bp, lo+1) == 115 && w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 105 &&
     w28_sttb_ub(bp, lo+4) == 103 && w28_sttb_ub(bp, lo+5) == 110 && w28_sttb_ub(bp, lo+6) == 40 &&
     op_match_bytes(m, bp + lo + 7, bp + id_off, id_len) != 0 &&
     w28_sttb_ub(bp, lo + 7 + id_len) == 44) ? 1 : 0
  );

// Check if any identifier inside [st+280 .. st+288) (rhs) is mutated via assign() in [st+296 .. st+304)
// or defined by a non-hoisted `let` in [st+296 .. st+312)
// Returns -1 if variant (cannot hoist), otherwise next pos

/// TIR optimizer pass helper: licm chk mut s.
effect(mmap) fn op_licm_chk_mut_s(j:int, _i:int, m:int) -> int =
  let end_i = op_g(m, 304) in
  (j < 0 || j >= end_i) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_line_assigns_id(m, lo, ll, op_g(m, 320), op_g(m, 328)) != 0) ? (0 - 1) : (j + 1)
    )
  );


/// TIR optimizer pass helper: licm chk def s.
effect(mmap) fn op_licm_chk_def_s(j:int, _i:int, m:int) -> int =
  let cur_i = op_g(m, 312) in
  (j < 0 || j >= cur_i) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) == op_g(m, 296)) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      (ll >= 12 && w28_sttb_ub(bp, lo) == 108 && w28_sttb_ub(bp, lo+1) == 101 && w28_sttb_ub(bp, lo+2) == 116 && w28_sttb_ub(bp, lo+3) == 32) ? (
        let _0 = op_s(m, 104, lo + ll) in
        let de = iterate(op_skip_id_s, 64, lo + 4 + (_0 & 0), m) in
        let dl = de - (lo + 4) in
        (dl == op_g(m, 328) && op_match_bytes(m, bp + lo + 4, bp + op_g(m, 320), dl) != 0) ? (0 - 1) : (j + 1)
      ) : (j + 1)
    )
  );


/// TIR optimizer pass helper: licm rhs s.
effect(mmap) fn op_licm_rhs_s(pos:int, _i:int, m:int) -> int =
  let endp = op_g(m, 288) in
  (pos < 0 || pos >= endp) ? pos : (
    let bp = m + o_opt_buf() in
    let c = w28_sttb_ub(bp, pos) in
    // Start of identifier (not digit-only)
    ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95) ? (
      let _0 = op_s(m, 104, endp) in
      let ie = iterate(op_skip_id_s, 64, pos + (_0 & 0), m) in
      let il = ie - pos in
      // Reject if matches loop induction variable
      let is_iv = (il == op_g(m, 272) && op_match_bytes(m, bp + pos, bp + op_g(m, 264), il) != 0) ? 1 : 0 in
      (is_iv != 0) ? (0 - 1) : (
        let _1 = op_s(m, 320, pos) + op_s(m, 328, il) in
        let mut_hit = (iterate(op_licm_chk_mut_s, op_g(m, 304) - op_g(m, 296), op_g(m, 296) + (_1 & 0), m) < 0) ? 1 : 0 in
        (mut_hit != 0) ? (0 - 1) : (
          let def_hit = (iterate(op_licm_chk_def_s, op_g(m, 312) - op_g(m, 296), op_g(m, 296) + 0, m) < 0) ? 1 : 0 in
          (def_hit != 0) ? (0 - 1) : ie
        )
      )
    ) : (pos + 1)
  );

// Scan inside a single `for` loop body [st+296 .. st+304); st+336 = current brace depth (starts at 1)

/// TIR optimizer pass helper: licm body s.
effect(mmap) fn op_licm_body_s(j:int, _i:int, m:int) -> int =
  let end_i = op_g(m, 304) in
  (j >= end_i) ? end_i : (
    let le = m + o_opt_ln() + j * 32 in
    (buf_u64(le, 16) != 0 || buf_u64(le, 24) != 0) ? (j + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      let bp = m + o_opt_buf() in
      let is_c = (ll >= 1 && w28_sttb_ub(bp, lo) == 125) ? 1 : 0 in
      let is_o = (ll >= 1 && w28_sttb_ub(bp, lo + ll - 1) == 123 && is_c == 0) ? 1 : 0 in
      let d = op_g(m, 336) in
      let nd = (is_c != 0) ? (d - 1) : ((is_o != 0) ? (d + 1) : d) in
      let _ud = op_s(m, 336, nd) in
      (d != 1 || is_c != 0 || is_o != 0) ? ((j + 1) + (_ud & 0)) : (
        (op_line_has_effect(m, bp + lo, ll) != 0 || op_parse_let(m, lo, ll) == 0) ? ((j + 1) + (_ud & 0)) : (
          let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
          let rhs_o = op_g(m, 128) in let rhs_l = op_g(m, 136) in
          // Target id itself must not be loop iv or mutated inside loop
          let is_iv = (id_l == op_g(m, 272) && op_match_bytes(m, bp + id_o, bp + op_g(m, 264), id_l) != 0) ? 1 : 0 in
          let _sm = op_s(m, 320, id_o) + op_s(m, 328, id_l) in
          let id_mut = (iterate(op_licm_chk_mut_s, end_i - op_g(m, 296), op_g(m, 296) + (_sm & 0), m) < 0) ? 1 : 0 in
          (is_iv != 0 || id_mut != 0) ? ((j + 1) + (_ud & 0)) : (
            let _sr = op_s(m, 280, rhs_o) + op_s(m, 288, rhs_o + rhs_l) + op_s(m, 312, j) in
            let inv_ok = (iterate(op_licm_rhs_s, rhs_l, rhs_o + (_sr & 0), m) >= 0) ? 1 : 0 in
            let _h = (inv_ok != 0) ? (w28_sttb_p64(le, 24, op_g(m, 296)) + op_s(m, 8, 1)) : 0 in
            (j + 1) + ((_ud + _h) & 0)
          )
        )
      )
    )
  );


/// TIR optimizer pass helper: licm s.
effect(mmap) fn op_licm_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0 || op_is_for_open(m, buf_u64(le, 0), buf_u64(le, 8)) == 0) ? (idx + 1) : (
      let ci = op_find_close_brace(m, idx + 1) in
      (ci <= idx + 1) ? (idx + 1) : (
        let _0 = op_s(m, 296, idx + 1) + op_s(m, 304, ci) + op_s(m, 336, 1) in
        let _1 = iterate(op_licm_body_s, ci - (idx + 1), idx + 1 + (_0 & 0), m) in
        (idx + 1) + (_1 & 0)
      )
    )
  );

// === Phase 6L: Generalized i64 pow2 strength reduction (2^1..2^62) & intra-block redundant slice_get elimination ===

/// TIR optimizer pass helper: sr rskip dig s.
effect(mmap) fn op_sr_rskip_dig_s(pos:int, _i:int, m:int) -> int =
  let minp = op_g(m, 472) in
  (pos <= minp) ? pos : (
    (bslice_is_digit(w28_sttb_ub(m + o_opt_buf(), pos - 1)) != 0) ? (pos - 1) : pos
  );


/// TIR optimizer pass helper: sr log2 s.
effect(mmap) fn op_sr_log2_s(st:int, i:int, _m:int) -> int =
  let v = st >> 8 in
  (v <= 1) ? st : (
    ((v & 1) != 0) ? 0 : (((v >> 1) << 8) | (i + 1))
  );

// Check if line [lo..lo+ll) is `let <id>: i64 = <lhs> * <pow2>;` (pow2 in 2..1<<62)
// Returns shift count (1..62) and stores prefix len (up to ` *`) in st+344; else 0.
// Strictly i64 only (never touches f32 IEEE-754).

/// TIR optimizer pass helper: sr match.
effect(mmap) fn op_sr_match(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 16 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    let id_e = op_g(m, 112) + op_g(m, 120) in
    (w28_sttb_ub(bp, id_e) != 58 || w28_sttb_ub(bp, id_e+1) != 32 || w28_sttb_ub(bp, id_e+2) != 105 ||
     w28_sttb_ub(bp, id_e+3) != 54 || w28_sttb_ub(bp, id_e+4) != 52 || w28_sttb_ub(bp, id_e+5) != 32 ||
     w28_sttb_ub(bp, id_e+6) != 61 || w28_sttb_ub(bp, id_e+7) != 32) ? 0 : (
      let endp = lo + ll in
      (w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
        let _m0 = op_s(m, 472, id_e + 8) in
        let ds = iterate(op_sr_rskip_dig_s, 20, (endp - 1) + (_m0 & 0), m) in
        let dl = (endp - 1) - ds in
        (dl <= 0 || dl > 19 || ds < id_e + 12 ||
         w28_sttb_ub(bp, ds - 3) != 32 || w28_sttb_ub(bp, ds - 2) != 42 || w28_sttb_ub(bp, ds - 1) != 32) ? 0 : (
          let _p = op_s(m, 464, ds) in
          let val = iterate(op_cf_parse_u_s, dl, _p & 0, m) in
          (val <= 1 || (val & (val - 1)) != 0) ? 0 : (
            let sh = iterate(op_sr_log2_s, 63, val << 8, m) & 255 in
            (sh <= 0 || sh > 62) ? 0 : (
              let _0 = op_s(m, 344, (ds - 3) - lo) in
              sh + (_0 & 0)
            )
          )
        )
      )
    )
  );

// Check if line [lo..lo+ll) is `let <id>: i64 = slice_get(...);`

/// TIR optimizer pass helper: is let slice get.
effect(mmap) fn op_is_let_slice_get(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 26 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    (op_let_ty_is_i64(m, lo, ll) == 0) ? 0 : (
      let ro = op_g(m, 128) in let rl = op_g(m, 136) in
      (rl < 12 ||
       w28_sttb_ub(bp, ro) != 115 || w28_sttb_ub(bp, ro+1) != 108 || w28_sttb_ub(bp, ro+2) != 105 ||
       w28_sttb_ub(bp, ro+3) != 99 || w28_sttb_ub(bp, ro+4) != 101 || w28_sttb_ub(bp, ro+5) != 95 ||
       w28_sttb_ub(bp, ro+6) != 103 || w28_sttb_ub(bp, ro+7) != 101 || w28_sttb_ub(bp, ro+8) != 116 ||
       w28_sttb_ub(bp, ro+9) != 40) ? 0 : 1
    )
  );

// Check if line [lo..lo+ll) invalidates intra-block slice_get cache

/// TIR optimizer pass helper: rload is barrier.
effect(mmap) fn op_rload_is_barrier(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll <= 0) ? 0 : (
    let c0 = w28_sttb_ub(bp, lo) in
    let ce = w28_sttb_ub(bp, lo + ll - 1) in
    // Braces, control flow, return, assign, slice_set -> barrier
    (ce == 123 || c0 == 125 || c0 == 105 || c0 == 101 || c0 == 119 || c0 == 102 ||
     c0 == 114 || c0 == 97 ||
     (ll >= 9 && c0 == 115 && w28_sttb_ub(bp, lo+6) == 115)) ? 1 : 0
  );

// Pass RL: replace duplicate straight-line `let v2: i64 = slice_get(args);` with `let v2: i64 = v1;`
// (stores rewrite info in o_opt_cp()? No — emits directly in op_emit_one_idx via line flag in st+480..512)
// Uses st+480: valid(0/1), 488: prev_id_o, 496: prev_id_l, 504: prev_rhs_o, 512: prev_rhs_l
// Note: first slice_get (and its bounds check) is ALWAYS preserved!

/// TIR optimizer pass helper: rload check emit.
effect(mmap) fn op_rload_check_emit(m:int, lo:int, ll:int) -> int =
  (op_is_let_slice_get(m, lo, ll) != 0) ? (
    let id_o = op_g(m, 112) in let id_l = op_g(m, 120) in
    let ro = op_g(m, 128) in let rl = op_g(m, 136) in
    let bp = m + o_opt_buf() in
    let v = op_g(m, 480) in
    let pro = op_g(m, 504) in let prl = op_g(m, 512) in
    (v != 0 && rl == prl && op_match_bytes(m, bp + ro, bp + pro, rl) != 0) ? (
      let pio = op_g(m, 488) in let pil = op_g(m, 496) in
      let _0 = out_slice(m, bp + lo, ro - lo) + out_slice(m, bp + pio, pil) +
               out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
      1 + (_0 & 0)
    ) : (
      let _0 = op_s(m, 480, 1) + op_s(m, 488, id_o) + op_s(m, 496, id_l) +
               op_s(m, 504, ro) + op_s(m, 512, rl) in
      0 + (_0 & 0)
    )
  ) : (
    let _0 = (op_rload_is_barrier(m, lo, ll) != 0 ||
              op_line_has_effect(m, m + o_opt_buf() + lo, ll) != 0) ? op_s(m, 480, 0) : 0 in
    0 + (_0 & 0)
  );

// Phase 6H: pure i64 constant folding & algebraic simplification
// Strictly matches `let <id>: i64 = <lhs> <op> <rhs>;` (never touches f32!).
// Uses o_opt_st slots:
//   360: prefix len (up to end of `= `)
//   368: rhs start offset in bp
//   376: lhs parsed value, 384: lhs is_int flag (0/1)
//   392: rhs parsed value, 400: rhs is_int flag (0/1)
//   408: folded value, 416: rewrite mode (0=none, 1=emit_int, 2=emit_lhs, 3=emit_rhs)
//   424: lhs_o, 432: lhs_l, 440: rhs_o, 448: rhs_l, 456: op_kind



/// TIR optimizer pass helper: cf parse u s.
effect(mmap) fn op_cf_parse_u_s(acc:int, i:int, m:int) -> int =
  (acc < 0) ? acc : (
    let pos = op_g(m, 464) + i in
    let c = w28_sttb_ub(m + o_opt_buf(), pos) in
    (bslice_is_digit(c) == 0) ? (0 - 1) : (acc * 10 + (c - 48))
  );

// Parse signed decimal integer in bp[off..off+len). Sets val at st+val_slot; returns 1 if valid integer else 0.

/// TIR optimizer pass helper: cf parse int.
effect(mmap) fn op_cf_parse_int(m:int, off:int, len:int, val_slot:int) -> int =
  (len <= 0 || len > 18) ? 0 : (
    let bp = m + o_opt_buf() in
    let neg = (w28_sttb_ub(bp, off) == 45) ? 1 : 0 in
    let d_off = off + neg in
    let d_len = len - neg in
    (d_len <= 0 || d_len > 17) ? 0 : (
      let _0 = op_s(m, 464, d_off) in
      let r = iterate(op_cf_parse_u_s, d_len, _0 & 0, m) in
      (r < 0) ? 0 : (
        let v = (neg != 0) ? (0 - r) : r in
        let _1 = op_s(m, val_slot, v) in
        1 + (_1 & 0)
      )
    )
  );

// op_kind: 1=+, 2=-, 3=*, 4=&, 5=|, 6=^, 7=<<, 8=>>, 9===, 10=!=, 11=<, 12=<=, 13=>, 14=>=, 15=/, 16=%

/// TIR optimizer pass helper: cf eval.
effect(mmap) fn op_cf_eval(ok:int, a:int, b:int) -> int =
  (ok == 1) ? (a + b) :
  (ok == 2) ? (a - b) :
  (ok == 3) ? (a * b) :
  (ok == 4) ? (a & b) :
  (ok == 5) ? (a | b) :
  (ok == 6) ? (a ^ b) :
  (ok == 7 && b >= 0 && b < 64) ? (a << b) :
  (ok == 8 && b >= 0 && b < 64) ? tir_i64_sar(a,b) :
  (ok == 9) ? ((a == b) ? 1 : 0) :
  (ok == 10) ? ((a != b) ? 1 : 0) :
  (ok == 11) ? ((a < b) ? 1 : 0) :
  (ok == 12) ? ((a <= b) ? 1 : 0) :
  (ok == 13) ? ((a > b) ? 1 : 0) :
  (ok == 14) ? ((a >= b) ? 1 : 0) :
  (ok == 15 && b != 0 && b != (0 - 1)) ? (a / b) :
  (ok == 16 && b != 0 && b != (0 - 1)) ? (a % b) : 0;

// Phase 6H: reuse existing out_i64(m, v)

// Check line [lo..lo+ll) for `let <id>: i64 = <lhs> <op> <rhs>;`
// Returns rewrite mode (0=none, 1=emit_int(st+408), 2=emit_lhs, 3=emit_rhs)

/// Attempt constant folding on a matched TIR instruction pattern.
effect(mmap) fn op_cfold_match(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll < 16 || op_parse_let(m, lo, ll) == 0) ? 0 : (
    let id_e = op_g(m, 112) + op_g(m, 120) in
    let endp = lo + ll in
    (w28_sttb_ub(bp, id_e) != 58 || w28_sttb_ub(bp, id_e+1) != 32 || w28_sttb_ub(bp, id_e+2) != 105 ||
     w28_sttb_ub(bp, id_e+3) != 54 || w28_sttb_ub(bp, id_e+4) != 52 || w28_sttb_ub(bp, id_e+5) != 32 ||
     w28_sttb_ub(bp, id_e+6) != 61 || w28_sttb_ub(bp, id_e+7) != 32 || w28_sttb_ub(bp, endp - 1) != 59) ? 0 : (
      let rhs_s = id_e + 8 in
      let rhs_e = endp - 1 in
      let rhs_l = rhs_e - rhs_s in
      // lhs must be simple atom (no parens/brackets/spaces)
      let lhs_e = iterate(op_skip_id_s, rhs_l, rhs_s, m) in
      // Allow optional leading '-' on lhs
      let lhs_e2 = (lhs_e == rhs_s && w28_sttb_ub(bp, rhs_s) == 45) ? iterate(op_skip_id_s, rhs_l - 1, rhs_s + 1, m) : lhs_e in
      let lhs_l = lhs_e2 - rhs_s in
      (lhs_l <= 0 || lhs_e2 + 3 >= rhs_e) ? 0 : (
        (w28_sttb_ub(bp, lhs_e2) != 32) ? 0 : (
          let c1 = w28_sttb_ub(bp, lhs_e2 + 1) in
          let c2 = w28_sttb_ub(bp, lhs_e2 + 2) in
          let c3 = w28_sttb_ub(bp, lhs_e2 + 3) in
          let ok =
            (c1 == 43 && c2 == 32) ? 1 :
            (c1 == 45 && c2 == 32) ? 2 :
            (c1 == 42 && c2 == 32) ? 3 :
            (c1 == 38 && c2 == 32) ? 4 :
            (c1 == 124 && c2 == 32) ? 5 :
            (c1 == 94 && c2 == 32) ? 6 :
            (c1 == 60 && c2 == 60 && c3 == 32) ? 7 :
            (c1 == 62 && c2 == 62 && c3 == 32) ? 8 :
            (c1 == 61 && c2 == 61 && c3 == 32) ? 9 :
            (c1 == 33 && c2 == 61 && c3 == 32) ? 10 :
            (c1 == 60 && c2 == 32) ? 11 :
            (c1 == 60 && c2 == 61 && c3 == 32) ? 12 :
            (c1 == 62 && c2 == 32) ? 13 :
            (c1 == 62 && c2 == 61 && c3 == 32) ? 14 :
            (c1 == 47 && c2 == 32) ? 15 :
            (c1 == 37 && c2 == 32) ? 16 : 0 in
          (ok == 0) ? 0 : (
            let op_len = (ok == 7 || ok == 8 || ok == 9 || ok == 10 || ok == 12 || ok == 14) ? 2 : 1 in
            let r2_s = lhs_e2 + 1 + op_len + 1 in
            let r2_e = iterate(op_skip_id_s, rhs_e - r2_s, r2_s, m) in
            let r2_e2 = (r2_e == r2_s && r2_s < rhs_e && w28_sttb_ub(bp, r2_s) == 45) ? iterate(op_skip_id_s, rhs_e - r2_s - 1, r2_s + 1, m) : r2_e in
            (r2_e2 != rhs_e || r2_e2 <= r2_s) ? 0 : (
              let r2_l = r2_e2 - r2_s in
              let _sv = op_s(m, 360, rhs_s - lo) + op_s(m, 424, rhs_s) + op_s(m, 432, lhs_l) + op_s(m, 440, r2_s) + op_s(m, 448, r2_l) + op_s(m, 456, ok) in
              let l_is_i = op_cf_parse_int(m, rhs_s, lhs_l + (_sv & 0), 376) in
              let r_is_i = op_cf_parse_int(m, r2_s, r2_l, 392) in
              let lv = op_g(m, 376) in
              let rv = op_g(m, 392) in
              // Constant folding (both i64 literals, avoiding shift >= 64)
              (l_is_i != 0 && r_is_i != 0 && ((ok != 7 && ok != 8) || (rv >= 0 && rv < 64)) && ((ok != 15 && ok != 16) || (rv != 0 && rv != (0 - 1)))) ? (
                let _v = op_s(m, 408, op_cf_eval(ok, lv, rv)) in
                1 + (_v & 0)
              ) :
              // Algebraic identities: x*0, 0*x, x&0, 0&x -> 0
              ((r_is_i != 0 && rv == 0 && (ok == 3 || ok == 4)) ||
               (l_is_i != 0 && lv == 0 && (ok == 3 || ok == 4))) ? (
                let _v = op_s(m, 408, 0) in 1 + (_v & 0)
              ) :
              // x+0, x-0, x*1, x|0, x^0, x<<0, x>>0 -> x (lhs)
              (r_is_i != 0 && ((rv == 0 && (ok == 1 || ok == 2 || ok == 5 || ok == 6 || ok == 7 || ok == 8)) ||
                               (rv == 1 && ok == 3))) ? 2 :
              // 0+x, 1*x, 0|x, 0^x -> x (rhs)
              (l_is_i != 0 && ((lv == 0 && (ok == 1 || ok == 5 || ok == 6)) ||
                               (lv == 1 && ok == 3))) ? 3 :
              // Phase 6M: pure i64 self-operand algebraic identities (never touches f32!)
              (l_is_i == 0 && r_is_i == 0 && lhs_l > 0 && lhs_l == r2_l &&
               op_match_bytes(m, bp + rhs_s, bp + r2_s, lhs_l) != 0) ? (
                (ok == 2 || ok == 6 || ok == 10 || ok == 11 || ok == 13) ? (
                  let _v = op_s(m, 408, 0) in 1 + (_v & 0)
                ) :
                (ok == 9 || ok == 12 || ok == 14) ? (
                  let _v = op_s(m, 408, 1) in 1 + (_v & 0)
                ) :
                (ok == 4 || ok == 5) ? 2 : 0
              ) : 0
            )
          )
        )
      )
    )
  );

// Emit single line index `idx` with optional const-fold / alg-id + strength reduction + copy propagation

/// Emit one indexed TIR instruction into the output buffer.
effect(mmap) fn op_emit_one_idx(m:int, idx:int) -> int =
  let le = m + o_opt_ln() + idx * 32 in
  let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
  let bp = m + o_opt_buf() in
  (op_rload_check_emit(m, lo, ll) != 0) ? 0 :
  let cf = op_cfold_match(m, lo, ll) in
  (cf > 0) ? (
    let plen = op_g(m, 360) in
    let _0 = out_slice(m, bp + lo, plen) in
    let _1 = (cf == 1) ? w28_sttb_out_i64(m, op_g(m, 408)) :
             (cf == 2) ? out_slice(m, bp + op_g(m, 424), op_g(m, 432)) :
                         out_slice(m, bp + op_g(m, 440), op_g(m, 448)) in
    let _2 = out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
    (_0 + _1 + _2) & 0
  ) : (
    let sh = op_sr_match(m, lo, ll) in
    (sh > 0) ? (
      let plen = op_g(m, 344) in
      let _0 = out_slice(m, bp + lo, plen) +
               out_b(m, 32) + out_b(m, 60) + out_b(m, 60) + out_b(m, 32) +
               w28_sttb_out_i64(m, sh) + out_b(m, 59) + out_b(m, 10) + op_s(m, 8, 1) in
      _0 & 0
    ) : (
      // Bound-expression operands may be replaced; declaration and loop
      // binder tokens are never copy-propagation destinations.
      let sub_start = (op_parse_let(m, lo, ll) != 0) ? op_g(m, 128) :
        (op_is_for_open(m, lo, ll) != 0) ? op_g(m, 264) + op_g(m, 272) + 1 : lo in
      let _0 = op_s(m, 184, lo + ll) + op_s(m, 192, sub_start) in
      let _1 = iterate(op_emit_line_cp_s, ll + 2, lo + (_0 & 0), m) in
      let _2 = out_b(m, 10) in
      (_1 + _2) & 0
    )
  );

// Emit any live lines hoisted to loop_key (idx + 1)

/// Emit one hoisted TIR instruction step.
effect(mmap) fn op_emit_hoisted_s(j:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (j >= n) ? n : (
    let le = m + o_opt_ln() + j * 32 in
    let _0 = (buf_u64(le, 16) == 0 && buf_u64(le, 24) == op_g(m, 352)) ? op_emit_one_idx(m, j) : 0 in
    (j + 1) + (_0 & 0)
  );

// Phase 6I: constant branch folding for `if (<int_lit>) { ... } [else { ... }]`
// Strictly preserves all side-effects and slice bounds-checks inside the taken branch.

/// Mark one dead TIR instruction step for elimination.
effect(mmap) fn op_mark_dead_s(j:int, _i:int, m:int) -> int =
  let end_j = op_g(m, 472) in
  (j > end_j) ? j : (
    let le = m + o_opt_ln() + j * 32 in
    let _0 = w28_sttb_p64(le, 16, 1) in
    (j + 1) + (_0 & 0)
  );


/// Mark a range of dead TIR instructions for elimination.
effect(mmap) fn op_mark_dead_range(m:int, lo_i:int, hi_i:int) -> int =
  (hi_i < lo_i) ? 0 : (
    let _0 = op_s(m, 472, hi_i) in
    let _1 = iterate(op_mark_dead_s, (hi_i - lo_i) + 1, lo_i + (_0 & 0), m) in
    _1 & 0
  );

// Returns 1 if line is `else {` (6 bytes)

/// Check whether a TIR line opens an else branch.
effect(mmap) fn op_is_else_open(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  (ll == 6 && w28_sttb_ub(bp, lo) == 101 && w28_sttb_ub(bp, lo+1) == 108 &&
   w28_sttb_ub(bp, lo+2) == 115 && w28_sttb_ub(bp, lo+3) == 101 &&
   w28_sttb_ub(bp, lo+4) == 32 && w28_sttb_ub(bp, lo+5) == 123) ? 1 : 0;

// Returns 1 if line is `if (<signed_int_lit>) {` and stores value in st+480

/// Check whether a TIR conditional has a compile-time constant condition.
effect(mmap) fn op_is_const_if(m:int, lo:int, ll:int) -> int =
  let bp = m + o_opt_buf() in
  // Minimum `if (0) {` is 8 bytes
  (ll < 8 || w28_sttb_ub(bp, lo) != 105 || w28_sttb_ub(bp, lo+1) != 102 || w28_sttb_ub(bp, lo+2) != 32 ||
   w28_sttb_ub(bp, lo+3) != 40 || w28_sttb_ub(bp, lo + ll - 3) != 41 || w28_sttb_ub(bp, lo + ll - 2) != 32 ||
   w28_sttb_ub(bp, lo + ll - 1) != 123) ? 0 :
    op_cf_parse_int(m, lo + 4, ll - 7, 480);


/// Perform one boolean/branch constant-folding step on TIR.
effect(mmap) fn op_bfold_s(idx:int, _i:int, m:int) -> int =
  let n = op_g(m, 0) in
  (idx >= n) ? n : (
    let le = m + o_opt_ln() + idx * 32 in
    (buf_u64(le, 16) != 0) ? (idx + 1) : (
      let lo = buf_u64(le, 0) in let ll = buf_u64(le, 8) in
      (op_is_const_if(m, lo, ll) == 0) ? (idx + 1) : (
        let cv = op_g(m, 480) in
        let c1 = op_find_close_brace(m, idx + 1) in
        (c1 <= idx || c1 >= n) ? (idx + 1) : (
          let ce1 = m + o_opt_ln() + c1 * 32 in
          let has_else = (c1 + 1 < n) ? (
            let e_ln = m + o_opt_ln() + (c1 + 1) * 32 in
            (buf_u64(e_ln, 16) == 0) ? op_is_else_open(m, buf_u64(e_ln, 0), buf_u64(e_ln, 8)) : 0
          ) : 0 in
          (has_else != 0) ? (
            let c2 = op_find_close_brace(m, c1 + 2) in
            (c2 <= c1 + 1 || c2 >= n) ? (idx + 1) : (
              (cv != 0) ? (
                // if (1) { A }\nelse { B } -> keep A, drop `if (1) {` and `}\nelse { B }`
                let _0 = w28_sttb_p64(le, 16, 1) + op_mark_dead_range(m, c1, c2) + op_s(m, 8, 1) in
                (c2 + 1) + (_0 & 0)
              ) : (
                // if (0) { A }\nelse { B } -> drop `if (0) { A }\nelse {` and `}`, keep B
                let ce2 = m + o_opt_ln() + c2 * 32 in
                let _0 = op_mark_dead_range(m, idx, c1 + 1) + w28_sttb_p64(ce2, 16, 1) + op_s(m, 8, 1) in
                (c2 + 1) + (_0 & 0)
              )
            )
          ) : (
            (cv != 0) ? (
              // if (1) { A } -> keep A, drop `if (1) {` and `}`
              let _0 = w28_sttb_p64(le, 16, 1) + w28_sttb_p64(ce1, 16, 1) + op_s(m, 8, 1) in
              (c1 + 1) + (_0 & 0)
            ) : (
              // if (0) { A } -> drop entire block
              let _0 = op_mark_dead_range(m, idx, c1) + op_s(m, 8, 1) in
              (c1 + 1) + (_0 & 0)
            )
          )
        )
      )
    )
  );


/// Run one optimization pass round over the lowered TIR instruction buffer.
effect(mmap) fn opt_tir_round(m:int) -> int =
  let blen = w28_sttb_st_g(m, 16) in
  (blen <= 0 || blen >= 520000) ? 0 : (
    let _cp = sttb_copy_n(m + o_opt_buf(), 0, m + w28_sttb_o_out(), 0, blen) in
    let n = op_split_lines(m, blen + (_cp & 0)) in
    let _s0 = op_s(m, 8, 0) + op_s(m, 16, 0 - 1) + op_s(m, 32, 0) + op_s(m, 64, 0) + op_s(m, 480, 0) in
    let _a = iterate(op_unreach_s, n, _s0 & 0, m) in
    let _g = iterate(op_unwrap_guard_s, n, _a & 0, m) in
    let _b = iterate(op_bfold_s, n, _g & 0, m) in
    let _ra = iterate(op_rassign_s, n, _b & 0, m) in
    let _d0 = iterate(op_dce_s, n, _ra & 0, m) in
    let _c = iterate(op_cp_collect_s, n, _d0 & 0, m) in
    let _d = iterate(op_dce_s, n, _c & 0, m) in
    let _l = iterate(op_licm_s, n, _d & 0, m) in
    let _rs = w28_sttb_st_s(m, 16, 0) + op_s(m, 480, 0) in
    let _r = iterate(op_rebuild_s, n, (_l + _rs) & 0, m) in
    op_g(m, 8) + (_r & 0)
  );


/// Execute one loop step of the TIR optimization round.
effect(mmap) fn opt_tir_round_s(cont:int, _i:int, m:int) -> int =
  (cont == 0) ? 0 : opt_tir_round(m);


/// Apply post-optimization cleanup and dead-code removal on TIR output.
effect(mmap) fn opt_tir_post(m:int) -> int =
  (buf_u64(m + o_opt_no(), 0) != 0) ? 0 : (
    let _0 = iterate(opt_tir_round_s, 12, 1, m) in
    0 + (_0 & 0)
  );
