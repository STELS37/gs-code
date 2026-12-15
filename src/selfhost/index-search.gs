// Exact packed SHA-256 search in a borrowed immutable record window.
// Each request has eleven u32 lanes: eight key words in physical
// little-endian order, lower/upper candidate ordinals, and result.
// Result zero means absent; otherwise it is the physical row plus one.
// All 256 key bits participate, including for a one-row candidate.
fn index_word_order(a:int,b:int)->int
  = a==b?0:
    let x=u32_or(u32_or(u32_shl(u32_and(a,255),24),u32_shl(u32_and(a,65280),8)),u32_or(u32_and(u32_shr(a,8),65280),u32_shr(a,24))) in
    let y=u32_or(u32_or(u32_shl(u32_and(b,255),24),u32_shl(u32_and(b,65280),8)),u32_or(u32_and(u32_shr(b,8),65280),u32_shr(b,24))) in
    x<y?-1:1;
fn index_compare_step(state:int,i:int,rows:ints,requests:ints,at:int,query:int)->int
  = state!=0?state:index_word_order(ints_get(rows,at+i,0),ints_get(requests,query+i,0));
fn index_compare(rows:ints,requests:ints,at:int,query:int)->int
  = iterate(index_compare_step,8,0,rows,requests,at,query);
fn index_bound_step(state:int,i:int,rows:ints,requests:ints,stride:int,query:int)->int
  = let lo=u32_shr(state,12) in
    let hi=u32_and(state,4095) in
    let mid=u32_shr(lo+hi,1) in
    state>=16777216 || lo>=hi?state:
      let cmp=index_compare(rows,requests,stride*mid,query) in
      cmp==0?16777216+mid:cmp<0?(mid+1)*4096+hi:lo*4096+mid;
fn index_equal(rows:ints,requests:ints,at:int,query:int)->bool
  = ints_get(rows,at,0)==ints_get(requests,query,0) &&
    ints_get(rows,at+1,0)==ints_get(requests,query+1,0) &&
    ints_get(rows,at+2,0)==ints_get(requests,query+2,0) &&
    ints_get(rows,at+3,0)==ints_get(requests,query+3,0) &&
    ints_get(rows,at+4,0)==ints_get(requests,query+4,0) &&
    ints_get(rows,at+5,0)==ints_get(requests,query+5,0) &&
    ints_get(rows,at+6,0)==ints_get(requests,query+6,0) &&
    ints_get(rows,at+7,0)==ints_get(requests,query+7,0);
fn index_lookup(rows:ints,requests:ints,stride:int,query:int,lo:int,hi:int)->int
  = lo<0 || lo>hi || hi>2048 || stride<9 || stride>41 || hi*stride>ints_len(rows)?0:
    hi==lo+1?(index_equal(rows,requests,stride*lo,query)?hi:0):
    let state=iterate(index_bound_step,12,lo*4096+hi,rows,requests,stride,query) in
    state>=16777216?state-16777215:0;
fn index_lookup_step(s:ints,i:int,rows:ints,stride:int)->ints
  = let query=i*11 in
    ints_set(s,query+10,index_lookup(rows,s,stride,query,ints_get(s,query+8,0),ints_get(s,query+9,0)));
fn index_lookup_batch(requests:ints,rows:ints,stride:int,count:int)->ints
  = count<0 || count>256 || count*11>ints_len(requests)?requests:
    iterate(index_lookup_step,count,requests,rows,stride);
