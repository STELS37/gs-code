// std/smb2_hdr.gs — MS-SMB2 64-Byte Protocol Header Contract (Pure-GS)
// Validates magic==0xFE534D42 (4266872130), structure_size==64, command in 0..18, avail >= 64.

import std/hdr_status
fn smb2_hdr_len() -> int = 64;
fn smb2_magic() -> int = 4266872130;

fn smb2_validate(magic: int, struct_sz: int, cmd: int, avail: int) -> int =
  avail < smb2_hdr_len() ? gs_hdr_err4() :
  (magic != smb2_magic() ? gs_hdr_err1() :
  (struct_sz != smb2_hdr_len() ? gs_hdr_err2() :
  ((cmd < 0 || cmd > 18) ? gs_hdr_err3() : gs_hdr_ok())));
