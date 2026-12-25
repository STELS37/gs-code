// Pure-GS Zero-Libc Flow Layout Invariant Kernel (C-FREEZE: zero C).
// Exact mirror of phase4/flow_layout_gate.c:
//   is_rebind_port_kind, is_valid_edge, port_rebind_match, resolve_py_binding_scope
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (--check-port-kind): buf[1]=len, buf[2..1+len]=bytes
//     -> out: buf[0]=0, buf[1]=1 (valid) | buf[0]=201, buf[1]=0 (invalid)
//   mode 2 (--check-edge): buf[1]=src_len, buf[2]=dst_len, buf[3..]=src bytes then dst bytes
//     -> out: buf[0]=0, buf[1]=1 (keep) | buf[0]=201, buf[1]=0 (suppress)
//   mode 3 (port_rebind_match): buf[1..5]=port a, buf[6..10]=port b
//     -> out: buf[0]=0, buf[1]=1 (match) | buf[0]=0, buf[1]=0 (mismatch)
//   mode 4 (resolve_py_binding_scope): buf[1]=depth (0..28), buf[2]=cur_idx, buf[3]=sym_kind,
//     buf[4..4+depth-1]=scope_type, buf[4+depth..4+2*depth-1]=has_local
//     -> out: buf[0]=0, buf[1]=resolved_idx (-1 if unresolved)

fn is_param_kw(b: ints, n: int) -> int =
  (n == 9 &&
   ints_get(b, 2, 0) == 112 && ints_get(b, 3, 0) == 97 && ints_get(b, 4, 0) == 114 &&
   ints_get(b, 5, 0) == 97 && ints_get(b, 6, 0) == 109 && ints_get(b, 7, 0) == 101 &&
   ints_get(b, 8, 0) == 116 && ints_get(b, 9, 0) == 101 && ints_get(b, 10, 0) == 114) ? 1 : 0;

fn is_return_kw(b: ints, n: int) -> int =
  (n == 6 &&
   ints_get(b, 2, 0) == 114 && ints_get(b, 3, 0) == 101 && ints_get(b, 4, 0) == 116 &&
   ints_get(b, 5, 0) == 117 && ints_get(b, 6, 0) == 114 && ints_get(b, 7, 0) == 110) ? 1 : 0;

fn is_storage_kw(b: ints, n: int) -> int =
  (n == 7 &&
   ints_get(b, 2, 0) == 115 && ints_get(b, 3, 0) == 116 && ints_get(b, 4, 0) == 111 &&
   ints_get(b, 5, 0) == 114 && ints_get(b, 6, 0) == 97 && ints_get(b, 7, 0) == 103 &&
   ints_get(b, 8, 0) == 101) ? 1 : 0;

fn eq_step(b: ints, sl: int, i: int, acc: int) -> int =
  (acc == 0 || i >= sl) ? acc : ((ints_get(b, 3 + i, 0) == ints_get(b, 3 + sl + i, 0)) ? 1 : 0);

fn eq_4(b: ints, sl: int, i: int, acc: int) -> int =
  let a1 = eq_step(b, sl, i, acc) in
  let a2 = eq_step(b, sl, i + 1, a1) in
  let a3 = eq_step(b, sl, i + 2, a2) in
  eq_step(b, sl, i + 3, a3);

fn eq_16(b: ints, sl: int, i: int, acc: int) -> int =
  let a1 = eq_4(b, sl, i, acc) in
  let a2 = eq_4(b, sl, i + 4, a1) in
  let a3 = eq_4(b, sl, i + 8, a2) in
  eq_4(b, sl, i + 12, a3);

fn edge_same(b: ints, sl: int, dl: int) -> int =
  (sl != dl) ? 0 : eq_16(b, sl, 16, eq_16(b, sl, 0, 1));

// Non-recursive downward scan for free/nonlocal binding scope (1..cur_idx-1).
fn scope_step(b: ints, depth: int, i: int, found: int) -> int =
  (found != -1 || i <= 0) ? found : (
    let st = ints_get(b, 4 + i, 0) in
    let hl = ints_get(b, 4 + depth + i, 0) in
    (st != 2 && hl != 0) ? i : -1
  );

fn scope_4(b: ints, depth: int, i: int, found: int) -> int =
  let f1 = scope_step(b, depth, i, found) in
  let f2 = scope_step(b, depth, i - 1, f1) in
  let f3 = scope_step(b, depth, i - 2, f2) in
  scope_step(b, depth, i - 3, f3);

fn scope_16(b: ints, depth: int, i: int, found: int) -> int =
  let f1 = scope_4(b, depth, i, found) in
  let f2 = scope_4(b, depth, i - 4, f1) in
  let f3 = scope_4(b, depth, i - 8, f2) in
  scope_4(b, depth, i - 12, f3);

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn flow_layout_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let n = ints_get(buf, 1, 0) in
    let ok = is_param_kw(buf, n) + is_return_kw(buf, n) + is_storage_kw(buf, n) in
    (ok > 0) ? out2(buf, 0, 1) : out2(buf, 201, 0)
  ) : (
    (mode == 2) ? (
      let sl = ints_get(buf, 1, 0) in
      let dl = ints_get(buf, 2, 0) in
      (sl <= 0 || dl <= 0 || sl > 30 || dl > 30) ? out2(buf, 201, 0) : (
        (edge_same(buf, sl, dl) == 1) ? out2(buf, 201, 0) : out2(buf, 0, 1)
      )
    ) : (
      (mode == 3) ? (
        let eq = (ints_get(buf, 1, 0) == ints_get(buf, 6, 0) &&
                  ints_get(buf, 2, 0) == ints_get(buf, 7, 0) &&
                  ints_get(buf, 3, 0) == ints_get(buf, 8, 0) &&
                  ints_get(buf, 4, 0) == ints_get(buf, 9, 0) &&
                  ints_get(buf, 5, 0) == ints_get(buf, 10, 0)) ? 1 : 0 in
        out2(buf, 0, eq)
      ) : (
        (mode == 4) ? (
          let depth = ints_get(buf, 1, 0) in
          let cur = ints_get(buf, 2, 0) in
          let sk = ints_get(buf, 3, 0) in
          (cur == 0) ? out2(buf, 0, 0) : (
            (sk == 0) ? out2(buf, 0, -1) : (
              (sk == 1) ? out2(buf, 0, 0) : (
                (sk == 2) ? out2(buf, 0, cur) : (
                  (sk == 3 && depth > 0 && depth <= 28) ? (
                    out2(buf, 0, scope_16(buf, depth, cur - 17, scope_16(buf, depth, cur - 1, -1)))
                  ) : out2(buf, 0, -1)
                )
              )
            )
          )
        ) : out2(buf, 2, 0)
      )
    )
  );
