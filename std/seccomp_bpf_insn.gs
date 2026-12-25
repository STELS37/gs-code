// std/seccomp_bpf_insn.gs — Linux Classic BPF / Seccomp-BPF Instruction Contract (Pure-GS)
// Validates seccomp_data offset bounds (0..64, 4B aligned), jump targets within filter, max_insns<=4096.

import std/hdr_status
fn scbpf_max_insns() -> int = 4096;
fn scbpf_data_size() -> int = 64;

fn scbpf_validate_filter_len(n: int) -> int =
  n < 1 || n > scbpf_max_insns() ? gs_hdr_err1() : gs_hdr_ok();

fn scbpf_validate_ld_abs(k: int) -> int =
  k < 0 || k > scbpf_data_size() - 4 || (k & 3) != 0 ? gs_hdr_err2() : gs_hdr_ok();

fn scbpf_validate_jmp(pc: int, jt: int, jf: int, n_insns: int) -> int =
  pc < 0 || jt < 0 || jf < 0 || pc + 1 + jt >= n_insns || pc + 1 + jf >= n_insns ? gs_hdr_err3() : gs_hdr_ok();

fn scbpf_valid_action(act: int) -> bool =
  act == 0 || act == 2147418112 || act == 327680 || act == 196608;
// 0=KILL_THREAD, 0x7fff0000=ALLOW, 0x00050000=ERRNO, 0x00030000=TRAP

fn scbpf_validate_ret(act: int) -> int =
  scbpf_valid_action(act) ? gs_hdr_ok() : gs_hdr_err4();
