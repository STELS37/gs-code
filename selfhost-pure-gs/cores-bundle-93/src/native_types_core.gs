fn valid_t(t:int) -> int
  ensures (result >= 0 && result <= 1)
  = (t == 1 || t == 2 || t == 3 || t == 4) ? 1 : 0;

fn t_cond(p0:int, p1:int, p2:int) -> int
  ensures (result >= 0)
  = (p0 == 2 && p1 == p2 && valid_t(p1) == 1) ? p1 : 0;

fn t_not(p0:int) -> int ensures (result >= 0) = (p0 == 2) ? 2 : 0;
fn t_neg(p0:int) -> int ensures (result >= 0) = (p0 == 1) ? 1 : 0;
fn t_log(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 2 && p1 == 2) ? 2 : 0;
fn t_eq(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == p1 && valid_t(p0) == 1) ? 2 : 0;
fn t_arith(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 1 && p1 == 1) ? 1 : 0;
fn t_ord(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 1 && p1 == 1) ? 2 : 0;
fn t_tlen(p0:int) -> int ensures (result >= 0) = (p0 == 3) ? 1 : 0;
fn t_tat(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 3 && p1 == 1) ? 1 : 0;
fn t_tslice(p0:int, p1:int, p2:int) -> int ensures (result >= 0) = (p0 == 3 && p1 == 1 && p2 == 1) ? 3 : 0;
fn t_tcat(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 3 && p1 == 3) ? 3 : 0;
fn t_ilen(p0:int) -> int ensures (result >= 0) = (p0 == 4) ? 1 : 0;
fn t_iget(p0:int, p1:int, p2:int) -> int ensures (result >= 0) = (p0 == 4 && p1 == 1 && p2 == 1) ? 1 : 0;
fn t_icat(p0:int, p1:int) -> int ensures (result >= 0) = (p0 == 4 && p1 == 4) ? 4 : 0;
fn t_iset(p0:int, p1:int, p2:int) -> int ensures (result >= 0) = (p0 == 4 && p1 == 1 && p2 == 1) ? 4 : 0;

fn main(mode:int, p0:int, p1:int, p2:int, p3:int, p4:int, p5:int, p6:int) -> int
  ensures (result >= 0)
  = (mode == 0) ? t_cond(p0, p1, p2)
  : (mode == 1) ? t_not(p0)
  : (mode == 2) ? t_neg(p0)
  : (mode == 3) ? t_log(p0, p1)
  : (mode == 4) ? t_eq(p0, p1)
  : (mode == 5) ? t_arith(p0, p1)
  : (mode == 6) ? t_ord(p0, p1)
  : (mode == 7) ? t_tlen(p0)
  : (mode == 8) ? t_tat(p0, p1)
  : (mode == 9) ? t_tslice(p0, p1, p2)
  : (mode == 10) ? t_tcat(p0, p1)
  : (mode == 11) ? t_ilen(p0)
  : (mode == 12) ? t_iget(p0, p1, p2)
  : (mode == 13) ? t_icat(p0, p1)
  : (mode == 14) ? t_iset(p0, p1, p2)
  : (p3 >= 0 && p4 >= 0 && p5 >= 0 && p6 >= 0) ? 99 : 99;
