// Pure-GS Zero-Libc Adapters Fragments Invariant Kernel (C-FREEZE: zero C).
// Exact mirror of adapters_pure_logic_gate.c (typescript-fragments.mjs invariants):
//   frag_header_valid, frag_unique_sources, frag_edge_local,
//   frag_partition_count, frag_has_file_decl, cmp_owned
// Input region (64 i32 slots):
//   mode = buf[0]
//   mode 1 (frag_header_valid): buf[1]=producer_code (1=typescript), buf[2]=has_flow, buf[3]=identity_code (1=merkle)
//     -> out: buf[0]=0, buf[1]=1 (valid) | 0 (invalid)
//   mode 2 (frag_unique_sources): buf[1]=n (0..16), buf[2..1+n]=ids
//     -> out: buf[0]=0, buf[1]=1 (unique) | 0 (dup)
//   mode 3 (frag_edge_local): buf[1]=n (0..32), buf[2..1+n]=ev_files
//     -> out: buf[0]=0, buf[1]=1 (local) | 0 (nonlocal)
//   mode 4 (frag_partition_count): buf[1]=target_file, buf[2]=n (0..32), buf[3..2+n]=ev_files
//     -> out: buf[0]=0, buf[1]=count
//   mode 5 (frag_has_file_decl): buf[1]=file_id, buf[2]=n (0..16), buf[3..2+n]=node_kinds, buf[3+n..2+2n]=node_files
//     -> out: buf[0]=0, buf[1]=1 (found) | 0 (missing)
//   mode 6 (cmp_owned): buf[1..5]=a (owner,kind,file,start,end), buf[6..10]=b
//     -> out: buf[0]=0, buf[1]=-1 | 0 | 1

fn out2(b: ints, r0: int, r1: int) -> ints =
  ints_set(ints_set(b, 0, r0), 1, r1);

fn eq_step(b: ints, f0: int, n: int, i: int, acc: int) -> int =
  (acc == 0 || i >= n) ? acc : ((ints_get(b, 2 + i, 0) == f0) ? 1 : 0);

fn eq_4(b: ints, f0: int, n: int, i: int, acc: int) -> int =
  let a1 = eq_step(b, f0, n, i, acc) in
  let a2 = eq_step(b, f0, n, i + 1, a1) in
  let a3 = eq_step(b, f0, n, i + 2, a2) in
  eq_step(b, f0, n, i + 3, a3);

fn eq_16(b: ints, f0: int, n: int, i: int, acc: int) -> int =
  let a1 = eq_4(b, f0, n, i, acc) in
  let a2 = eq_4(b, f0, n, i + 4, a1) in
  let a3 = eq_4(b, f0, n, i + 8, a2) in
  eq_4(b, f0, n, i + 12, a3);

fn cnt_step(b: ints, tgt: int, n: int, i: int, acc: int) -> int =
  (i >= n) ? acc : (acc + ((ints_get(b, 3 + i, 0) == tgt) ? 1 : 0));

fn cnt_4(b: ints, tgt: int, n: int, i: int, acc: int) -> int =
  let a1 = cnt_step(b, tgt, n, i, acc) in
  let a2 = cnt_step(b, tgt, n, i + 1, a1) in
  let a3 = cnt_step(b, tgt, n, i + 2, a2) in
  cnt_step(b, tgt, n, i + 3, a3);

fn cnt_16(b: ints, tgt: int, n: int, i: int, acc: int) -> int =
  let a1 = cnt_4(b, tgt, n, i, acc) in
  let a2 = cnt_4(b, tgt, n, i + 4, a1) in
  let a3 = cnt_4(b, tgt, n, i + 8, a2) in
  cnt_4(b, tgt, n, i + 12, a3);

fn decl_step(b: ints, fid: int, n: int, i: int, acc: int) -> int =
  (acc != 0 || i >= n) ? acc : (
    (ints_get(b, 3 + i, 0) == 1 && ints_get(b, 3 + n + i, 0) == fid) ? 1 : 0
  );

fn decl_4(b: ints, fid: int, n: int, i: int, acc: int) -> int =
  let a1 = decl_step(b, fid, n, i, acc) in
  let a2 = decl_step(b, fid, n, i + 1, a1) in
  let a3 = decl_step(b, fid, n, i + 2, a2) in
  decl_step(b, fid, n, i + 3, a3);

fn decl_16(b: ints, fid: int, n: int, acc: int) -> int =
  let a1 = decl_4(b, fid, n, 0, acc) in
  let a2 = decl_4(b, fid, n, 4, a1) in
  let a3 = decl_4(b, fid, n, 8, a2) in
  decl_4(b, fid, n, 12, a3);

fn uniq_pair(b: ints, n: int, i: int, j: int, acc: int) -> int =
  (acc == 0 || j >= n || i >= j) ? acc : ((ints_get(b, 2 + i, 0) == ints_get(b, 2 + j, 0)) ? 0 : 1);

fn uniq_row4(b: ints, n: int, i: int, j0: int, acc: int) -> int =
  let a1 = uniq_pair(b, n, i, j0, acc) in
  let a2 = uniq_pair(b, n, i, j0 + 1, a1) in
  let a3 = uniq_pair(b, n, i, j0 + 2, a2) in
  uniq_pair(b, n, i, j0 + 3, a3);

fn uniq_row(b: ints, n: int, i: int, acc: int) -> int =
  let a1 = uniq_row4(b, n, i, 1, acc) in
  let a2 = uniq_row4(b, n, i, 5, a1) in
  let a3 = uniq_row4(b, n, i, 9, a2) in
  uniq_row4(b, n, i, 13, a3);

fn uniq_4(b: ints, n: int, i0: int, acc: int) -> int =
  let a1 = uniq_row(b, n, i0, acc) in
  let a2 = uniq_row(b, n, i0 + 1, a1) in
  let a3 = uniq_row(b, n, i0 + 2, a2) in
  uniq_row(b, n, i0 + 3, a3);

fn uniq_16(b: ints, n: int) -> int =
  let a1 = uniq_4(b, n, 0, 1) in
  let a2 = uniq_4(b, n, 4, a1) in
  let a3 = uniq_4(b, n, 8, a2) in
  uniq_4(b, n, 12, a3);

fn cmp_field(a: int, b: int) -> int =
  (a < b) ? -1 : ((a > b) ? 1 : 0);

fn cmp_owned5(b: ints) -> int =
  let c0 = cmp_field(ints_get(b, 1, 0), ints_get(b, 6, 0)) in
  (c0 != 0) ? c0 : (
    let c1 = cmp_field(ints_get(b, 2, 0), ints_get(b, 7, 0)) in
    (c1 != 0) ? c1 : (
      let c2 = cmp_field(ints_get(b, 3, 0), ints_get(b, 8, 0)) in
      (c2 != 0) ? c2 : (
        let c3 = cmp_field(ints_get(b, 4, 0), ints_get(b, 9, 0)) in
        (c3 != 0) ? c3 : cmp_field(ints_get(b, 5, 0), ints_get(b, 10, 0))
      )
    )
  );

fn adapters_fragments_kernel(buf: ints) -> ints =
  let mode = ints_get(buf, 0, 0) in
  (mode == 1) ? (
    let ok = (ints_get(buf, 1, 0) == 1 && ints_get(buf, 2, 0) != 0 && ints_get(buf, 3, 0) == 1) ? 1 : 0 in
    out2(buf, 0, ok)
  ) : (
    (mode == 2) ? (
      let n = ints_get(buf, 1, 0) in
      (n < 0 || n > 16) ? out2(buf, 2, 0) : out2(buf, 0, uniq_16(buf, n))
    ) : (
      (mode == 3) ? (
        let n = ints_get(buf, 1, 0) in
        (n < 0 || n > 32) ? out2(buf, 2, 0) : (
          (n == 0) ? out2(buf, 0, 1) : (
            let f0 = ints_get(buf, 2, 0) in
            out2(buf, 0, eq_16(buf, f0, n, 16, eq_16(buf, f0, n, 0, 1)))
          )
        )
      ) : (
        (mode == 4) ? (
          let tgt = ints_get(buf, 1, 0) in
          let n = ints_get(buf, 2, 0) in
          (n < 0 || n > 32) ? out2(buf, 2, 0) : out2(buf, 0, cnt_16(buf, tgt, n, 16, cnt_16(buf, tgt, n, 0, 0)))
        ) : (
          (mode == 5) ? (
            let fid = ints_get(buf, 1, 0) in
            let n = ints_get(buf, 2, 0) in
            (n < 0 || n > 16) ? out2(buf, 2, 0) : out2(buf, 0, decl_16(buf, fid, n, 0))
          ) : (
            (mode == 6) ? out2(buf, 0, cmp_owned5(buf)) : out2(buf, 2, 0)
          )
        )
      )
    )
  );
