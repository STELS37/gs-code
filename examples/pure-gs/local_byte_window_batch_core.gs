// Bounded ordered local byte windows; reuse the existing canonical argument/range contract.
import "examples/pure-gs/local_byte_window_core.gs"

// Caller-owned scratch: raw input [0,4097), 16 offset/length descriptors [4160,4416),
// disjoint output [8192,12288). No filesystem, normalization or persistent state.

/// Return the number of ordered offset/length pairs from an exact CLI argument count, or -1.
fn bwb_pair_count(argc:int)->int =
  argc<3 || argc>33 || (argc-1)%2!=0 ? -1 : (argc-1)/2;

/// Observe one validated descriptor; sum lengths without writing any output.
/// Range errors retain the first rejection; at most 16*4096 bytes can be summed.
effect(mmap) fn bwb_measure(total:int,i:int,p:int,n:int)->int =
  total<0 ? total :
  let row=p+4160+i*16 in let off=buf_u64(row,0) in let len=buf_u64(row,8) in
  let got=bw_range(n,off,len) in got<0 ? got : total+got;

/// Append one opaque raw byte within an already validated window and disjoint output prefix.
effect(mmap) fn bwb_copy_byte(out:int,i:int,p:int,off:int)->int =
  let v=buf_set_byte(p+8192,out,buf_byte(p,off+i)&255) in out+1+(v&0);

/// Append the already validated descriptor's exact raw bytes in original request order.
effect(mmap) fn bwb_copy_window(out:int,i:int,p:int)->int =
  let row=p+4160+i*16 in let off=buf_u64(row,0) in let len=buf_u64(row,8) in
  iterate(bwb_copy_byte,len,out,p,off);

/// Prepare ordered, concatenated windows; zero, repeated and overlapping slices are valid.
/// A fully backed caller supplies raw/descriptors/output. Validate every descriptor before
/// the bounded output total and before copying, leaving output unchanged on rejection.
/// Return output length, -4 range, -5 output limit, or -8 invalid internal geometry.
effect(mmap) fn bwb_prepare(p:int,n:int,count:int)->int =
  n<0 || n>4096 || count<1 || count>16 ? -8 :
  let total=iterate(bwb_measure,count,0,p,n) in
  total<0 ? total : total>4096 ? -5 :
  let done=iterate(bwb_copy_window,count,0,p) in done==total ? total : -8;
