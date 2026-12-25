// Morphology is authored in GS and compiled through the existing record
// backend. This adapter contains only the host ABI, not language rules.
import {kernelHex} from "../scripts/legacy-archive/generated/native-search-kernel.mjs";
const stemModule=new WebAssembly.Module(Buffer.from(kernelHex,"hex"));
const stemMemory=new WebAssembly.Memory({initial:1});
const bind=memory=>new WebAssembly.Instance(stemModule,{env:{memory}}).exports;
const stemRun=bind(stemMemory),header=Number(stemRun.search_header());
function stemRegion(text,wholeText){
    if(!text)return text;
    const extent=text.length+header;
    const memory=extent<=16384?stemMemory:new WebAssembly.Memory({initial:Math.ceil(extent/16384)});
    const run=memory===stemMemory?stemRun:bind(memory);
    const units=new Uint32Array(memory.buffer,0,extent);
    units[0]=wholeText?0:text.length;units[1]=header;units[2]=text.length;units[3]=0;units[4]=0;
    for(let i=0;i<text.length;i++)units[header+i]=text.charCodeAt(i);
    (wholeText?run.search_stem_text:run.search_stem)(extent,0);
    const length=units[wholeText?4:0];
    if(length>text.length||(!wholeText&&length===0))throw Error("Invalid GS stem extent");
    let result="";
    for(let i=header;i<header+length;i+=8192)result+=String.fromCharCode(...units.subarray(i,Math.min(header+length,i+8192)));
    return result;
}
export function stemWord(token){return stemRegion(token,false);}
// Unicode case normalization remains a host primitive; token boundaries,
// morphology, and output compaction all execute in the GS-owned region.
export function stemText(text){return stemRegion(text.toLowerCase(),true);}


// The lexical profile keeps three logical columns over one source row.
// No stemmed document or text snapshot is stored in a second relation.
// This Unicode tokenizer uses the host Unicode database; the RU/EN
// stem profile deliberately preserves the product's ASCII/Cyrillic words.
const foldYo=text=>text.replace(/[ёЁ]/g,ch=>ch==="ё"?"е":"Е");
const wordPattern=/[a-zа-я0-9]+/g;
const latin=/\p{Script=Latin}/u,mark=/\p{M}/u,tokenChar=/[\p{L}\p{N}\p{Co}]/u;
export function lexicalTokens(text){
    const words=[];let word="",lastLatin=false;
    for(const c of text.toLowerCase()){
        if(tokenChar.test(c)){
            lastLatin=latin.test(c);
            word+=lastLatin?c.normalize("NFD").replace(/\p{M}/gu,""):c;
        }else if(mark.test(c)&&lastLatin){
            // Match decomposed Latin accents as the accent-free token.
        }else{
            if(word)words.push(word);
            word="";lastLatin=false;
        }
    }
    if(word)words.push(word);
    return words;
}
export function lexicalDocument(body,name){
    const columns=[lexicalTokens(foldYo(body)),lexicalTokens(stemText(body)),lexicalTokens(name)];
    return {columns,length:columns.reduce((sum,tokens)=>sum+tokens.length,0)};
}
export const lexicalKey=(column,word)=>JSON.stringify([column,word]);
export function lexicalKeys(document,coverage){
    const keys=new Set();
    for(const [column,words] of document.columns.entries())
        for(const word of new Set(words)){
            const key=lexicalKey(column,word);
            if(!coverage||coverage.has(key))keys.add(key);
        }
    return keys;
}
// Query text never becomes executable FTS syntax. Quoted phrases are
// literal surface-word sequences; other words search stem or filename.
// Retain repeated clauses because BM25 counts each query phrase.
export function lexicalQuery(raw){
    const clauses=[],phrases=[],quoted=/"([^"]+)"/g;
    const add=alternatives=>{
        const indexes=alternatives.filter(p=>p.words.length).map(p=>phrases.push(p)-1);
        if(indexes.length)clauses.push(indexes);
    };
    let end=0,unquoted="",match;
    while((match=quoted.exec(raw))){
        unquoted+=" "+raw.slice(end,match.index);end=quoted.lastIndex;
        const words=foldYo(match[1]).toLowerCase().match(wordPattern)??[];
        if(words.length)add([{column:0,words}]);
    }
    unquoted+=" "+raw.slice(end);
    for(const word of foldYo(unquoted).toLowerCase().match(wordPattern)??[])
        add([{column:1,words:[stemWord(word)]},{column:2,words:[word]}]);
    const keys=new Set(phrases.flatMap(p=>p.words.map(word=>lexicalKey(p.column,word))));
    return {clauses,phrases,keys};
}
export function lexicalFrequency(document,phrase){
    const tokens=document.columns[phrase.column],words=phrase.words;
    let count=0;
    for(let i=0;i+words.length<=tokens.length;i++){
        if(tokens[i]!==words[0])continue;
        let j=1;while(j<words.length&&tokens[i+j]===words[j])j++;
        if(j===words.length)count++;
    }
    return count;
}
export function lexicalFrequencies(document,query){
    return query.phrases.map(p=>lexicalFrequency(document,p));
}
export function lexicalAccepts(query,frequencies){
    return query.clauses.every(c=>c.some(i=>frequencies[i]>0));
}
export function lexicalWeights(count,frequencies){
    return frequencies.map(n=>{const idf=Math.log((count-n+0.5)/(n+0.5));return idf>0?idf:1e-6;});
}
export function lexicalRank(document,frequencies,weights,average){
    const scale=1.2*(0.25+0.75*(average>0?document.length/average:0));
    let score=0;
    for(let i=0;i<frequencies.length;i++){
        const f=frequencies[i];
        if(f)score+=weights[i]*((f*2.2)/(f+scale));
    }
    return score; // higher is better; SQLite FTS5 negates the same value
}
