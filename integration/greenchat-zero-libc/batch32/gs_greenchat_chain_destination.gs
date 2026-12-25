// Pure-GS zero-libc replacement of gs_greenchat_chain_destination.c (batch32)
// Returns err*16 + qr_mode (err==0 means ok)
fn eval_dest_code(
  idx_ok: int, ap: int, al: int, actrl: int,
  mp: int, ml: int, mctrl: int,
  tp: int, tl: int, tctrl: int, tok: int,
  qp: int, ql: int, qctrl: int, same_qa: int
) -> int =
  (ap == 2) ? 16 :
  ((ap == 0) ? 32 :
  ((al == 0 || al > 256 || actrl != 0) ? 16 :
  ((idx_ok == 0) ? 48 :
  ((mp == 2 || (mp == 1 && (ml == 0 || ml > 256 || mctrl != 0))) ? 64 :
  ((tp == 2 || (tp == 1 && (tl == 0 || tl > 128 || tctrl != 0))) ? 80 :
  ((mp == 1 && tp == 1) ? 96 :
  ((tp == 1 && tok == 0) ? 112 :
  ((qp == 2 || (qp == 1 && (ql == 0 || ql > 1024 || qctrl != 0))) ? 128 :
  ((mp == 1 || tp == 1) ? ((qp == 1) ? 2 : 1) : ((qp == 1 && same_qa == 0) ? 2 : 0))))))))));

fn gs_greenchat_chain_destination_main() -> int =
  let ok =
    ((eval_dest_code(1, 1, 8, 0, 0, 0, 0, 1, 5, 0, 1, 0, 0, 0, 0) == 1) ? 1 : 0) +
    ((eval_dest_code(1, 1, 8, 0, 1, 4, 0, 1, 5, 0, 1, 0, 0, 0, 0) == 96) ? 1 : 0) +
    ((eval_dest_code(1, 1, 8, 0, 0, 0, 0, 1, 4, 0, 0, 0, 0, 0, 0) == 112) ? 1 : 0)
  in
  (ok == 3) ? 0 : 1;
