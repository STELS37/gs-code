/// A page contains an ordered scalar lane, optionally interleaved with
/// another record lane. Return the insertion rank (lower or upper bound).
/// The physical index page has at most 128 cells. Its search state stores
/// two eight-bit ordinals, not approximations of mathematical keys.
fn ordered_page_step(state:int,i:int,values:ints,needle:int,layout:int)->int
  = let up=u32_and(u32_shr(state,16),1) in
    let lo=u32_and(u32_shr(state,8),255) in
    let hi=u32_and(state,255) in
    let start=u32_and(layout,65535) in
    let stride=u32_shr(layout,16) in
    let mid=u32_shr(lo+hi,1) in
    lo>=hi?state:
      let v=ints_get(values,start+stride*mid,0) in
      (v<needle || (up!=0 && v==needle))?up*65536+(mid+1)*256+hi:up*65536+lo*256+mid;
/// Binary-search ordered page slice for lower or upper bound of needle.
fn ordered_page_bound(values:ints,needle:int,start:int,stride:int,n:int,upper:bool)->int
  = u32_and(u32_shr(iterate(ordered_page_step,8,(upper?65536:0)+n,values,needle,start+stride*65536),8),255);
