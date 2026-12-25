// Pure-GS Zero-Libc Formula Wire Decoder & Validator Kernel (C-FREEZE: zero C).
// Non-recursive mirror of native_formula_wire_checker.c.

fn bounded(v: int, lo: int, hi: int) -> int =
  (v >= lo && v <= hi) ? 1 : 0;

fn rd_w(buf: ints, word_idx: int) -> int =
  ints_get(buf, 2 + word_idx, 0);

// Validate up to 12 edges starting at edge_base+a
fn check_edge_one(buf: ints, edge_base: int, a: int, j: int, nlen: int, node_i: int) -> int =
  (j >= nlen) ? 0 : (
    let id = rd_w(buf, edge_base + a + j) in
    (id < 0 || id >= node_i) ? 7 : 0
  );

fn check_edges_8(buf: ints, edge_base: int, a: int, nlen: int, node_i: int) -> int =
  let e0 = check_edge_one(buf, edge_base, a, 0, nlen, node_i) in
  (e0 != 0) ? e0 : (
    let e1 = check_edge_one(buf, edge_base, a, 1, nlen, node_i) in
    (e1 != 0) ? e1 : (
      let e2 = check_edge_one(buf, edge_base, a, 2, nlen, node_i) in
      (e2 != 0) ? e2 : (
        let e3 = check_edge_one(buf, edge_base, a, 3, nlen, node_i) in
        (e3 != 0) ? e3 : (
          let e4 = check_edge_one(buf, edge_base, a, 4, nlen, node_i) in
          (e4 != 0) ? e4 : (
            let e5 = check_edge_one(buf, edge_base, a, 5, nlen, node_i) in
            (e5 != 0) ? e5 : (
              let e6 = check_edge_one(buf, edge_base, a, 6, nlen, node_i) in
              (e6 != 0) ? e6 : check_edge_one(buf, edge_base, a, 7, nlen, node_i)
            )
          )
        )
      )
    )
  );

fn check_coeff_one(buf: ints, base_idx: int, j: int, cnt: int) -> int =
  (j >= cnt) ? 0 : (
    (rd_w(buf, base_idx + j) == (0 - 2147483647 - 1)) ? 12 : 0
  );

fn check_coeffs_8(buf: ints, base_idx: int, cnt: int) -> int =
  let e0 = check_coeff_one(buf, base_idx, 0, cnt) in
  (e0 != 0) ? e0 : (
    let e1 = check_coeff_one(buf, base_idx, 1, cnt) in
    (e1 != 0) ? e1 : (
      let e2 = check_coeff_one(buf, base_idx, 2, cnt) in
      (e2 != 0) ? e2 : (
        let e3 = check_coeff_one(buf, base_idx, 3, cnt) in
        (e3 != 0) ? e3 : (
          let e4 = check_coeff_one(buf, base_idx, 4, cnt) in
          (e4 != 0) ? e4 : (
            let e5 = check_coeff_one(buf, base_idx, 5, cnt) in
            (e5 != 0) ? e5 : (
              let e6 = check_coeff_one(buf, base_idx, 6, cnt) in
              (e6 != 0) ? e6 : check_coeff_one(buf, base_idx, 7, cnt)
            )
          )
        )
      )
    )
  );

// Packed node cursor state:
//   st < 0  => -err_code
//   st >= 0 => ec + ac * 64 + bc * 4096
fn node_step(buf: ints, i: int, n: int, width: int, e: int, b: int, k: int,
             edge_base: int, atom_base: int, st: int) -> int =
  (st < 0 || i >= n) ? st : (
    let ec = st & 63 in
    let ac = (st / 64) & 63 in
    let bc = st / 4096 in
    let off = 12 + 4 * i in
    let kind = rd_w(buf, off) in
    let a = rd_w(buf, off + 1) in
    let nlen = rd_w(buf, off + 2) in
    let pad = rd_w(buf, off + 3) in
    (pad != 0) ? (0 - 5) : (
      (kind == 3 || kind == 4) ? (
        (a != ec || nlen < 0 || a + nlen > e) ? (0 - 6) : (
          let fe = check_edges_8(buf, edge_base, a, nlen, i) in
          (fe != 0) ? (0 - fe) : ((ec + nlen) + ac * 64 + bc * 4096)
        )
      ) : (
        (nlen != 0) ? (0 - 8) : (
          (kind == 0) ? (
            (a != 0 && a != 1) ? (0 - 9) : st
          ) : (
            (kind == 1) ? (
              (a < 0 || a >= b || a > bc) ? (0 - 10) : (
                let nbc = (a == bc) ? (bc + 1) : bc in
                (ec + ac * 64 + nbc * 4096)
              )
            ) : (
              (kind == 2) ? (
                (a != ac || a >= k) ? (0 - 11) : (
                  let base_idx = atom_base + a * (width + 1) in
                  let ce = check_coeffs_8(buf, base_idx, width + 1) in
                  (ce != 0) ? (0 - ce) : (ec + (ac + 1) * 64 + bc * 4096)
                )
              ) : (
                (kind == 5) ? (
                  (a < 0 || a >= i) ? (0 - 13) : st
                ) : (0 - 14)
              )
            )
          )
        )
      )
    )
  );

fn nodes_4(buf: ints, i: int, n: int, width: int, e: int, b: int, k: int,
           edge_base: int, atom_base: int, st: int) -> int =
  let s1 = node_step(buf, i, n, width, e, b, k, edge_base, atom_base, st) in
  let s2 = node_step(buf, i + 1, n, width, e, b, k, edge_base, atom_base, s1) in
  let s3 = node_step(buf, i + 2, n, width, e, b, k, edge_base, atom_base, s2) in
  node_step(buf, i + 3, n, width, e, b, k, edge_base, atom_base, s3);

fn nodes_12(buf: ints, n: int, width: int, e: int, b: int, k: int,
            edge_base: int, atom_base: int) -> int =
  let s1 = nodes_4(buf, 0, n, width, e, b, k, edge_base, atom_base, 0) in
  let s2 = nodes_4(buf, 4, n, width, e, b, k, edge_base, atom_base, s1) in
  nodes_4(buf, 8, n, width, e, b, k, edge_base, atom_base, s2);

fn check_trace_one(buf: ints, trace_base: int, idx: int, lim: int) -> int =
  (idx >= lim) ? 0 : (
    let toff = trace_base + 4 * idx in
    let tkind = rd_w(buf, toff) in
    let q = rd_w(buf, toff + 2) in
    let pivot = rd_w(buf, toff + 3) in
    ((tkind == 0 && q == 0 && pivot == 0) || tkind == 1) ? 0 : 17
  );

fn branch_step(buf: ints, branch_base: int, trace_base: int, i: int, c: int, t: int, sc: int) -> int =
  (sc < 0 || i >= c) ? sc : (
    let boff = branch_base + 4 * i in
    let start = rd_w(buf, boff) in
    let cnt = rd_w(buf, boff + 1) in
    let contra = rd_w(buf, boff + 2) in
    let pad = rd_w(buf, boff + 3) in
    (start != sc || cnt < 0 || start + cnt > t || contra < 0 || contra >= 65536 || pad != 0)
      ? (0 - 16) : (
        let te = check_trace_one(buf, trace_base, start, start + cnt) |
                 check_trace_one(buf, trace_base, start + 1, start + cnt) |
                 check_trace_one(buf, trace_base, start + 2, start + cnt) |
                 check_trace_one(buf, trace_base, start + 3, start + cnt) in
        (te != 0) ? (0 - te) : (sc + cnt)
      )
  );

fn do_frame(buf: ints) -> ints =
  let byte_len = ints_get(buf, 1, 0) in
  ((byte_len & 3) != 0) ? ints_set(ints_set(buf, 1, 1), 0, 0) : (
    let len = byte_len / 4 in
    (len < 12) ? ints_set(ints_set(buf, 1, 2), 0, 0) : (
      let version = rd_w(buf, 0) in
      let width = rd_w(buf, 1) in
      let n = rd_w(buf, 2) in
      let e = rd_w(buf, 3) in
      let b = rd_w(buf, 4) in
      let root = rd_w(buf, 5) in
      let k = rd_w(buf, 6) in
      let c = rd_w(buf, 7) in
      let t = rd_w(buf, 8) in
      let max_rows = rd_w(buf, 9) in
      let budget = rd_w(buf, 10) in
      let reserved = rd_w(buf, 11) in
      let hdr_ok =
        (version == 1 && reserved == 0 &&
         bounded(n, 1, 4096) == 1 && bounded(width, 0, 1024) == 1 && bounded(e, 0, 32768) == 1 &&
         bounded(b, 0, n) == 1 && bounded(k, 0, n) == 1 && bounded(c, 0, 65536) == 1 &&
         bounded(t, 0, 65536) == 1 && bounded(max_rows, 0, 65536) == 1 &&
         bounded(budget, 0, 2000000) == 1 && root == n - 1 &&
         k * (width + 1) <= 262144 && max_rows * (width + 1) <= 262144) ? 1 : 0 in
      (hdr_ok == 0) ? ints_set(ints_set(buf, 1, 3), 0, 0) : (
        let edge_base = 12 + 4 * n in
        let atom_base = edge_base + e in
        let branch_base = atom_base + k * (width + 1) in
        let trace_base = branch_base + 4 * c in
        (len != trace_base + 4 * t) ? ints_set(ints_set(buf, 1, 4), 0, 0) : (
          let nr = nodes_12(buf, n, width, e, b, k, edge_base, atom_base) in
          (nr < 0) ? ints_set(ints_set(buf, 1, 0 - nr), 0, 0) : (
            let ec = nr & 63 in
            let ac = (nr / 64) & 63 in
            let bc = nr / 4096 in
            (ec != e || ac != k || bc != b) ? ints_set(ints_set(buf, 1, 15), 0, 0) : (
              let s1 = branch_step(buf, branch_base, trace_base, 0, c, t, 0) in
              let s2 = branch_step(buf, branch_base, trace_base, 1, c, t, s1) in
              let s3 = branch_step(buf, branch_base, trace_base, 2, c, t, s2) in
              let s4 = branch_step(buf, branch_base, trace_base, 3, c, t, s3) in
              (s4 < 0) ? ints_set(ints_set(buf, 1, 0 - s4), 0, 0) : (
                (s4 != t) ? ints_set(ints_set(buf, 1, 18), 0, 0) :
                  ints_set(
                    ints_set(
                      ints_set(
                        ints_set(
                          ints_set(
                            ints_set(
                              ints_set(
                                ints_set(buf, 0, 1),
                                1, 0),
                              2, n),
                            3, e),
                          4, k),
                        5, b),
                      6, c),
                    7, t)
              )
            )
          )
        )
      )
    )
  );

// Packed response state: rem + cnt * 1048576; negative = -err_code
fn resp_step(buf: ints, idx: int, st: int) -> int =
  (st < 0) ? st : (
    let rem = st & 1048575 in
    let cnt = st / 1048576 in
    (rem == 0) ? st : (
      (rem < 16) ? (0 - 21) : (
        let plen = ints_get(buf, 3 + idx, 0) in
        let rem2 = rem - 16 in
        (plen < 0 || plen > rem2) ? (0 - 22) : ((rem2 - plen) + (cnt + 1) * 1048576)
      )
    )
  );

fn resp_8(buf: ints, byte_len: int) -> int =
  let s0 = resp_step(buf, 0, byte_len) in
  let s1 = resp_step(buf, 1, s0) in
  let s2 = resp_step(buf, 2, s1) in
  let s3 = resp_step(buf, 3, s2) in
  let s4 = resp_step(buf, 4, s3) in
  let s5 = resp_step(buf, 5, s4) in
  let s6 = resp_step(buf, 6, s5) in
  resp_step(buf, 7, s6);

fn do_responses(buf: ints) -> ints =
  let byte_len = ints_get(buf, 1, 0) in
  let st = resp_8(buf, byte_len) in
  (st < 0) ? ints_set(ints_set(ints_set(buf, 0, 0), 1, 0 - st), 2, 0)
           : ints_set(ints_set(ints_set(buf, 0, 1), 1, 0), 2, st / 1048576);

fn native_formula_wire_kernel(buf: ints) -> ints =
  (ints_get(buf, 0, 0) == 0) ? do_frame(buf) : do_responses(buf);
