/// Exact packed SHA-256 search in a borrowed immutable record window.
/// Each request has eleven u32 lanes: eight key words in physical
/// little-endian order, lower/upper candidate ordinals, and result.
/// Result zero means absent; otherwise it is the physical row plus one.
/// All 256 key bits participate, including for a one-row candidate.
fn index_word_order(a:int,b:int)->int
  = a==b?0:
    let x=u32_or(u32_or(u32_shl(u32_and(a,255),24),u32_shl(u32_and(a,65280),8)),u32_or(u32_and(u32_shr(a,8),65280),u32_shr(a,24))) in
    let y=u32_or(u32_or(u32_shl(u32_and(b,255),24),u32_shl(u32_and(b,65280),8)),u32_or(u32_and(u32_shr(b,8),65280),u32_shr(b,24))) in
    x<y?-1:1;
/// Compare one key element between index row and request.
fn index_compare_step(state:int,rows:ints,requests:ints,at:int,query:int)->int
  = state!=0?state:index_word_order(ints_get(rows,at,0),ints_get(requests,query,0));
/// Compare full index row key against query request.
fn index_compare(rows:ints,requests:ints,at:int,query:int)->int
  = let s0=index_compare_step(0,rows,requests,at,query) in
    let s1=index_compare_step(s0,rows,requests,at+1,query+1) in
    let s2=index_compare_step(s1,rows,requests,at+2,query+2) in
    let s3=index_compare_step(s2,rows,requests,at+3,query+3) in
    let s4=index_compare_step(s3,rows,requests,at+4,query+4) in
    let s5=index_compare_step(s4,rows,requests,at+5,query+5) in
    let s6=index_compare_step(s5,rows,requests,at+6,query+6) in
    index_compare_step(s6,rows,requests,at+7,query+7);
/// Execute one binary-search bound step over index rows.
fn index_bound_step(state:int,i:int,rows:ints,requests:ints,ctx:int)->int
  = let sq=u32_and(ctx,262143) in
    let base=(ctx-sq)/262144 in
    let stride=u32_shr(sq,12) in
    let query=u32_and(sq,4095) in
    let lo=u32_shr(state,12) in
    let hi=u32_and(state,4095) in
    let mid=u32_shr(lo+hi,1) in
    state>=16777216 || lo>=hi?state:
      let cmp=index_compare(rows,requests,stride*(base+mid),query) in
      cmp==0?16777216+mid:cmp<0?(mid+1)*4096+hi:lo*4096+mid;
/// Return true if index row key equals query request key.
fn index_equal(rows:ints,requests:ints,at:int,query:int)->bool
  = ints_get(rows,at,0)==ints_get(requests,query,0) &&
    ints_get(rows,at+1,0)==ints_get(requests,query+1,0) &&
    ints_get(rows,at+2,0)==ints_get(requests,query+2,0) &&
    ints_get(rows,at+3,0)==ints_get(requests,query+3,0) &&
    ints_get(rows,at+4,0)==ints_get(requests,query+4,0) &&
    ints_get(rows,at+5,0)==ints_get(requests,query+5,0) &&
    ints_get(rows,at+6,0)==ints_get(requests,query+6,0) &&
    ints_get(rows,at+7,0)==ints_get(requests,query+7,0);
/// Binary lifting keeps a single exact lower-bound coordinate for large
/// intervals. It needs no packed pair or general integer division.
fn index_wide_step(at:int,i:int,rows:ints,requests:ints,ctx:int)->int
  = let sq=u32_and(ctx,262143) in
    let hi=(ctx-sq)/262144 in
    let stride=u32_shr(sq,12) in
    let query=u32_and(sq,4095) in
    let next=u32_add(at,u32_shr(67108864,i)) in
    next<=hi && index_compare(rows,requests,stride*(next-1),query)<0?next:at;
/// Binary-search sorted index rows within [lo, hi) for query.
fn index_lookup(rows:ints,requests:ints,stride:int,query:int,lo:int,hi:int)->int
  = lo<0 || lo>=hi || hi>119304647 || stride<9 || stride>41 || hi*stride>ints_len(rows)?0:
    hi==lo+1?(index_equal(rows,requests,stride*lo,query)?hi:0):
    hi-lo<=2048?
      let state=iterate(index_bound_step,12,hi-lo,rows,requests,lo*262144+stride*4096+query) in
      state>=16777216?lo+state-16777215:0:
    let at=iterate(index_wide_step,27,lo,rows,requests,hi*262144+stride*4096+query) in
    at<hi && index_equal(rows,requests,stride*at,query)?at+1:0;
/// Execute one lookup request in batch index search.
fn index_lookup_step(s:ints,i:int,rows:ints,stride:int)->ints
  = let query=i*11 in
    ints_set(s,query+10,index_lookup(rows,s,stride,query,ints_get(s,query+8,0),ints_get(s,query+9,0)));
/// Resolve a batch of index lookup requests.
fn index_lookup_batch(requests:ints,rows:ints,stride:int,count:int)->ints
  = count<0 || count>256 || count*11>ints_len(requests)?requests:
    iterate(index_lookup_step,count,requests,rows,stride);

/// A complete mapped index returns the original ordinal, not its sorted
/// physical row. This is the same key proof and immutable row layout.
fn index_original_ordinal(rows:ints,stride:int,found:int)->int
  = found==0?0:ints_get(rows,(found-1)*stride+8,0)+1;

/// A mapped exchange returns only the result lane. Compaction is forward:
/// output i never overlaps the key or bounds of a future request.
/// The first three words describe the existing checked byte-span ABI.
fn index_compact_step(s:ints,i:int,rows:ints,stride:int)->ints
  = let query=3+i*10 in
    let found=index_lookup(rows,s,stride,query,ints_get(s,query+8,0),ints_get(s,query+9,0)) in
    ints_set(s,3+i,index_original_ordinal(rows,stride,found));
/// Resolve batch index lookups returning compact ordinal indices.
fn index_lookup_ordinal_compact(requests:ints,rows:ints,stride:int,count:int)->ints
  = count<0 || count>65536 || 3+count*10>ints_len(requests)?requests:
    let out=iterate(index_compact_step,count,requests,rows,stride) in
    ints_set(ints_set(ints_set(out,0,1),1,12),2,count*4);
