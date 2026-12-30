// Exact storage geometry, independent of machine address width.
// All intervals are half-open; a touching endpoint is not an overlap.
/// Returns true if signed mathematical half-open ranges [a,a+n) and [b,b+m) are disjoint.
/// Positive lengths only; guard each endpoint addition because an endpoint above signed-i64 MAX
/// cannot be at or before a representable signed start. Touching endpoints are disjoint.
fn storage_disjoint(a:int,n:int,b:int,m:int) -> bool
  requires n > 0 && m > 0
  ensures result == ((a <= 9223372036854775807-n ? a+n <= b : false) ||
                     (b <= 9223372036854775807-m ? b+m <= a : false))
  = (a <= 9223372036854775807-n ? a+n <= b : false) ||
    (b <= 9223372036854775807-m ? b+m <= a : false);

/// Returns true iff nonnegative [offset, offset+length) fits within nonnegative capacity.
/// Arithmetic in both contract and body is guarded before subtraction; an empty interval at capacity fits.
fn storage_fits(offset:int,length:int,capacity:int) -> bool
  ensures result == (offset >= 0 && length >= 0 && capacity >= 0 && offset <= capacity && length <= capacity-offset)
  = offset >= 0 && length >= 0 && capacity >= 0 && offset <= capacity && length <= capacity-offset;

/// Rounds n up to the smallest value congruent to remainder modulo alignment.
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
/// Applies one interval tree command step to state s using packed context ctx.
fn storage_tree_step(s:ints,op:int,ctx:ints) -> ints
  ensures ints_len(result) == ints_len(s)
  = let base=ints_get(ctx,0,0),span=ints_get(ctx,1,0),nc=ints_get(ctx,2,0),ns=ints_get(ctx,3,0) in
    ints_set(s,
      op >= span ? 0 :
      op > 0 ? op :
      op < -span ? -op-span :
      op < 0 ? span : -1,
      op >= span ? op-span :
      op > 0 ?
        (op >= base ? ints_get(ctx,4+nc+ns+op-base,0) :
          (ints_get(s,2*op,0) >= ints_get(s,2*op+1,0) ?
            ints_get(s,2*op,0) : ints_get(s,2*op+1,0))) :
      op < -span ? 0 :
      op < 0 ?
        (ints_get(s,span,0) != 0 ? ints_get(s,span,0) :
          (ints_get(s,-op,0) > ints_get(ctx,4+nc+ints_get(s,0,0),0) ?
            ints_get(s,0,0)+1 : 0)) : 0);

/// Iteration wrapper applying command index from packed context ctx to state s.
fn storage_tree_apply_iter(s:ints,index:int,ctx:ints) -> ints
  ensures ints_len(result) == ints_len(s)
  = storage_tree_step(s,ints_get(ctx,4+index,0),ctx);

/// Applies a sequence of interval tree commands to state.
fn storage_tree_apply(commands:ints,state:ints,base:int,span:int,starts:ints,ends:ints) -> ints
  ensures ints_len(result) == ints_len(state)
  = let ctx=ints_concat(ints(base,span,ints_len(commands),ints_len(starts)),ints_concat(commands,ints_concat(starts,ends))) in
    iterate(storage_tree_apply_iter,ints_len(commands),state,ctx);

/// Applies interval tree commands starting from state with reversed args.
fn storage_tree_apply_r0(state:ints,commands:ints,base:int,span:int,starts:ints,ends:ints) -> ints
  ensures ints_len(result) == ints_len(state)
  = let ctx=ints_concat(ints(base,span,ints_len(commands),ints_len(starts)),ints_concat(commands,ints_concat(starts,ends))) in
    iterate(storage_tree_apply_iter,ints_len(commands),state,ctx);

// Ordered free-extent index. The host supplies comparison signs, subtree
// summaries and physical links; GS determines the search and repair rules.
/// Selects length order when sorting by size and nonzero, else address order.
fn storage_order(by_size:bool,length_order:int,address_order:int) -> int
  ensures result == (by_size && length_order != 0 ? length_order : address_order)
  = by_size && length_order != 0 ? length_order : address_order;

/// Picks the preferred fit slot among left, self, and right intervals.
fn storage_choice(left_fits:bool,self_fits:bool,right_fits:bool) -> int
  ensures result >= 0 && result <= 3
  ensures left_fits ? result == 1 : self_fits ? result == 2 : right_fits ? result == 3 : result == 0
  = left_fits ? 1 : self_fits ? 2 : right_fits ? 3 : 0;

// 0 unchanged; 1 right; 2 left-right; 3 left; 4 right-left.
// balance = left height - right height, child = heavy child's balance.
/// Selects the AVL tree rotation code for the given balance and child.
fn storage_rotation(balance:int,child:int) -> int
  ensures result >= 0 && result <= 4
  ensures balance >= -1 && balance <= 1 ? result == 0 : result != 0
  = balance > 1 ? (child < 0 ? 2 : 1) :
    balance < -1 ? (child > 0 ? 4 : 3) : 0;

// Select a maximum by comparison facts. This admits exact specialized
// tables for safe-integer host coordinates without repeated conversions.
/// Selects the winning summary slot among self, left, and right.
fn storage_summary_slot(self_ge_left:bool,self_ge_right:bool,left_ge_right:bool) -> int
  ensures result >= 0 && result <= 2
  ensures self_ge_left && self_ge_right ? result == 0 : left_ge_right ? result == 1 : result == 2
  = self_ge_left && self_ge_right ? 0 : left_ge_right ? 1 : 2;

// Exact partition law for a selected free extent.
/// Returns unused capacity remaining out of length.
fn storage_remaining(length:int,used:int) -> int
  requires used >= 0 && used <= length
  ensures result >= 0 && result+used == length
  = length-used;

// Local balance certificates. Mirroring the subtree order gives the
// corresponding left and right-left rotations. Heights are exact integers.
/// Verifies height balance invariants for a single AVL rotation.
fn storage_single_rotation_law(a:int,b:int,c:int) -> bool
  requires a >= 0 && b >= 0 && c >= 0
  requires a >= b && a-b <= 1 && a+1-c == 2
  ensures result
  = b-c <= 1 && c-b <= 1 &&
    a-(1+(b >= c ? b : c)) <= 1 &&
    (1+(b >= c ? b : c))-a <= 1;

/// Verifies height balance invariants for a double AVL rotation.
fn storage_double_rotation_law(a:int,b:int,c:int,d:int) -> bool
  requires a >= 0 && b >= 0 && c >= 0 && d >= 0
  requires b-c <= 1 && c-b <= 1
  requires (b >= c ? b : c)+1-a == 1
  requires (b >= c ? b : c)+2-d == 2
  ensures result
  = a-b <= 1 && b-a <= 1 && c-d <= 1 && d-c <= 1 &&
    (a >= b ? a : b) == (c >= d ? c : d);

// Numeric free-extent records store aligned address units, not host objects.
// Three coordinates, two interleaved uint32 links, and one byte of height.
/// Returns 4- or 8-byte coordinate width sufficient for maximum.
fn storage_coordinate_width(maximum:int) -> int
  requires maximum >= 0
  ensures result == 4 || result == 8
  ensures maximum <= 4294967295 ? result == 4 : result == 8
  = maximum <= 4294967295 ? 4 : 8;

/// Computes field offsets for packed storage tree records.
fn storage_record_layout(records:int,width:int) -> ints
  ensures result == ints(0,records*width,2*records*width,3*records*width,records*(3*width+8),records*(3*width+9))
  = ints(0,records*width,2*records*width,3*records*width,records*(3*width+8),records*(3*width+9));

/// Returns the child link array index for node and side.
fn storage_link_index(node:int,side:int,records:int) -> int
  requires node >= 0 && node < records && side >= 0 && side <= 1
  ensures result >= 0 && result < 2*records
  ensures result-2*node == side
  = 2*node+side;

// Every field in a structure-of-arrays record has a nonnegative slack
// to the exclusive end of the region. This identity factors the proof
// into three independently nonnegative quantities.
/// Returns trailing slack bytes between a field and record extent using geom=(step,offset,bytes).
fn storage_field_slack(records:int,index:int,extent:int,base:int,geom:ints) -> int
  requires records >= 1 && index >= 0 && index < records
  requires base >= 0 && ints_get(geom,0,0) >= 1 && ints_get(geom,1,0) >= 0 && ints_get(geom,2,0) >= 1
  requires base+ints_get(geom,0,0) <= extent && ints_get(geom,1,0)+ints_get(geom,2,0) <= ints_get(geom,0,0)
  ensures result >= 0
  ensures result == records*extent-(records*base+index*ints_get(geom,0,0)+ints_get(geom,1,0)+ints_get(geom,2,0))
  = let step=ints_get(geom,0,0),offset=ints_get(geom,1,0),bytes=ints_get(geom,2,0) in
    records*(extent-base-step)+(records-index-1)*step+(step-offset-bytes);

/// Computes the byte address of a field inside record index.
fn storage_field_address(records:int,index:int,base:int,step:int,offset:int)->int
  requires records >= 1 && index >= 0 && index < records
  requires base >= 0 && step >= 1 && offset >= 0
  ensures result >= 0
  ensures result == records*base+index*step+offset
  = records*base+index*step+offset;

// Each ordered event reads at most one version. The final read plus one
// is the exclusive lifetime endpoint; absent reads leave the seed intact.
/// Records 1-based last-use index for node in state.
fn storage_last_use_step(state:ints,node:int,index:int)->ints
  ensures ints_len(result)==ints_len(state)
  = ints_set(state,node,index+1);
/// Iteration wrapper recording the last read index for one node.
fn storage_last_use_iter(state:ints,index:int,reads:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = storage_last_use_step(state,ints_get(reads,index,0),index);
/// Computes last-use indices across the reads array.
fn storage_last_uses(reads:ints,state:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = iterate(storage_last_use_iter,ints_len(reads),state,reads);
/// Computes last-use indices with state as the first parameter.
fn storage_last_uses_r0(state:ints,reads:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = iterate(storage_last_use_iter,ints_len(reads),state,reads);

// Destructive transfer is permitted at the last read of a version.
// Any other reader must use its earlier immutable physical contents.
/// Returns true if last use immediately follows event.
fn storage_transfer(last:int,event:int)->bool
  ensures result == (last==event+1)
  = last==event+1;

// One external owner or one distinct live incoming edge changes the
// exact count by one. Zero is the unique retirement boundary.
/// Increments or decrements owners count based on acquire flag.
fn storage_owner_transition(owners:int,acquire:bool)->int
  ensures acquire ? result==owners+1 : result+1==owners
  = acquire ? owners+1 : owners-1;
/// Applies a non-negative ownership count transition step.
fn storage_owner_step(owners:int,acquire:bool)->int
  requires owners>=0 && (acquire || owners>0)
  ensures result>=0
  ensures acquire ? result==owners+1 : result+1==owners
  ensures (result==0)==(!acquire && owners==1)
  = storage_owner_transition(owners,acquire);

// Relocating an admitted extent preserves its exclusive address bound.
/// Returns remaining capacity slack after relocating a sub-range.
fn storage_relocated_slack(base:int,span:int,relative:int,width:int,capacity:int)->int
  requires base>=0 && span>=0 && relative>=0 && width>0
  requires relative+width<=span && base+span<=capacity
  ensures result>=0
  ensures result==capacity-(base+relative+width)
  = (capacity-base-span)+(span-relative-width);

// Equal-size tree scheduling: retain the parent for earlier children,
// transfer it to the last. The maximum-pressure child is last.
/// Computes the minimum height required above child branches.
fn storage_branch_requirement(largest:int,second:int)->int
  requires largest>=second && second>=0
  ensures result>=1 && result>=largest && result>=second+1
  ensures result==largest || result==second+1
  = largest>=second+1 ? largest : second+1;

// Sparse read edges carry the event clock explicitly; a node may have
// any number of predecessors. Last-use state is fixed-length.
/// Records the ending index of an edge use for node.
fn storage_edge_use_step(state:ints,node:int,index:int,ends:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = ints_set(state,node,ints_get(ends,index,0));
/// Iteration wrapper recording one edge use entry.
fn storage_edge_use_iter(state:ints,index:int,nodes:ints,ends:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = storage_edge_use_step(state,ints_get(nodes,index,0),index,ends);
/// Computes edge-use endpoints across nodes and ends arrays.
fn storage_edge_uses(nodes:ints,ends:ints,state:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = iterate(storage_edge_use_iter,ints_len(nodes),state,nodes,ends);
/// Computes edge-use endpoints with state as the first parameter.
fn storage_edge_uses_r0(state:ints,nodes:ints,ends:ints)->ints
  ensures ints_len(result)==ints_len(state)
  = iterate(storage_edge_use_iter,ints_len(nodes),state,nodes,ends);

// A version which is also read as an immutable capture cannot be
// transferred to the writable destination, even at its final event.
/// Returns true if a unique edge use immediately follows event.
fn storage_transfer_edges(last:int,event:int,occurrences:int)->bool
  ensures result == (last==event+1 && occurrences==1)
  = last==event+1 && occurrences==1;


// A counted independent indexed update visits exactly the intersection
// of its iteration domain and the fixed-length collection. Every valid
// index in this prefix is visited once; the rest retain their old value.
/// Clamps pointwise element count to [0, length].
fn storage_pointwise_extent(count:int,length:int)->int
  requires length>=0
  ensures result>=0 && result<=length
  ensures count<=0 ? result==0 : count<=length ? result==count : result==length
  = count<=0 ? 0 : count<=length ? count : length;


// Fusion visits the union of independently updated prefixes. Each
// stage still selects its own prefix; the final traversal is bounded
// by the common logical length.
/// Returns the clamped maximum extent of left and right intervals.
fn storage_pointwise_union(left:int,right:int,length:int)->int
  requires left>=0 && right>=0 && left<=length && right<=length
  ensures result>=left && result>=right && result<=length
  ensures result==left || result==right
  = left>=right ? left : right;


// A tile traverses a disjoint consecutive interval of the logical
// collection. Each output lane owns one disjoint pitch-sized extent.
/// Returns the number of elements remaining in a tile of size pitch.
fn storage_tile_count(length:int,start:int,pitch:int)->int
  requires length>=0 && start>=0 && start<=length && pitch>0
  ensures result>=0 && result<=pitch && start+result<=length
  ensures result==pitch || start+result==length
  = length-start<pitch ? length-start : pitch;

/// Computes the flattened index for lane and intra-tile offset.
fn storage_tile_index(lane:int,pitch:int,index:int)->int
  requires lane>=0 && pitch>0 && index>=0 && index<pitch
  ensures result>=lane*pitch && result<(lane+1)*pitch
  = lane*pitch+index;


// Persistent scalar state follows every planar output lane, and stays
// live across successive tiles of the same logical traversal.
/// Computes the stream slot offset across lanes and pitch.
fn storage_stream_slot(lanes:int,pitch:int,slots:int,index:int)->int
  requires lanes>=0 && pitch>0 && slots>0 && index>=0 && index<slots
  ensures result>=lanes*pitch && result<lanes*pitch+slots
  = lanes*pitch+index;
