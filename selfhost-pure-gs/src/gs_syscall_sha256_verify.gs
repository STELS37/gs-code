// Reusable Pure-GS Syscall + SHA-256 Verification Policy Kernel
// Enforces the canonical zero-libc verification contract across selfhost-pure-gs/ without
// touching src/selfhost/sha256.gs:
//   - openat flags include O_NOFOLLOW (0400000 = 131072) and O_CLOEXEC (02000000 = 524288)
//   - environment empty (env -i PATH="")
//   - ELF64 static zero-libc (INTERP=0, DYN_SEC=0, NEEDED=0)
//   - SHA-256 digest length == 64 hex chars, match == 1
//   - file size within configured cap, ELOOP (-40) / missing / symlink fail-closed
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = openat flags missing O_NOFOLLOW or O_CLOEXEC or env not empty
//   2 = symlink/ELOOP (-40) or unreadable fd
//   3 = ELF64 non-static (INTERP!=0 || DYN_SEC!=0 || NEEDED!=0)
//   4 = SHA-256 digest invalid length or mismatch
//   5 = file size exceeds cap or negative
//  10..11 = internal selftest invariant failure

fn gs_ssv_flags_ok(o_flags:int, env_empty:int) -> int
  = (env_empty != 1 || ((o_flags / 131072) % 2 != 1) || ((o_flags / 524288) % 2 != 1)) ? 1 : 0;

fn gs_ssv_elf_ok(interp:int, dyn_sec:int, needed:int) -> int
  = (interp != 0 || dyn_sec != 0 || needed != 0) ? 3 : 0;

fn gs_ssv_sha_ok(sha_len:int, sha_match:int) -> int
  = (sha_len != 64 || sha_match != 1) ? 4 : 0;

fn gs_ssv_eval(
  o_flags:int,
  env_empty:int,
  fd_rc:int,
  file_len:int,
  file_cap:int,
  sha_len:int,
  sha_match:int,
  elf_bad:int
) -> int
  = (fd_rc < 0) ? 2 :
    ((file_len < 0 || file_len > file_cap) ? 5 :
    (gs_ssv_flags_ok(o_flags, env_empty) != 0 ? 1 :
    (elf_bad != 0 ? 3 :
    gs_ssv_sha_ok(sha_len, sha_match))));

fn gs_syscall_sha256_verify_eval(
  o_flags:int,
  env_empty:int,
  fd_rc:int,
  file_len:int,
  file_cap:int,
  sha_len:int,
  sha_match:int,
  elf_bad:int
) -> int
  ensures result == 0 || result == 1 || result == 2 || result == 3 || result == 4 || result == 5 || result == 10 || result == 11
  = (gs_ssv_eval(655360, 1, 3, 4096, 65536, 64, 1, 0) != 0 || gs_ssv_eval(0, 1, 3, 4096, 65536, 64, 1, 0) != 1 || gs_ssv_eval(655360, 0, 3, 4096, 65536, 64, 1, 0) != 1 || gs_ssv_eval(655360, 1, -40, 0, 65536, 64, 1, 0) != 2) ? 10 :
    ((gs_ssv_eval(655360, 1, 3, 4096, 65536, 64, 1, 1) != 3 || gs_ssv_eval(655360, 1, 3, 4096, 65536, 64, 0, 0) != 4 || gs_ssv_eval(655360, 1, 3, 65537, 65536, 64, 1, 0) != 5 || gs_ssv_elf_ok(0, 0, 0) != 0 || gs_ssv_elf_ok(1, 0, 0) != 3) ? 11 :
    gs_ssv_eval(o_flags, env_empty, fd_rc, file_len, file_cap, sha_len, sha_match, elf_bad));
