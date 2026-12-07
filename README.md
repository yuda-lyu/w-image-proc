# w-image-proc
A tool for image.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-image-proc.svg?style=flat)](https://npmjs.org/package/w-image-proc) 
[![license](https://img.shields.io/npm/l/w-image-proc.svg?style=flat)](https://npmjs.org/package/w-image-proc) 
[![npm download](https://img.shields.io/npm/dt/w-image-proc.svg)](https://npmjs.org/package/w-image-proc) 
[![npm download](https://img.shields.io/npm/dm/w-image-proc.svg)](https://npmjs.org/package/w-image-proc) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-image-proc.svg)](https://www.jsdelivr.com/package/npm/w-image-proc)

## 定位
圖片之轉檔、縮小、裁切與轉Base64工具

## 何時用 / 不適用
- 適用:在 Node 端把圖片轉為 png、jpg、webp、avif、gif、tiff(含 svg 轉點陣圖)
- 適用:依原圖尺寸計算寬高做縮小,或依座標裁切
- 適用:把圖片轉為 Base64 字串嵌入 HTML
- 不適用:瀏覽器端(依賴原生模組 `sharp`)
- 不適用:放大圖片(只縮不放)
- 不適用:把 HTML 畫面轉成圖片請用 `w-html2png`
- 不適用:自行以 Canvas 繪圖請用 `w-canvas`,影音轉換請用 `w-ffmpeg`

## API 一覽
<!-- wpt:api:start files=proc.mjs,convert.mjs,resize.mjs,crop.mjs,base64.mjs -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| proc | fpInp, fpOut, [opt], [opt.funGetWidth], [opt.funGetHeight], [opt.funGetSize], [opt.cropLeft], [opt.cropTop], [opt.cropWidth], [opt.cropHeight], [opt.density], [opt.returnBase64] | 圖片處理 |
| convert | fpInp, fpOut, [opt] | 圖片轉換 |
| resize | fpInp, width, height, fpOut, [opt] | 圖片縮小 |
| crop | fpInp, left, top, width, height, fpOut, [opt] | 圖片裁切 |
| base64 | fpInp, ext, [opt] | 圖片轉Base64字串 |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-image-proc
```

#### Example for convert:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g.convert.mjs)]
```alias
import _ from 'lodash-es'
import w from 'wsemi'
import wi from './src/WImageProc.mjs'

let test = async () => {

    let pre = ''
    let key = 'convert'

    let ts = []
    _.each(['png', 'svg'], (extIn) => {
        _.each([
            {
                ext: 'jpg',
            },
            {
                ext: 'webp',
            },
            {
                ext: 'png',
                opt: {
                    compressionLevely: 5,
                },
            },
        ], (o) => {
            ts.push({
                in: {
                    ext: extIn,
                },
                out: {
                    ...o,
                },
            })
        })
    })

    await w.pmSeries(ts, async (t) => {
        // console.log('t', t)
        let fpIn = `./test/cocktail.${t.in.ext}`
        let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
        let opt = {
            ..._.get(t, 'out.opt', {}),
        }
        let r = await wi.convert(fpIn, fpOut, opt)
        console.log(t, r)
    })

}
await test()
    .catch((err) => {
        console.log(err)
    })
```

#### Example for resize:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g.resize.mjs)]
```alias
import _ from 'lodash-es'
import w from 'wsemi'
import wi from './src/WImageProc.mjs'

let test = async () => {

    let pre = ''
    let key = 'resize'

    let ts = []
    _.each(['png', 'svg'], (extIn) => {
        _.each([
            {
                ext: 'jpg',
            },
            {
                ext: 'webp',
            },
            {
                ext: 'png',
                opt: {
                    compressionLevely: 5,
                },
            },
        ], (o) => {
            ts.push({
                in: {
                    ext: extIn,
                },
                out: {
                    ...o,
                },
            })
        })
    })

    await w.pmSeries(ts, async (t) => {
        // console.log('t', t)
        let fpIn = `./test/cocktail.${t.in.ext}`
        let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
        let opt = {
            ..._.get(t, 'out.opt', {}),
            funGetWidth: (mt) => {
                // console.log('mt', mt)
                return mt.width / 2
            }
        }
        let r = await wi.resize(fpIn, fpOut, opt)
        console.log(t, r)
    })

}
await test()
    .catch((err) => {
        console.log(err)
    })
```

#### Example for crop:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g.crop.mjs)]
```alias
import _ from 'lodash-es'
import w from 'wsemi'
import wi from './src/WImageProc.mjs'

let test = async () => {

    let pre = ''
    let key = 'crop'

    let ts = []
    _.each(['png', 'svg'], (extIn) => {
        _.each([
            {
                ext: 'jpg',
            },
            {
                ext: 'webp',
            },
            {
                ext: 'png',
                opt: {
                    compressionLevely: 5,
                },
            },
        ], (o) => {
            ts.push({
                in: {
                    ext: extIn,
                },
                out: {
                    ...o,
                },
            })
        })
    })

    await w.pmSeries(ts, async (t) => {
        // console.log('t', t)
        let fpIn = `./test/cocktail.${t.in.ext}`
        let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
        let opt = {
            ..._.get(t, 'out.opt', {}),
        }
        let left = 100
        let top = 100
        let width = 400
        let height = 400
        let r = await wi.crop(fpIn, left, top, width, height, fpOut, opt)
        console.log(t, r)
    })

}
await test()
    .catch((err) => {
        console.log(err)
    })
```

#### Example for base64:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g.base64.mjs)]
```alias
import fs from 'fs'
import _ from 'lodash-es'
import w from 'wsemi'
import wi from './src/WImageProc.mjs'

let test = async () => {

    let pre = ''
    let key = 'base64'

    let ts = []
    _.each(['png', 'svg'], (extIn) => {
        _.each([
            {
                ext: 'jpg',
            },
            {
                ext: 'webp',
            },
            {
                ext: 'png',
                opt: {
                    compressionLevely: 5,
                },
            },
        ], (o) => {
            ts.push({
                in: {
                    ext: extIn,
                },
                out: {
                    ...o,
                },
            })
        })
    })

    await w.pmSeries(ts, async (t) => {
        // console.log('t', t)
        let fpIn = `./test/cocktail.${t.in.ext}`
        let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].base64` //html
        let ext = t.out.ext
        let opt = {
            ..._.get(t, 'out.opt', {}),
        }
        let b64 = await wi.base64(fpIn, ext, opt)
        // b64 = `
        //     <img src="${b64}">
        // `
        fs.writeFileSync(fpOut, b64, 'utf8')
        console.log(t.in.ext, t.out.ext, 'ok')
    })

}
await test()
    .catch((err) => {
        console.log(err)
    })
```

## 用法
範例取自 `g_convert.mjs`、`g_resize.mjs`、`g_crop.mjs`、`g_base64.mjs` 之同類呼叫(精簡)。
```alias
import wi from 'w-image-proc'

//./in.png為任一來源圖片
await wi.convert('./in.png', './out.webp')
await wi.resize('./in.png', './small.jpg', { funGetWidth: (mt) => mt.width / 2 })
await wi.crop('./in.png', 0, 0, 100, 100, './crop.png')
let b64 = await wi.base64('./in.png', 'jpg')
console.log(b64.slice(0, 30))
// => data:image/jpeg;base64,/9j/... (前30個字元)
```

## Breaking changes

### After 1.0.74
- **Data URL MIME type**: `base64()` (and `proc()` with `returnBase64`) now declares `image/avif` for `avif`, `image/tiff` for `tif`/`tiff`, and `image/jpeg` for `jpe` (previously `application/octet-stream`). The image bytes are unchanged.
- **Callback return values**: the values returned by `funGetWidth`, `funGetHeight` and `funGetSize` must be positive numbers or decimal numeric strings (rounded to integers). Anything else rejects with `invalid ret for funGetWidth: must be a positive number`, `invalid ret for funGetHeight: must be a positive number`, `invalid ret.width for funGetSize: must be a positive number` or `invalid ret.height for funGetSize: must be a positive number`. Strings such as `'0x10'` and `'0b101'`, and boxed numbers returned by `funGetWidth`/`funGetHeight` (`new Number(5)`), are no longer accepted. A positive value whose rounded integer is outside 1 to 100000000 rejects with `invalid <name>: must be a number that rounds to an integer from 1 to 100000000`.
- **`density`**: only finite numbers and decimal numeric strings are accepted. Other values, including `'0x10'`, `'Infinity'`, `Infinity` and underflowing strings such as `'1e-400'`, are treated as not given and `density` falls back to 96.
- **Crop options of `proc()`**: a `cropLeft`/`cropTop`/`cropWidth`/`cropHeight` that is given but is not a finite number or decimal numeric string now rejects with `invalid opt.cropLeft: must be a valid number` (and likewise for the others), before the input file is read. `null` and `undefined` mean not given. Give all four or none: giving only some of them rejects with `invalid opt.<key>: must be a valid number when any crop option is given`, naming the first missing one.
- **`crop()` arguments**: `left`, `top`, `width` and `height` must be finite numbers or decimal numeric strings, otherwise it rejects with `invalid left: must be a valid number` (and likewise for `top`, `width`, `height`). After rounding, `left` and `top` must be from 0 to 100000000, and `width` and `height` from 1 to 100000000, otherwise it rejects with `invalid width: must be a number that rounds to an integer from 1 to 100000000` (and likewise). Previously a non-numeric value wrote the uncropped image, and `'0x10'` was read as 16.
- **`opt` of `proc()`, `convert()`, `resize()`, `crop()` and `base64()`**: `opt` must be a plain object, `undefined` or `null`. Anything else (class instances, arrays, `Map`, strings, revoked proxies, ...) rejects with `invalid opt: must be a readable object`. Only own properties are read. With `opt.debug: true` a value that is ignored prints a warning (once per key per process).
- **Output formats**: `bmp` is no longer listed as supported (it always failed); it now rejects with sharp's unsupported format error. `heif` now works and is encoded with AV1 (previously it always failed). `heic` (HEVC) is not supported and rejects.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-image-proc/global.html).
