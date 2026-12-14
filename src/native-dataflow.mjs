// Shared topological work queue for incrementally maintained semantic graphs.
// Enqueue only consumers of a changed value; each node runs at most once
// per atomic transaction, after every scheduled predecessor.
export function createDataflowQueue(rank){
  const heap=[],seen=new Set();
  return {
    add(item){
      if(seen.has(item))return;
      seen.add(item);
      let i=heap.length;heap.push(item);
      while(i){
        const parent=(i-1)>>1;
        if(rank.get(heap[parent])<=rank.get(item))break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=item;
    },
    pop(){
      const first=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1<heap.length){
          let j=i*2+1;
          if(j+1<heap.length&&rank.get(heap[j+1])<rank.get(heap[j]))j++;
          if(rank.get(last)<=rank.get(heap[j]))break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=last;
      }
      return first;
    },
    get size(){return heap.length;}
  };
}
