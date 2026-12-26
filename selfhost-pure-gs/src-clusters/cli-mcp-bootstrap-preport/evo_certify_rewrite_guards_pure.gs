// Pure-GS extraction: src/evolution.mjs:6946-7045 (rewrite certification + createNativeRewriteSet guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn cert_tick(w: int, d: int) -> int =
  (w > 20000 || d > 20000 || w + d > 20000) ? 0 : (w + d);

fn norm_act(has_bind: int, has_role: int, decl: int) -> int =
  has_bind == 0 ? 0 : (has_role == 1 ? 1 : (decl == 1 ? 2 : 0));

fn cert_acc(valid: int, h_eq: int, n_eq: int) -> int =
  (valid == 1 && h_eq == 0 && n_eq == 1) ? 1 : 0;

fn cert_err(is_ex: int, is_rng: int) -> int =
  (is_ex == 1 || is_rng == 1) ? 1 : 0;

fn rw_entry(cert: int, known: int, orig_ex: int) -> int =
  cert == 0 ? 0 : (known == 0 ? 2 : (orig_ex == 1 ? 1 : 3));

fn both_reg(b_ok: int, a_ok: int) -> int =
  (b_ok == 1 && a_ok == 1) ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? cert_tick(a, b) :
  op == 1 ? norm_act(a, b, c) :
  op == 2 ? cert_acc(a, b, c) :
  op == 3 ? cert_err(a, b) :
  op == 4 ? rw_entry(a, b, c) :
  op == 5 ? both_reg(a, b) :
  99;
