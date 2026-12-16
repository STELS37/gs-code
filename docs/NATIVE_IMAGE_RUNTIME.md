# GS-owned image runtime

`stdlib/png-decode.gs` and `stdlib/raster-image.gs` implement image decoding and image operations in GS. The same registered source closure is projected into portable WebAssembly kernels and standalone Linux x86-64 executables. The image algorithms do not call a host PNG package, `node:zlib`, a browser canvas, or an external image process.

The current build and application integration still use the existing bootstrap toolchain. The standalone ELF programs execute without Node.js, Python, libc, a dynamic linker, or an interpreter. The portable adapters perform allocation, byte transport, and result ownership; they are not second implementations of the pixel algorithms. This is an image-runtime component, not a claim that the complete GS toolchain or a production application has finished self-hosting.

## Source ownership and composition

| Capability | Canonical source | Dependency |
| --- | --- | --- |
| PNG framing, filters, palettes, transparency, Adam7 | `src/stdlib/png-decode.gs` | `stdlib/compression.gs` |
| Crop, orientation, resampling, composition | `src/stdlib/raster-image.gs` | `selfhost/raster-pixels.gs` |
| PNG encoding | `src/stdlib/png.gs` | The shared compression/checksum primitives |
| Avatar application policy | `examples/native-image/avatar.gs` | `stdlib/raster-image.gs` |

`png-decode-targets.mjs` and `raster-image-targets.mjs` declare the source closure, physical domains, and generated outputs. They are registered in the existing selfhost module and bootstrap catalogs. Consumers use `readSelfhostSource` rather than maintaining another concatenated copy of a library.

The image projections use the record backend's existing precise-domain analysis. The bootstrap descriptor forwards it through `recordPreciseDomains`. Other targets retain their previous default. This preserves checked 64-bit arithmetic for exact alpha-weighted interpolation without weakening overflow checks.

## PNG decoding

The decoder reconstructs all 15 legal static PNG color/depth combinations: grayscale at 1/2/4/8/16 bits, indexed images at 1/2/4/8 bits, and RGB, grayscale-alpha, or RGBA at 8/16 bits. It handles all five scanline filters, packed samples, PLTE, tRNS, and Adam7, including empty passes in small images.

Chunk framing, order, CRC, compressed-stream termination, Adler checksum, palette indices, and exact reconstructed scanline length are checked. Consecutive IDAT chunks can split the zlib stream anywhere, including its header or trailer. Transparent 16-bit samples are compared at their original precision before conversion. The result is straight-alpha RGBA8 or little-endian RGBA16. Conversion from 16 to 8 bits uses nearest scaling, not a high-byte truncation.

The output represents PNG channel samples. Color-profile/gamma transformation and animation playback are separate capabilities; this decoder reconstructs the static/default image. Framing inspection validates chunks and their CRCs but does not claim that the compressed pixel stream is valid.

### GS entry points

```gs
pngd_inspect(s:ints,b:ints,n:int)->ints
pngd_extract(s:ints,b:ints,n:int)->ints
pngd_plan(s:ints,meta:ints,outputDepth:int)->ints
pngd_expand(s:ints,meta:ints,scan:ints,n:int,outputDepth:int)->ints
pngd_expand_at(s:ints,meta:ints,scan:ints,start:int,n:int,outputDepth:int)->ints
pngd_finish(s:ints,meta:ints,inflated:ints,outputDepth:int)->ints
```

Each returned region preserves the caller arena's length. Byte storage uses packed little-endian u32 words. The first 320 words are metadata and palette space; payloads begin at byte 1280.

| Word | Meaning |
| --- | --- |
| 0 | Status: 1 complete, 2 malformed, 3 capacity, 4 geometry, 5 truncated, 6 unknown critical feature |
| 1, 2 | Output byte offset and output byte count |
| 3, 4 | Width and height |
| 5, 6, 7 | Bit depth, color type, interlace method |
| 21 | Consumed PNG bytes after framing |
| 28 | Total compressed IDAT byte count |
| 64..319 | Packed RGBA palette |

Errors publish a zero-length output rather than a partially successful image. `pngd_inspect` needs only the 320-word metadata region and does not retain IDAT data. `pngd_extract` additionally needs `ceil(compressedBytes/4)` words.

`pngd_plan` computes resource requirements in GS, not separately in each transport:

| Plan word | Meaning |
| --- | --- |
| 32 | Compressed bytes |
| 33 | Filtered scanline bytes |
| 34 | Output pixel bytes |
| 35 | Decompressor arena words, including its 2048-word workspace |
| 36 | Reconstruction arena words, including metadata and two scratch rows |
| 37 | Maximum source scanline bytes |
| 38, 39 | Original source depth and color type |

The reconstruction arena holds the final pixels plus two scanlines, not another full-frame copy. `pngd_finish` consumes the canonical `compression_inflate` arena directly at its byte offset 8192. It checks that the entire concatenated IDAT stream was consumed: a valid zlib prefix followed by extra data is not accepted as a complete PNG.

### Portable integration

```js
import {inspectNativeRasterPNG, decodeNativeRasterPNG}
  from './src/native-raster-png-decode.mjs';

const metadata = inspectNativeRasterPNG(pngBytes);
const image = decodeNativeRasterPNG(pngBytes, {outputDepth: 8});
// image: {width, height, depth, channels: 4, rgba, source}
```

`rgba` owns its bytes and cannot be changed by later decoding calls. Byte-array offsets are preserved. The adapter does not retain an operation's private arena after copying the output, while the compiled module is reusable. Callers can pass `maximumMemoryBytes` to fit their own resource budget; the default corresponds to the physical 32-bit address space. WebAssembly allocations are page-granular. `NativePNGDecodeError` provides the failed stage and GS status.

## Image operations

The image library accepts straight-alpha RGBA8. Its 32-word output header is followed by packed pixel words. Header words 0..6 contain status, byte offset 128, byte count, width, height, depth 8, and color type 6. A successful arena needs `32 + width*height` words.

```gs
image_resize(s:ints,pixels:ints,sw:int,sh:int,tw:int,th:int,
             orientation:int,filter:int)->ints
image_transform_values(s:ints,pixels:ints,sw:int,sh:int,base:int,
                       cx:int,cy:int,cw:int,ch:int,orientation:int,
                       tw:int,th:int,filter:int)->ints
image_transform(s:ints,pixels:ints,c:ints)->ints
image_composite(s:ints,front:ints,back:ints,sw:int,sh:int,dw:int,dh:int,
                left:int,top:int,opacity:int)->ints
```

The scalar entry points let GS applications express policies directly, without asking a host to construct a descriptor. All transform entry points converge on the same validation and reconstruction implementation.

The descriptor form is useful for generic transports. Its 11 words contain source width, source height, source base word, crop x, crop y, crop width, crop height, orientation, target width, target height, and sampling filter. Cropping precedes orientation, which precedes resizing.

Orientations 1..8 are identity, horizontal reflection, 180-degree rotation, vertical reflection, transpose, clockwise quarter-turn, transverse reflection, and counterclockwise quarter-turn. Filter 0 is nearest-neighbor using pixel centers. Filter 1 is bilinear interpolation with 16 fractional coordinate bits and alpha-weighted channel sums. Channels are rounded once after interpolation; there is no lossy intermediate 8-bit premultiplication. Fully transparent interpolated pixels have zero RGB; nearest-neighbor preserves the original bytes, including invisible RGB.

Composition performs exact straight-alpha source-over with an extra opacity factor 0..255. Negative placement is clipped against the destination. The foreground and background remain unchanged. Zero foreground coverage preserves the destination bytes exactly.

```js
import {transformNativeRasterImage, compositeNativeRasterImages}
  from './src/native-raster-image.mjs';
import {encodeNativeRasterPNG} from './src/native-raster-png.mjs';

const thumbnail = transformNativeRasterImage(image, {
  crop: {x: 10, y: 8, width: 120, height: 90},
  orientation: 6, width: 60, height: 80, filter: 'bilinear'
});
const composed = compositeNativeRasterImages(background, thumbnail, {
  left: 12, top: 16, opacity: 224
});
const png = encodeNativeRasterPNG(composed.width, composed.height, composed.rgba);
```

## An application written in GS

`examples/native-image/avatar.gs` implements centered square cropping, orientation, and resampling. The crop policy is ordinary GS code, not part of a host image package:

```gs
fn avatar(out:ints,pixels:ints,width:int,height:int,size:int,orientation:int)->ints
  ensures ints_len(result)==ints_len(out)
  = let side=width<height?width:height in
    let x=u32_shr(width-side,1) in let y=u32_shr(height-side,1) in
    image_transform_values(out,pixels,width,height,0,x,y,side,side,
                           orientation,size,size,1);
```

The test suite resolves this application's registered source dependencies, builds it through the existing `native-linux` CLI, checks it with `native-linux-check`, and executes all eight orientations with an empty PATH. The compiler bootstrap runs in Node during this build; the resulting avatar executable does not.

## Standalone ELF interface

Generated native entries are `native-png-inspect-linux.elf`, `native-png-extract-linux.elf`, `native-png-plan-linux.elf`, `native-png-finish-linux.elf`, `native-image-transform-linux.elf`, `native-image-resize-linux.elf`, and `native-image-composite-linux.elf`. Each has a sibling independently decoded manifest receipt.

The existing region ABI supplies an owned word capacity, borrowed word counts, then scalar arguments as little-endian 64-bit values, followed by the packed borrowed regions in parameter order. These targets zero-initialize the owned region, so the caller does not send that region's initial bytes. PNG inspection/extraction/planning return the entire metadata arena. PNG finish and image operations emit only the successful pixel span. Their native output-span failure produces no pixel bytes and exit status 3.

A minimal native resize call needs no image implementation in the caller:

```python
import struct, subprocess
pixels = bytes([255, 0, 0, 255, 0, 0, 255, 255])
# Owned words, source words, sw, sh, tw, th, orientation, bilinear.
request = struct.pack('<8q', 35, 2, 2, 1, 3, 1, 1, 1) + pixels
result = subprocess.run(['src/generated/native-image-resize-linux.elf'],
                        input=request, capture_output=True, check=True,
                        env={'PATH': ''})
assert result.stdout == bytes([255,0,0,255,128,0,128,255,0,0,255,255])
```

Python in this example only transports bytes. The same frame can be sent by a GS process, another language, or an operating-system integration.

## Reproduction and validation

```sh
node --test test/native-png-decode.test.mjs test/native-raster-image.test.mjs
```

The tests independently regenerate every image target from its source descriptor and compare complete output bytes. They verify executable manifests, reject altered machine code, exercise typed-array offsets and memory budgets, and compare logical GS, WebAssembly, standalone ELF, and independent arithmetic oracles. PNG fixtures cover every color/depth pair and both interlace modes; Pillow is used as an optional independent development oracle when installed. It is not a runtime dependency.

Individual targets use the existing bootstrap command:

```sh
node scripts/bootstrap-native.mjs --build --target generated/native-png-decode.mjs
node scripts/bootstrap-native.mjs --check --target generated/native-png-decode.mjs
node scripts/bootstrap-native.mjs --build --target generated/native-raster-image.mjs
node scripts/bootstrap-native.mjs --check --target generated/native-raster-image.mjs
```

Pass the corresponding ELF and receipt targets to the same command when refreshing all projections. Shared dependency changes, including compression, change the semantic identity of the complete source closure even when an individual image entry's machine instructions remain unchanged. Rebuild the associated receipts and run the reproducibility checks together.

The proven public postconditions establish caller-region length preservation. Image correctness is additionally supported by differential, malformed-input, and cross-backend tests; those postconditions are not a proof of the entire PNG specification or a guarantee about every application using the library.

Specification references: W3C PNG Third Edition (chunk ordering, sample representation, filtering, and Adam7); RFC 1950 and RFC 1951 (zlib and DEFLATE).
