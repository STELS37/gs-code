import "std/slice_edit.gs"

/// Independent opaque byte generator for the entire supplied capacity, including unused storage.
fn sde_value(i:int,seed:int)->int = (37*i+79*seed)%256;

/// Representative arbitrary signed fill values; the intended byte is always the low eight bits.
fn sde_fill_value(seed:int)->int =
  seed%8==0 ? -1 : seed%8==1 ? 0 : seed%8==2 ? 255 : seed%8==3 ? 256 :
  seed%8==4 ? -257 : seed%8==5 ? 9223372036854775807 :
  seed%8==6 ? 0-9223372036854775807-1 : seed*37;

/// Initialize actual and independent manual-composition buffers with identical opaque bytes.
effect(mmap) fn sde_fill_pair(p:int,i:int,seed:int)->int =
  let v=sde_value(i,seed) in
  let a=buf_set_byte(p,i,v) in let b=buf_set_byte(p+8192,i,v) in p+((a+b)&0);

/// Expected small/bounded operation result from independent scalar geometry.
fn sde_want(cap:int,len:int,off:int,count:int,mode:int)->int =
  off>len ? -402 :
  mode==0 ? (count>len-off ? -402 : len-count) :
  count>cap-len ? -402 : len+count;

/// Expected complete capacity byte after an edit, with no writes beyond the exact changed range.
fn sde_expected(i:int,geom:int,config:int,want:int)->int =
  let len=geom&65535 in let off=(geom>>16)&65535 in let count=(geom>>32)&65535 in
  let seed=config/2 in let mode=config%2 in
  want<0 ? sde_value(i,seed) :
  mode==0 ? (i>=off && i<want ? sde_value(i+count,seed) : sde_value(i,seed)) :
  i>=off && i<off+count ? (sde_fill_value(seed)&255) :
  i>=off+count && i<want ? sde_value(i-count,seed) : sde_value(i,seed);

/// Observe all bytes against the independent mapping and the valid old raw-helper composition.
effect(mmap) fn sde_check(ok:int,i:int,p:int,geom:int,cw:int)->int =
  ok!=1 ? 0 :
  let config=cw&65535 in let want=(cw>>16)-1024 in
  let v=sde_expected(i,geom,config,want) in
  buf_byte(p,i)==v && buf_byte(p+8192,i)==v ? 1 : 0;

/// Compose only existing raw helpers after independent valid geometry; never call raw on a reject.
effect(mmap) fn sde_manual(p:int,len:int,off:int,count:int,config:int,want:int)->int =
  want<0 || count==0 ? want :
  config%2==0 ?
    let z=bslice_move_n(p,off,p,off+count,len-off-count) in len-count+(z&0) :
    let m=bslice_move_n(p,off+count,p,off,len-off) in
    let z=bslice_fill(p+(m&0),off,count,sde_fill_value(config/2)) in len+count+(z&0);

/// Test one checked edit and exact old manual composition on two fully backed buffers.
effect(mmap) fn sde_case(p:int,cap:int,len:int,off:int,count:int,config:int)->bool =
  let a=buf_set_byte(p-1,0,77) in let b=buf_set_byte(p,cap,191) in
  let c=buf_set_byte(p+8191,0,53) in let d=buf_set_byte(p+8192,cap,123) in
  let q=iterate(sde_fill_pair,cap,p+((a+b+c+d)&0),config/2) in
  let mode=config%2 in let want=sde_want(cap,len,off,count,mode) in
  let geom=len|(off<<16)|(count<<32) in
  let got=mode==0 ? bslice_edit_delete_v1(q,cap,len,off,count) :
    bslice_edit_insert_fill_v1(q,cap,len,off,count,sde_fill_value(config/2)) in
  got==want && sde_manual(q+8192,len,off,count,config,want)==want &&
  iterate(sde_check,cap,1,q,geom,(config&65535)|((want+1024)<<16))==1 &&
  buf_byte(q-1,0)==77 && buf_byte(q,cap)==191 &&
  buf_byte(q+8191,0)==53 && buf_byte(q+8192,cap)==123;

/// Every logical length, edit position and count in a small capacity.
effect(mmap) fn sde_small_case(ok:int,i:int,p:int,cap:int)->int =
  ok!=1 ? 0 :
  let b=cap+2 in let len=i/(b*b) in let off=(i/b)%b in let count=i%b in
  let q=p+8+i%8 in
  sde_case(q,cap,len,off,count,2*(i%256)) &&
  sde_case(q,cap,len,off,count,2*(i%256)+1) ? 1 : 0;

/// All capacities 0..8, logical lengths 0..cap, positions/counts 0..cap+1, both edit directions.
effect(mmap) fn sde_small(ok:int,cap:int,p:int)->int =
  ok!=1 ? 0 : let b=cap+2 in iterate(sde_small_case,(cap+1)*b*b,1,p,cap);

/// Large boundary cases exercise overlap direction, short tails, zero, full capacity and rejects.
fn sde_large_len(k:int)->int =
  k<=1 ? 0 : k<=5 ? 4096 : k==6 || k==7 || k==10 || k==11 || k==15 ? 2048 :
  k==8 || k==9 ? 2047 : 4095;
/// Return the deterministic offset for one wide checked-edit fixture.
fn sde_large_off(k:int)->int =
  k==4 || k==5 ? 4096 : k==7 || k==11 ? 1024 : k==8 ? 1 : k==9 ? 7 :
  k==10 ? 8 : k==12 ? 4095 : k==13 ? 4094 : k==14 ? 2 : k==15 ? 100 : 0;
/// Return the deterministic edit length for one wide checked-edit fixture.
fn sde_large_count(k:int)->int =
  k==0 || k==2 || k==4 || k==15 ? 0 : k==1 || k==3 ? 4096 :
  k==6 ? 2048 : k==7 ? 1024 : k==9 ? 8 : k==10 ? 7 : k==11 ? 2049 :
  k==14 ? 2 : 1;

/// Sixteen large cases at all eight independent byte alignments, both edit directions.
effect(mmap) fn sde_large(ok:int,i:int,p:int)->int =
  ok!=1 ? 0 :
  let k=i/8 in let q=p+8+i%8 in let cap=k==15 ? 4095 : 4096 in
  sde_case(q,cap,sde_large_len(k),sde_large_off(k),sde_large_count(k),2*i) &&
  sde_case(q,cap,sde_large_len(k),sde_large_off(k),sde_large_count(k),2*i+1) ? 1 : 0;

/// Observe the original logical prefix after a successful insert-then-delete round trip.
effect(mmap) fn sde_raw_check(ok:int,i:int,p:int,seed:int)->int =
  ok==1 && buf_byte(p,i)==sde_value(i,seed) ? 1 : 0;

/// Eight insertion/deletion round-trip positions and counts at every alignment.
effect(mmap) fn sde_round(ok:int,i:int,p:int)->int =
  ok!=1 ? 0 :
  let k=i/8 in let q=p+8+i%8 in
  let off=k==0 ? 0 : k==1 ? 1 : k==2 ? 7 : k==3 ? 8 : k==4 ? 63 :
    k==5 ? 64 : k==6 ? 127 : 128 in
  let count=k==0 ? 0 : k==1 ? 1 : k==2 ? 7 : k==3 ? 8 : k==4 ? 9 :
    k==5 ? 16 : k==6 ? 64 : 128 in
  let a=buf_set_byte(q-1,0,77) in let b=buf_set_byte(q,256,191) in
  let z=iterate(sde_fill_pair,256,q+((a+b)&0),i) in
  bslice_edit_insert_fill_v1(z,256,128,off,count,sde_fill_value(i))==128+count &&
  bslice_edit_delete_v1(z,256,128+count,off,count)==128 &&
  iterate(sde_raw_check,128,1,z,i)==1 && buf_byte(z-1,0)==77 && buf_byte(z,256)==191 ? 1 : 0;

/// Reject malformed supplied scalars on a known backed buffer; no bytes may change.
/// code 0/1 selects delete/insert -401, code 2/3 selects delete/insert -402.
effect(mmap) fn sde_reject(p:int,cap:int,len:int,off:int,count:int,code:int)->bool =
  let a=buf_set_byte(p-1,0,77) in let b=buf_set_byte(p,128,191) in
  let q=iterate(sde_fill_pair,128,p+((a+b)&0),71) in
  let got=code%2==0 ? bslice_edit_delete_v1(q,cap,len,off,count) :
    bslice_edit_insert_fill_v1(q,cap,len,off,count,255) in
  got==(code<2 ? -401 : -402) &&
  iterate(sde_raw_check,128,1,q,71)==1 && buf_byte(q-1,0)==77 && buf_byte(q,128)==191;

/// Check both operations for a common invalid-geometry/range case.
effect(mmap) fn sde_both_reject(p:int,cap:int,len:int,off:int,count:int,code:int)->bool =
  sde_reject(p,cap,len,off,count,code) && sde_reject(p,cap,len,off,count,code+1);

/// Eleven common signed geometry/bounds cases per operation and two operation-specific rejects.
effect(mmap) fn sde_geometry(p:int)->bool =
  sde_both_reject(p,-1,0,0,0,0) && sde_both_reject(p,128,-1,0,0,0) &&
  sde_both_reject(p,128,128,-1,0,0) && sde_both_reject(p,128,128,0,-1,0) &&
  sde_both_reject(p,9223372036854775807,128,0,0,0) &&
  sde_both_reject(p,128,129,0,0,2) && sde_both_reject(p,128,128,129,0,2) &&
  sde_both_reject(p,128,9223372036854775807,0,0,2) &&
  sde_both_reject(p,128,128,9223372036854775807,0,2) &&
  sde_both_reject(p,128,128,0,9223372036854775807,2) &&
  sde_both_reject(p,0,0,1,0,2) &&
  sde_reject(p,128,64,63,2,2) && sde_reject(p,128,64,0,65,3);

/// Scalar geometry only; no dereference of hypothetical integer addresses.
fn sde_shape()->bool =
  bslice_edit_shape_check_v1(0,0,0,0,0)==-401 &&
  bslice_edit_shape_check_v1(-1,0,0,0,0)==-401 &&
  bslice_edit_shape_check_v1(1,-1,0,0,0)==-401 &&
  bslice_edit_shape_check_v1(1,1,-1,0,0)==-401 &&
  bslice_edit_shape_check_v1(1,1,0,-1,0)==-401 &&
  bslice_edit_shape_check_v1(1,1,0,0,-1)==-401 &&
  bslice_edit_shape_check_v1(1,9223372036854775807,0,0,0)==-401 &&
  bslice_edit_shape_check_v1(9223372036854775807,1,0,0,0)==-401 &&
  bslice_edit_shape_check_v1(9223372036854775807,0,0,0,0)==0 &&
  bslice_edit_shape_check_v1(1,9223372036854775806,9223372036854775806,9223372036854775806,0)==0 &&
  bslice_edit_shape_check_v1(1,0,1,0,0)==-402 &&
  bslice_edit_shape_check_v1(1,0,0,1,0)==-402 &&
  bslice_edit_shape_check_v1(1,4,4,4,9223372036854775807)==0 &&
  bslice_edit_shape_check_v1(1,0,0,0,0)==0;

/// Concrete local text example: abcXYZ -> abc__XYZ -> aXYZ, returned lengths and guards exact.
effect(mmap) fn sde_example(p:int)->bool =
  let a=buf_set_u64(p,0,99339781497441) in
  let b=buf_set_byte(p-1,0,77) in let c=buf_set_byte(p,16,191) in
  let q=p+((a+b+c)&0) in
  bslice_edit_insert_fill_v1(q,16,6,3,2,95)==8 &&
  buf_u64(q,0)==6510331902986248801 &&
  bslice_edit_delete_v1(q,16,8,1,4)==4 &&
  buf_byte(q,0)==97 && buf_byte(q,1)==88 && buf_byte(q,2)==89 && buf_byte(q,3)==90 &&
  buf_byte(q-1,0)==77 && buf_byte(q,16)==191;

/// Exact native proof over caller-owned synthetic buffers.
effect(mmap,exit) fn main()->int =
  let p=sys_mmap_rw(24576) in p<=0 ? sys_exit(99) :
  iterate(sde_small,9,1,p)!=1 ? sys_exit(91) :
  iterate(sde_large,128,1,p)!=1 ? sys_exit(92) :
  iterate(sde_round,64,1,p)!=1 ? sys_exit(93) :
  sde_geometry(p+8)==false ? sys_exit(94) :
  sde_shape()==false || bslice_edit_delete_v1(0,0,0,0,0)!=-401 ||
  bslice_edit_insert_fill_v1(0,0,0,0,0,0)!=-401 ? sys_exit(95) :
  sde_example(p+8)==false ? sys_exit(96) : sys_exit(0);
