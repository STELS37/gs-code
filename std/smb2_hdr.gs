// std/smb2_hdr.gs — MS-SMB2 64-Byte Protocol Header Contract (Pure-GS)
// Validates magic==0xFE534D42 (4266872130), structure_size==64, command in 0..18, avail >= 64.

fn smb2_hdr_len() -> int = 64;
fn smb2_magic() -> int = 4266872130;
fn smb2_ok() -> int = 0;
fn smb2_err_magic() -> int = -1;
fn smb2_err_struct() -> int = -2;
fn smb2_err_cmd() -> int = -3;
fn smb2_err_len() -> int = -4;

fn smb2_validate(magic: int, struct_sz: int, cmd: int, avail: int) -> int =
  avail < smb2_hdr_len() ? smb2_err_len() :
  (magic != smb2_magic() ? smb2_err_magic() :
  (struct_sz != smb2_hdr_len() ? smb2_err_struct() :
  ((cmd < 0 || cmd > 18) ? smb2_err_cmd() : smb2_ok())));
