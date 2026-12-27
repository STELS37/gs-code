// Pure-GS zero-libc multi-arch recursion/ABI/callee-saved register contract verifier.
/// Validate recursive ABI invariants for depth, arg count, callee-saved regs, and alignment.
fn ma_rec_abi_entry(rec_depth:int, max_depth:int, arg_cnt:int, s_saved:int, sp_align:int, clobber:int) -> int
  requires rec_depth >= -1000 && rec_depth <= 1000 && max_depth >= -1000 && max_depth <= 1000 && arg_cnt >= -1000 && arg_cnt <= 1000 && s_saved >= -1000 && s_saved <= 1000 && sp_align >= -1000 && sp_align <= 1000 && clobber >= -1000 && clobber <= 1000
= ((rec_depth >= 0) && (max_depth >= 1) && (max_depth <= 16) && (rec_depth <= max_depth) && (arg_cnt >= 1) && (arg_cnt <= 8) && (s_saved >= 3) && (sp_align == 16) && (clobber == 0)) ? 1 : 0;
