// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="2504df13b6534870708e871dcb099a2e86cd20c233823b39a613f58bcc09cbdd";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function nativeSequenceValue(type,values){
  const immutable=Object.freeze(values);
  return type==="ints"?immutable:Object.freeze({[Symbol.for("gs-code/native-sequence-type")]:type,values:immutable});
}
function hostSequenceArgument(layout,value){
  if(!layout)return value;
  if(layout.cases){
    const entry=layout.cases.find(([tag])=>tag===value?.tag);
    if(!entry||!Object.hasOwn(value,"value"))throw new TypeError("Expected GS choice "+layout.type);
    return variant(layout.type,value.tag,hostSequenceArgument(entry[1],value.value));
  }
  if(layout.type){
    const branded=value?.[Symbol.for("gs-code/native-sequence-type")]===layout.type,items=branded?value.values:value;
    if(!Array.isArray(items)&&!(branded&&items&&typeof items[Symbol.iterator]==="function"))throw new TypeError("Expected GS sequence "+layout.type);
    return nativeSequenceValue(layout.type,Array.from(items,item=>hostSequenceArgument(layout.element,item)));
  }
  return Object.freeze({...value,...Object.fromEntries(layout.fields.map(([name,child])=>[name,hostSequenceArgument(child,value[name])]))});
}
function ints(...values){return Object.freeze(values);}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_len(values){return BigInt(values.length);}
function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
}
function seq(element,...values){return nativeSequenceValue(element==="int"?"ints":"seq("+element+")",values);}
function seq_get(value,index,fallback){
  return index>=0n&&index<BigInt(value.values.length)?value.values[Number(index)]:fallback;
}
function seq_len(value){return BigInt(value.values.length);}
function text_concat(a,b){return a+b;}
function text_len(value){return BigInt(value.length);}
function text_slice(value,from,to){
  const length=BigInt(value.length);
  const start=from<0n?0n:from>length?length:from;
  const end=to<0n?0n:to>length?length:to;
  return value.slice(Number(start),Number(end));
}
function u32_shr(a,b){return BigInt.asUintN(32,a)>>(b&31n);}
function f0(p0,p1,p2,p3){
  return ((((p1>=(0n))&&((p0+p1)<=p2))&&p3)?(p0+p1):p0);
}
function f1(p0,p1,p2,p3,p4){
  return (((ints_get(p0,((p1>=(32n))?(1n):(0n)),(0n))+u32_shr((2147483648n),((p1>=(32n))?(p1-(32n)):p1)))>((p1>=(32n))?(p4-ints_get(p0,(0n),(0n))):p4))?p0:ints_set(p0,((p1>=(32n))?(1n):(0n)),f0(ints_get(p0,((p1>=(32n))?(1n):(0n)),(0n)),u32_shr((2147483648n),((p1>=(32n))?(p1-(32n)):p1)),((p1>=(32n))?(p4-ints_get(p0,(0n),(0n))):p4),((p1>=(32n))?(text_slice(p2,((text_len(p2)-ints_get(p0,(1n),(0n)))-u32_shr((2147483648n),(p1-(32n)))),(text_len(p2)-ints_get(p0,(1n),(0n))))===text_slice(p3,((text_len(p3)-ints_get(p0,(1n),(0n)))-u32_shr((2147483648n),(p1-(32n)))),(text_len(p3)-ints_get(p0,(1n),(0n))))):(text_slice(p2,ints_get(p0,(0n),(0n)),(ints_get(p0,(0n),(0n))+u32_shr((2147483648n),p1)))===text_slice(p3,ints_get(p0,(0n),(0n)),(ints_get(p0,(0n),(0n))+u32_shr((2147483648n),p1))))))));
}
function f2(p0,p1){
  return iterate(f1,(64n),ints((0n),(0n)),p0,p1,((text_len(p0)<=text_len(p1))?text_len(p0):text_len(p1)));
}
function f3(p0,p1){
  return ((p1===(1n))?(0n):((p1===(0n))?p0:(((p0===(0n))&&(p1===(3n)))?(1n):(2n))));
}
function f4(p0,p1,p2,p3,p4){
  return text_concat(text_concat(p0,text_slice(p2,ints_get(p3,(((2n)*p1)-(1n)),(0n)),ints_get(p3,((2n)*p1),(0n)))),seq_get(p4,p1,""));
}
function f5(p0,p1,p2){
  return text_concat(iterate(f4,seq_len(p2),"",p0,p1,p2),text_slice(p0,ints_get(p1,(((2n)*seq_len(p2))-(1n)),(0n)),text_len(p0)));
}
function f6(p0,p1,p2,p3){
  return ((((p1>=(0n))&&((p0+p1)<p2))&&p3)?(p0+p1):p0);
}
function f7(p0,p1,p2,p3,p4){
  return f6(p0,u32_shr((2147483648n),p1),p3,(ints_get(p2,(((4n)*(p0+u32_shr((2147483648n),p1)))+(2n)),(0n))<=p4));
}
function f8(p0,p1,p2,p3){
  return ((p0<p3)?p1:((p0+p2)-p3));
}
function f9(p0,p1){
  return (((p0<(0n))||(p1<(0n)))?(0n):((p0>p1)?p1:p0));
}
function f10(p0,p1,p2,p3){
  return f9(((p0<(0n))?p2:f8(p2,ints_get(p1,((4n)*p0),(0n)),ints_get(p1,(((4n)*p0)+(1n)),(0n)),ints_get(p1,(((4n)*p0)+(3n)),(0n)))),p3);
}
function f11(p0,p1,p2,p3,p4,p5){
  return ((p1<(32n))?f7(p0,p1,p2,p3,p4):f10(p0,p2,p4,p5));
}
function f12(p0,p1,p2,p3){
  return iterate(f11,(33n),(-1n),p0,p1,p2,p3);
}
function f13(){
  return seq("text","ru","fn","функция","ru","int","целое","ru","bool","логическое","ru","text","текст","ru","true","истина","ru","false","ложь","ru","requires","требует","ru","ensures","гарантирует","ru","result","результат","ru","let","пусть","ru","in","в","ru","record","запись","ru","choice","выбор","ru","seq","последовательность","ru","ints","целые","zh","fn","函数","zh","int","整数","zh","bool","布尔","zh","text","文本","zh","true","真","zh","false","假","zh","requires","要求","zh","ensures","保证","zh","result","结果","zh","let","令","zh","in","于","zh","record","记录","zh","choice","选择","zh","seq","序列","zh","ints","整数列","zh-Hant","fn","函數","zh-Hant","int","整數","zh-Hant","bool","布林","zh-Hant","text","文字","zh-Hant","true","真","zh-Hant","false","假","zh-Hant","requires","要求","zh-Hant","ensures","保證","zh-Hant","result","結果","zh-Hant","let","令","zh-Hant","in","於","zh-Hant","record","記錄","zh-Hant","choice","選擇","zh-Hant","seq","序列","zh-Hant","ints","整數列","ja","fn","関数","ja","int","整数","ja","bool","真偽","ja","text","文字列","ja","true","真","ja","false","偽","ja","requires","前提","ja","ensures","保証","ja","result","結果","ja","let","束縛","ja","in","内","ja","record","記録","ja","choice","選択","ja","seq","列","ja","ints","整数列","ko","fn","함수","ko","int","정수","ko","bool","논리","ko","text","문자열","ko","true","참","ko","false","거짓","ko","requires","요구","ko","ensures","보장","ko","result","결과","ko","let","정의","ko","in","에서","ko","record","레코드","ko","choice","선택","ko","seq","수열","ko","ints","정수열","ar","fn","دالة","ar","int","صحيح","ar","bool","منطقي","ar","text","نص","ar","true","صواب","ar","false","خطأ","ar","requires","يتطلب","ar","ensures","يضمن","ar","result","نتيجة","ar","let","ليكن","ar","in","في","ar","record","سجل","ar","choice","اختيار","ar","seq","تسلسل","ar","ints","أعداد","hi","fn","फलन","hi","int","पूर्णांक","hi","bool","तार्किक","hi","text","पाठ","hi","true","सत्य","hi","false","असत्य","hi","requires","अपेक्षा","hi","ensures","गारंटी","hi","result","परिणाम","hi","let","मानो","hi","in","में","hi","record","अभिलेख","hi","choice","विकल्प","hi","seq","अनुक्रम","hi","ints","पूर्णांकसूची","he","fn","פונקציה","he","int","שלם","he","bool","בוליאני","he","text","טקסט","he","true","אמת","he","false","שקר","he","requires","דורש","he","ensures","מבטיח","he","result","תוצאה","he","let","יהי","he","in","בתוך","he","record","רשומה","he","choice","בחירה","he","seq","רצף","he","ints","שלמים");
}
function f14(p0,p1,p2){
  return ((p0>=(0n))?p0:((ints_get(p2,p1,(0n))!==(0n))?p1:p0));
}
function f15(p0){
  return ((p0<(0n))?(0n):p0);
}
function f16(p0){
  return f15(iterate(f14,ints_len(p0),(-1n),p0));
}
function f17(p0,p1,p2){
  return ((p0&&(!p1))&&(!p2));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["source_view_anchor_advance",f0],["source_view_anchor_step",f1],["source_view_unchanged",f2],["source_view_scope_stage",f3],["source_view_splice_step",(p0,p1,p2,p3,p4)=>f4(p0,p1,p2,p3,hostSequenceArgument({"type":"seq(text)","element":null},p4))],["source_view_splice",(p0,p1,p2)=>f5(p0,p1,hostSequenceArgument({"type":"seq(text)","element":null},p2))],["source_view_offset_advance",f6],["source_view_offset_step",f7],["source_view_offset_position",f8],["source_view_offset_clamp",f9],["source_view_offset_finish",f10],["source_view_offset_walk",f11],["source_view_original_offset",f12],["source_view_builtin_vocabulary",f13],["source_view_preference_step",f14],["source_view_preference_finish",f15],["source_view_preference",f16],["source_view_overlay_conflict",f17]])));
