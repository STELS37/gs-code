// Pure-GS zero-libc multi-arch memory/stack/syscall contract verifier.
/// Check whether stack frame size frame_sz is one of 16, 32, 48, or 64 bytes.
fn ms_frame_ok(frame_sz:int) -> int = ((frame_sz == 16) || (frame_sz == 32) || (frame_sz == 48) || (frame_sz == 64)) ? 1 : 0;
/// Validate multi-architecture memory/stack alignment and syscall exit invariants.
fn ma_mem_stack_entry(sp_align:int, frame_sz:int, arr_len:int, idx:int, sys_nr:int, exit_rc:int) -> int
  requires sp_align >= -1000 && sp_align <= 1000 && frame_sz >= -2000 && frame_sz <= 2000 && arr_len >= -1000 && arr_len <= 1000 && idx >= -1000 && idx <= 1000 && sys_nr >= -1000 && sys_nr <= 1000 && exit_rc >= -1000 && exit_rc <= 1000
= ((sp_align == 16) && (ms_frame_ok(frame_sz) == 1) && (arr_len >= 1) && (arr_len <= 16) && (idx >= 0) && (idx < arr_len) && (sys_nr == 93) && (exit_rc >= 0) && (exit_rc <= 255)) ? 1 : 0;
