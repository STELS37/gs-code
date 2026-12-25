// Generated from canonical GS physical IR. Regenerate from the GS source.
export const semanticHash="6ba0b4d11008a29aa9edee85a67fb240d7502cde31ea66aa428a6579a9cdc3b3";
export const parameterLimits=Object.freeze([524288,524288,2]);
export const wordCount=1048576;
export const wasmHex="0061736d0100000001090160047f7f7f7f017f020f0103656e76066d656d6f7279020000030201000707010372756e00000a47014501017f200341046a200141086c6a2002417c6c6a28020021042003200041086c6a200241046c6a2004360200200341046a200141086c6a2002417c6c6a200036020020010b";
export function executeBuffer(words,p0,p1,p2){
  const v0=words[1+(2)*p1+(-1)*p2];
  words[0+(2)*p0+(1)*p2]=v0;
  words[1+(2)*p1+(-1)*p2]=p0;
  return (p1)>>>0;
}
