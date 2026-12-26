// Pure-GS extraction: src/cli.mjs:15726-15825 (resident fallback, bridge emit mask, TS ABI guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn res_fb(want: int, ok: int, ver: int) -> int =
  want == 0 ? 1 : ((ok == 1 && ver == 1) ? 2 : 3);

fn emit_mask(has_out: int, bridges: int, has_res: int) -> int =
  has_out == 0 ? 0 : (bridges == 0 ? 1 : (has_res == 1 ? 31 : 7));

fn ts_uniq(cnt: int) -> int = cnt == 1 ? 1 : 0;

fn ts_abi(ok: int, bad_param: int) -> int =
  ok == 1 ? 0 : (bad_param == 1 ? 1 : 2);

fn verify_cpu(cases_len: int) -> int = cases_len > 0 ? 1 : 0;

fn fe_mode(is_zero: int) -> int = is_zero == 1 ? 0 : 1;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? res_fb(a, b, c) :
  op == 1 ? emit_mask(a, b, c) :
  op == 2 ? ts_uniq(a) :
  op == 3 ? ts_abi(a, b) :
  op == 4 ? verify_cpu(a) :
  op == 5 ? fe_mode(a) :
  99;
