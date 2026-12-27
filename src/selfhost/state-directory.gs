/// Exact mathematical directory geometry. The host supplies content
/// fingerprints and traverses physical references; the semantic decisions
/// have one source in GS, independent of disk format and machine width.
fn state_chunk_stride(n:int)->int
  requires n>=0 && n<=4294967295
  ensures result>=1 && n<=32*result
  ensures result==1 || n>result
  = n<=32 ? 1 :
    n<=1024 ? 32 :
    n<=32768 ? 1024 :
    n<=1048576 ? 32768 :
    n<=33554432 ? 1048576 :
    n<=1073741824 ? 33554432 : 1073741824;

/// Return word stride required for state directory ordinal table.
fn state_ordinal_stride(n:int)->int
  requires n>=0 && n<=4294967295
  ensures result>=1024 && n<=32*result
  ensures result==1024 || n>result
  = n<=32768 ? 1024 :
    n<=1048576 ? 32768 :
    n<=33554432 ? 1048576 :
    n<=1073741824 ? 33554432 : 1073741824;

/// 0 continue, 1 examine the content fingerprint, 2 cut unconditionally.
fn state_anchor_policy(n:int)->int
  ensures result>=0 && result<=2
  ensures n<256 ? result==0 : n<1024 ? result==1 : result==2
  = n<256 ? 0 : n<1024 ? 1 : 2;

/// The host supplies the exact midpoint and comparison against the
/// cumulative end. Both branches preserve nonempty progress toward
/// the first end greater than the requested ordinal.
fn state_rank_lo(lo:int,mid:int,hi:int,skip:bool)->int
  requires lo>=0 && lo<=mid && mid<hi
  ensures result>=lo && result<=hi
  ensures skip ? result==mid+1 : result==lo
  = skip ? mid+1 : lo;
/// Update upper search bound for state directory rank lookup.
fn state_rank_hi(lo:int,mid:int,hi:int,skip:bool)->int
  requires lo>=0 && lo<=mid && mid<hi
  ensures result>=lo && result<=hi
  ensures skip ? result==hi : result==mid
  = skip ? hi : mid;

/// The greatest admissible history floor cannot pass a live reader's
/// earliest observed revision. A previously published floor never moves
/// backwards. Exact coordinates are independent of host integer width.
fn state_retention_floor(floor:int,requested:int,head:int,oldest:int)->int
  requires floor>=0 && floor<=oldest && oldest<=head && requested>=0
  ensures result>=floor && result<=oldest && result<=head
  ensures requested<=floor ? result==floor : result<=requested
  ensures requested>floor && requested<=oldest ? result==requested : true
  ensures requested>oldest ? result==oldest : true
  = requested<=floor ? floor : requested<=oldest ? requested : oldest;
