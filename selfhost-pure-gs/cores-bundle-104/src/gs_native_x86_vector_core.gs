fn xv_rex_inv(p0: int) -> int = (p0 < 8) ? 1 : 0;

fn low3(x: int) -> int =
    (x >= 16) ? low3_small(x - 16) : low3_small(x);

fn low3_small(x: int) -> int =
    (x >= 8) ? (x - 8) : (x < 0) ? 0 : x;

fn xv_vex3(map: int, p1: int, p2: int, p3: int, p4: int, p5: int, p6: int) -> int =
    (p6 == 0) ? 196
    : (p6 == 1) ? (((128 * xv_rex_inv(p4)) + (64 * xv_rex_inv(p1))) + map)
    : (p6 == 2) ? ((((128 * p3) + (8 * (15 - p5))) + (4 * p2)) + p1)
    : -1;

fn xv_modrm(reg: int, rm: int, rip: int) -> int =
    (rip != 0) ? ((8 * low3(reg)) + 4) : ((192 + (8 * low3(reg))) + low3(rm));

fn xv_sib(idx: int, base: int) -> int =
    (128 + (8 * low3(idx))) + low3(base);

fn tbl_ctx_none(i: int) -> int =
    (i == 0) ? 69 : (i == 1) ? 49 : (i == 2) ? 255 : -1;

fn tbl_ctx_avx2(i: int) -> int =
    (i == 0) ? 65 : (i == 1) ? 191 : (i == 2) ? 8 : (i == 3) ? 0 : (i == 4) ? 0 : (i == 5) ? 0 : -1;

fn tbl_ctx_avx512(i: int) -> int =
    (i == 0) ? 65 : (i == 1) ? 191 : (i == 2) ? 16 : (i == 3) ? 0 : (i == 4) ? 0 : (i == 5) ? 0 : -1;

fn tbl_vec_start(i: int) -> int =
    (i == 0) ? 73 : (i == 1) ? 1 : (i == 2) ? 248 : (i == 3) ? 69 : (i == 4) ? 49 : (i == 5) ? 201 : -1;

fn tbl_ret_ok(i: int) -> int =
    (i == 0) ? 197 : (i == 1) ? 252 : (i == 2) ? 119 : (i == 3) ? 184 : (i == 4) ? 1 : (i == 5) ? 0 : (i == 6) ? 0 : (i == 7) ? 0 : (i == 8) ? 49 : (i == 9) ? 210 : (i == 10) ? 195 : -1;

fn tbl_mask_full(i: int) -> int =
    (i == 0) ? 184 : (i == 1) ? 255 : (i == 2) ? 255 : (i == 3) ? 0 : (i == 4) ? 0 : (i == 5) ? 197 : (i == 6) ? 248 : (i == 7) ? 146 : (i == 8) ? 200 : -1;

fn tbl_mask_clear(i: int) -> int =
    (i == 0) ? 49 : (i == 1) ? 192 : (i == 2) ? 197 : (i == 3) ? 248 : (i == 4) ? 146 : (i == 5) ? 200 : -1;

fn dispatch(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    (mode == 0) ? xv_rex_inv(a1)
    : (mode == 1) ? xv_vex3(a1, a2, a3, a4, a5, a6, a7)
    : (mode == 2) ? xv_modrm(a1, a2, a3)
    : (mode == 3) ? xv_sib(a1, a2)
    : (mode == 4) ? tbl_ctx_none(a1)
    : (mode == 5) ? tbl_ctx_avx2(a1)
    : (mode == 6) ? tbl_ctx_avx512(a1)
    : (mode == 7) ? tbl_vec_start(a1)
    : (mode == 8) ? tbl_ret_ok(a1)
    : (mode == 9) ? tbl_mask_full(a1)
    : (mode == 10) ? tbl_mask_clear(a1)
    : 99;

fn main(mode: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
    dispatch(mode, a1, a2, a3, a4, a5, a6, a7);
