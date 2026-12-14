// Exact storage geometry, independent of machine address width.
// All intervals are half-open; a touching endpoint is not an overlap.
fn storage_disjoint(a:int,n:int,b:int,m:int) -> bool
  requires n > 0 && m > 0
  ensures result == (a+n <= b || b+m <= a)
  = a+n <= b || b+m <= a;

fn storage_fits(offset:int,length:int,capacity:int) -> bool
  ensures result == (offset >= 0 && length >= 0 && offset+length <= capacity)
  = offset >= 0 && length >= 0 && length <= capacity-offset;

fn storage_align(n:int,remainder:int,alignment:int) -> int
  requires n >= 0 && alignment > 0 && remainder >= 0 && remainder < alignment
  ensures result >= n && result < n+alignment
  = remainder == 0 ? n : n+alignment-remainder;

// A coordinate-compressed maximum-end tree, with leaf base B and span 2B.
// State[0] names the row being checked, state[span] is the first conflicting
// row plus one. Tree indices 1..span-1 hold live maximum end addresses.
// Commands: >=span selects a row, positive tree index recomputes/activates,
// -span-index expires a leaf, negative tree index checks a prefix subtree.
// Zero is a no-op. All reads use the previous immutable state.
fn storage_tree_step(s:ints,op:int,index:int,base:int,span:int,starts:ints,ends:ints) -> ints
  ensures ints_len(result) == ints_len(s)
  = ints_set(s,
      op >= span ? 0 :
      op > 0 ? op :
      op < -span ? -op-span :
      op < 0 ? span : -1,
      op >= span ? op-span :
      op > 0 ?
        (op >= base ? ints_get(ends,op-base,0) :
          (ints_get(s,2*op,0) >= ints_get(s,2*op+1,0) ?
            ints_get(s,2*op,0) : ints_get(s,2*op+1,0))) :
      op < -span ? 0 :
      op < 0 ?
        (ints_get(s,span,0) != 0 ? ints_get(s,span,0) :
          (ints_get(s,-op,0) > ints_get(starts,ints_get(s,0,0),0) ?
            ints_get(s,0,0)+1 : 0)) : 0);

fn storage_tree_apply(commands:ints,state:ints,base:int,span:int,starts:ints,ends:ints) -> ints
  ensures ints_len(result) == ints_len(state)
  = fold(storage_tree_step,commands,state,base,span,starts,ends);
