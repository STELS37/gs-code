// Opt-in checked in-place byte-span editing for fully backed caller-owned memory.
import "std/slice.gs"

/// Validate representable positive-base buffer geometry and nonnegative edit inputs.
/// Return 0 for a valid initial length and edit position, -401 for invalid geometry,
/// or -402 for a length or position outside the supplied capacity/logical length.
/// Operation-specific removal and insertion bounds are checked separately; no memory access.
fn bslice_edit_shape_check_v1(buf:int,cap:int,len:int,off:int,count:int)->int =
  buf<=0 || cap<0 || len<0 || off<0 || count<0 ? -401 :
  cap>9223372036854775807-buf ? -401 :
  len>cap || off>len ? -402 : 0;

/// Delete a fully validated span in-place, returning the new logical length.
/// The caller provides all cap bytes; preserve bytes outside the written destination suffix.
/// Negative status means no writes, and zero count leaves the entire buffer unchanged.
/// Removed trailing storage is not cleared or otherwise interpreted.
effect(mmap) fn bslice_edit_delete_v1(buf:int,cap:int,len:int,off:int,count:int)->int =
  let rc=bslice_edit_shape_check_v1(buf,cap,len,off,count) in
  rc!=0 ? rc : count>len-off ? -402 :
  count==0 ? len :
  let moved=bslice_move_n(buf,off,buf,off+count,len-off-count) in
  len-count+(moved&0);

/// Insert count bytes (low eight bits of fill) at an exact logical position.
/// Validate capacity before moving the backed suffix; negative status means no writes.
/// Return the new logical length; zero count leaves the entire buffer unchanged.
/// All bytes outside [off,len+count) remain unchanged.
effect(mmap) fn bslice_edit_insert_fill_v1(buf:int,cap:int,len:int,off:int,count:int,fill:int)->int =
  let rc=bslice_edit_shape_check_v1(buf,cap,len,off,count) in
  rc!=0 ? rc : count>cap-len ? -402 :
  count==0 ? len :
  let moved=bslice_move_n(buf,off+count,buf,off,len-off) in
  let z=bslice_fill(buf+(moved&0),off,count,fill) in
  len+count+(z&0);
