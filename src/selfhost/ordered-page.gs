/// A page contains an ordered scalar lane, optionally interleaved with
/// another record lane. Return the insertion rank (lower or upper bound).
/// The physical index page has at most 128 cells. Its search state stores
/// two eight-bit ordinals, not approximations of mathematical keys.
fn ordered_page_step(state:int,i:int,values:ints,needle:int,start:int,stride:int,upper:bool)->int
  = let lo=u32_and(u32_shr(state,8),255) in
    let hi=u32_and(state,255) in
    let mid=u32_shr(lo+hi,1) in
    lo>=hi?state:
      let v=ints_get(values,start+stride*mid,0) in
      (v<needle || (upper && v==needle))?(mid+1)*256+hi:lo*256+mid;
/// Binary-search ordered page slice for lower or upper bound of needle.
fn ordered_page_bound(values:ints,needle:int,start:int,stride:int,n:int,upper:bool)->int
  = u32_and(u32_shr(iterate(ordered_page_step,8,n,values,needle,start,stride,upper),8),255);
