// Compressed adjacency rows: offsets start at zero and delimit each
// vertex's ordered child references in one contiguous integer collection.
// A pure append recurrence is lowered to a private linear-time builder.

fn graph_offset_step(state:ints,degree:int,index:int) -> ints
  ensures ints_len(result) == ints_len(state)+1
  = ints_concat(state,ints(ints_get(state,index,0)+degree));

fn graph_offsets(degrees:ints) -> ints
  ensures ints_len(result) == ints_len(degrees)+1
  = fold(graph_offset_step,degrees,ints(0));

fn graph_reference_width(maximum:int) -> int
  ensures result == 1 || result == 2 || result == 4 || result == 8
  = maximum <= 255 ? 1 : maximum <= 65535 ? 2 :
    maximum <= 4294967295 ? 4 : 8;

fn graph_valid_reference(index:int,limit:int) -> bool
  ensures result == (index >= 0 && index < limit)
  = index >= 0 && index < limit;

fn graph_row_size(offsets:ints,node:int) -> int
  ensures result == (node >= 0 && node+1 < ints_len(offsets) ?
    ints_get(offsets,node+1,0)-ints_get(offsets,node,0) : 0)
  = node >= 0 && node+1 < ints_len(offsets) ?
    ints_get(offsets,node+1,0)-ints_get(offsets,node,0) : 0;

fn graph_child(offsets:ints,edges:ints,node:int,index:int) -> int

  ensures result == (node >= 0 && node+1 < ints_len(offsets) && index >= 0 &&
    index < ints_get(offsets,node+1,0)-ints_get(offsets,node,0) ?
    ints_get(edges,ints_get(offsets,node,0)+index,-1) : -1)
  = node >= 0 && node+1 < ints_len(offsets) && index >= 0 &&
    index < ints_get(offsets,node+1,0)-ints_get(offsets,node,0) ?
    ints_get(edges,ints_get(offsets,node,0)+index,-1) : -1;
