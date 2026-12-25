import std/smb2_hdr

// MS-SMB2 64-byte header positive + fail-closed command-range guard.
fn solve(cmd:int, avail:int) -> int =
  let pos = smb2_validate(smb2_magic(), smb2_hdr_len(), cmd, avail) in
  let neg = smb2_validate(smb2_magic(), smb2_hdr_len(), 99, avail) in
  (pos == 0 && neg == -3) ? (smb2_hdr_len() + cmd) : -1;
