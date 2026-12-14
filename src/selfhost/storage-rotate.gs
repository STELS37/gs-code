// Both AVL rotations share one physical word operation. The two links
// of each record are contiguous. side=1 rotates left; side=0 rotates right.
// The admitted extent is the target board's mapped data SRAM.
cell links: exclusive = 536870912 count 1048576;
physical storage_rotate(node:index(524288),pivot:index(524288),side:index(2))->word32
  load middle=links(2*pivot+1-side);
  store links(2*node+side)=middle;
  store links(2*pivot+1-side)=node;
  return pivot;
