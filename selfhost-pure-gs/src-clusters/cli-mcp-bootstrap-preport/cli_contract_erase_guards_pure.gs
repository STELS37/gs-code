// Pure-GS W113: src/cli.mjs:15131-15225
// eraseGsContractsForCodegen line-state transition and
// compileGsWithPureNativeElf retry/success gates.
// ABI: 8 unsigned uint32 scalars (a0..a7) -> 1 int64 scalar result.
//
// a0: mode
//   0 = eraseGsContractsForCodegen line action:
//       a1=in_contract, a2=contract_start, a3=depth, a4=trailing_cont,
//       a5=trimmed_nonempty, a6=decl_or_body_start, a7=leading_cont
//       returns:
//         0 = not in contract, emit line
//         1 = not in contract, enter contract & skip
//         2 = in contract, depth>0 or trailing_cont, skip
//         3 = in contract, leading continuation, skip
//         4 = in contract, exit & immediately re-enter contract & skip
//         5 = in contract, exit & emit line
//   1 = compile retry needed:
//       a1=has_error, a2=status, a3=has_stdout, a4=stdout_len
//       returns: 1 if (!has_error && (status!=0 || !has_stdout || stdout_len<64)), else 0
//   2 = compile result ok:
//       a1=has_error, a2=status, a3=has_stdout, a4=stdout_len
//       returns: 1 if (!has_error && status==0 && has_stdout && stdout_len>=64), else 0
//   else returns 0

fn erase_line_action(
  in_c: int,
  c_start: int,
  depth: int,
  tr_cont: int,
  nonempty: int,
  decl_start: int,
  ld_cont: int
) -> int =
  (in_c == 0)
    ? ((c_start == 1) ? 1 : 0)
    : (((depth > 0) || (tr_cont == 1))
        ? 2
        : (((nonempty == 1) && (decl_start == 0) && (ld_cont == 1))
            ? 3
            : ((c_start == 1) ? 4 : 5)));

fn compile_retry_needed(has_err: int, status: int, has_out: int, out_len: int) -> int =
  (has_err == 0) && ((status != 0) || (has_out == 0) || (out_len < 64)) ? 1 : 0;

fn compile_result_ok(has_err: int, status: int, has_out: int, out_len: int) -> int =
  (has_err == 0) && (status == 0) && (has_out == 1) && (out_len >= 64) ? 1 : 0;

fn main(a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, a7: int) -> int =
  (a0 == 0)
    ? erase_line_action(a1, a2, a3, a4, a5, a6, a7)
    : ((a0 == 1)
        ? compile_retry_needed(a1, a2, a3, a4)
        : ((a0 == 2)
            ? compile_result_ok(a1, a2, a3, a4)
            : 0));
