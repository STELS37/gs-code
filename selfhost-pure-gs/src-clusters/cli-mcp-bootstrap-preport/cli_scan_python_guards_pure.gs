// Pure-GS extraction: src/cli.mjs:15626-15725 (scanRepositoryForZeroRewrite TS/Python guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn ts_fe(req: int, avail: int) -> int =
  (req == 1 || (req == 0 && avail == 0)) ? 0 : 1;

fn py_status(is_cand: int, hints: int, abi_ok: int, comp: int) -> int =
  (is_cand == 0 && hints == 0) ? 0 :
  ((is_cand == 1 && abi_ok == 0) ? 1 :
  (comp == 0 ? 2 : 3));

fn want_res(res_flag: int, is_cand: int, can_res: int) -> int =
  (res_flag == 1 && is_cand == 1 && can_res == 1) ? 1 : 0;

fn mkdir_mask(has_out: int, bridges: int) -> int =
  has_out == 0 ? 0 : (bridges == 1 ? 3 : 1);

fn wrap_mode(base_used: int, cand_used: int) -> int =
  base_used == 0 ? 0 : (cand_used == 0 ? 1 : 2);

fn count_pre(is_cand: int, abi_ok: int, ext: int) -> int =
  (is_cand == 1 && abi_ok == 1) ? ext : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? ts_fe(a, b) :
  op == 1 ? py_status(a, b, c, d) :
  op == 2 ? want_res(a, b, c) :
  op == 3 ? mkdir_mask(a, b) :
  op == 4 ? wrap_mode(a, b) :
  op == 5 ? count_pre(a, b, c) :
  99;
