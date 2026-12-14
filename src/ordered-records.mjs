// Stable merge of already sorted, immutable record runs. Retain only one
// cursor per run instead of constructing a second graph-wide lookup table.
export function mergeOrderedRecordRuns(runs,key,combine){
  const heap=[],result=[];
  const before=(a,b)=>a.key<b.key||a.key===b.key&&a.order<b.order;
  function siftDown(i){
    const value=heap[i];
    while(2*i+1<heap.length){
      let child=2*i+1;
      if(child+1<heap.length&&before(heap[child+1],heap[child]))child++;
      if(!before(heap[child],value))break;
      heap[i]=heap[child];i=child;
    }
    heap[i]=value;
  }
  for(let order=0;order<runs.length;order++){
    const run=runs[order];if(!run.length)continue;
    heap.push({run,index:0,order,key:key(run[0])});
  }
  for(let i=(heap.length>>>1)-1;i>=0;i--)siftDown(i);
  let lastKey;
  while(heap.length){
    const top=heap[0],current=top.run[top.index],currentKey=top.key;
    if(result.length&&lastKey===currentKey){
      if(!combine)throw new Error("Duplicate ordered record "+currentKey);
      result[result.length-1]=combine(result.at(-1),current);
    }else{
      result.push(current);lastKey=currentKey;
    }
    if(++top.index===top.run.length){
      const tail=heap.pop();
      if(!heap.length)break;
      heap[0]=tail;
    }else{
      top.key=key(top.run[top.index]);
      if(top.key<currentKey)throw new Error("Unordered record run");
    }
    siftDown(0);
  }
  return result;
}
