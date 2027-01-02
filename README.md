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
| proc | fpInp, fpOut, [opt], [opt.funGetWidth], [opt.funGetHeight], [opt.funGetSize], [opt.cropLeft], [opt.cropTop], [opt.cropWidth], [opt.cropHeight], [opt.density], [opt.background], [opt.returnBase64], [opt.debug], [opt.funLog] | 圖片處理 |
| convert | fpInp, fpOut, [opt] | 圖片轉換 |
| resize | fpInp, fpOut, [opt], [opt.funGetWidth], [opt.funGetHeight], [opt.funGetSize] | 圖片縮小 |
| crop | fpInp, left, top, width, height, fpOut, [opt] | 圖片裁切 |
| base64 | fpInp, ext, [opt] | 圖片轉Base64字串 |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-image-proc
```

#### Example for convert:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g_convert.mjs)]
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
                    compressionLevel: 5,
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
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g_resize.mjs)]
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
                    compressionLevel: 5,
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
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g_crop.mjs)]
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
                    compressionLevel: 5,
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
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-image-proc/blob/master/g_base64.mjs)]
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
                    compressionLevel: 5,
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
- 縮小之尺寸以 `opt.funGetWidth`、`opt.funGetHeight` 或 `opt.funGetSize` 給定,五個函數之 `opt` 鍵相同;各函數不採用之鍵(如 `convert` 之裁切四鍵)不讀取.
- 相對路徑之 `fpOut` 依呼叫當下之工作目錄,處理中(讀 metadata、回呼、編碼)切換工作目錄不影響寫到何處;`fpInp` 於呼叫當下讀入.
- 回呼所得之 `width`、`height` 為實際處理之圖之尺寸:向量圖已依 `opt.density`(預設 96)點陣化,照片已依 EXIF 方向轉正;輸出不帶方向資訊.
- `proc()` 同時給縮小回呼與裁切四鍵時,先縮小後裁切,裁切座標以縮小後之圖計;要先裁切者分兩次呼叫(先 `crop()`,再 `resize()`).
- 編碼選項(`quality`、`compressionLevel` 等)原樣轉傳 `sharp`,只取 `opt` 之自有且可列舉者;給 `force: false` 時 `sharp` 保留輸入圖片之格式,寫出之檔其實際格式可能與副檔名不同,data URL 之 MIME 則依實際格式.`opt.background` 只在實際輸出為 jpeg 時套用,保留為他種格式者透明處不變.
- 選項之值不合而被略過時沒有提示;給 `opt.debug: true` 即輸出警告,預設以 `console.warn`,另給 `opt.funLog` 者改交該函數.
- 失敗時一律 reject.讀寫檔之錯誤其訊息為固定詞彙,不含路徑;先看有無 `err.code`(系統錯誤碼),沒有者看 `err.message`:

| 情形 | `err.message` | `err.code` |
| --- | --- | --- |
| 輸入檔不存在或不是檔案 | `invalid fpInp: must be an existing file` | 無 |
| 輸入檔存在而讀取失敗(無權限、被占用等) | `failed to read fpInp: operation failed (code <代碼>)`,原錯誤在 `err.cause`(其訊息含路徑) | 如 `EACCES`、`EBUSY` |
| `fpOut` 之上層資料夾不存在,或更上層之某一段為檔案 | `invalid fpOut: must be in an existing folder` | `ENOENT` |
| `fpOut` 之上層為檔案 | 同上 | `ENOTDIR` |
| `fpOut` 為資料夾 | `invalid fpOut: must be a file or not exist` | `EISDIR` |
| `fpOut` 為無法解出所指之連結,或為特殊項目 | 同上 | `EINVAL` |
| `fpOut` 以分隔符結尾;Windows 上檔名含 `<>:"\|?*` 或控制字元 | `invalid fpOut: must be a file path` | 無 |
| Windows 上路徑含不帶副檔名之裝置名(如 `NUL/a.png` 之 `NUL`),或以點、空白結尾之名稱 | `invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space` | 無 |
| Windows 上資料夾名含 `<>:"\|?*` 或控制字元 | `invalid fpOut: must not contain a parent folder name with control characters or <>:"\|?*` | 無 |
| 路徑含 NUL 字元,或含不成對之代理碼元(lone surrogate) | `invalid fpOut: must not contain a NUL character`、`invalid fpOut: must not contain a lone surrogate` | 無 |
| 寫入或取代時失敗(磁碟滿、無權限、目標被開著等) | `failed to write fpOut: operation failed (code <代碼>)` | 如 `ENOSPC`、`EPERM` |

- 寫檔失敗而暫存檔也無法清除時,`err.numLeftover` 為留在輸出檔所在資料夾之暫存檔個數(檔名以 `.tmp` 結尾);都已清除者沒有此鍵.
- 輸出格式由副檔名決定,沒有副檔名或格式不支援者由 `sharp` 拒絕,先於寫檔之各項檢查;此類訊息由 `sharp` 提供.
- 有給回呼者,`opt` 之 `background` 與編碼選項於回呼完成後才讀取;執行中勿自他處改寫同一個 `opt`,各次呼叫請給各自之物件.

## Breaking changes

### After 1.0.97
- **`fpOut` that starts with two separators but names no share, on Windows** (such as `\\a.png`): it is now a file in the root folder of the current drive, as Node.js itself resolves it. Previously it was rejected with `invalid fpOut: must be a file path`. For a network location, give the host and the share (`\\host\share\a.png`).
- **Relative `fpOut` when the working directory was renamed or removed while the process was running** (Linux and macOS): it is now resolved against the folder the process is actually in. After a rename the image is written into the renamed folder; previously the call could reject with `invalid fpOut: must be in an existing folder`. After a removal the call rejects with `failed to write fpOut: operation failed (code ENOENT)`; previously the message could be `invalid fpOut: must be in an existing folder`. `err.code` is `ENOENT` in both cases.

### After 1.0.96
- **Relative `fpOut`**: it is now resolved against the working directory at the time of the call. Previously it was resolved when the image was written, after it had been processed, so calling `process.chdir()` while a call was pending wrote into the other directory and could overwrite a file of the same name there. Remove any code that relied on that.

### After 1.0.95
- **EXIF orientation**: an input image with an EXIF orientation (such as a photo taken with a phone held upright) is now rotated and mirrored to its upright position before anything else. Previously the orientation was dropped without being applied, so the output was displayed sideways or mirrored. The `width` and `height` given to the callbacks and the crop coordinates now refer to the upright image, and the `orientation` given to the callbacks is `1`. The output still carries no orientation. If you rotated such images yourself before or after calling, remove that step; if your crop coordinates were based on the stored image, base them on the upright image. Images without an orientation give the same output as before.
- **Size given to the callbacks for vector images** (svg): the `width` and `height` given to `funGetWidth`, `funGetHeight` and `funGetSize` are now the size of the image rendered with `opt.density` (96 by default), which is the size that is actually resized. Previously they were the size at 72 dpi, so `(mt) => mt.width / 2` gave 3/8 of the rendered width instead of half of it, and `(mt) => mt.width` cancelled `opt.density`. Remove any correction such as `mt.width * 96 / 72`. To keep the previous output size, multiply the returned value by `72 / density` (0.75 by default). Raster images are not affected. A `density` that `sharp` rejects now rejects before the callback is called.
- **`force: false` with a `.jpg` or `.jpeg` output**: when `sharp` keeps an input format other than jpeg, transparency is now kept and `opt.background` is not used. Previously the transparent areas were filled with `opt.background` although the output was not a jpeg. Omit `force: false` to get a jpeg with a filled background.
- **Input file that exists but cannot be read** (no permission, locked by another program): it now rejects with `failed to read fpInp: operation failed (code <code>)`, with the system error code in `err.code` and the original error in `err.cause`. Previously the Node.js error containing the path was passed through. Update any code that compares the message.
- **Leftover temporary file**: when writing fails and the temporary file cannot be removed either, the error now has `numLeftover`, the number of temporary files left in the folder of `fpOut`. It is absent when nothing is left.
- **Keys on `Object.prototype`**: enumerable keys added to `Object.prototype` (such as `quality` or `fit`) are no longer passed to `sharp` as options, so they no longer change the output.

### After 1.0.94
- **Writing the output file**: the image is first written completely to a temporary file in the same folder and then replaces `fpOut`. If writing fails, the call rejects and an existing `fpOut` keeps its previous content (previously it was overwritten in place and could be left truncated). As a result, on Windows a target that is kept open by another program can now reject with `code: 'EPERM'` instead of being overwritten (close it and call again); if the target has several hard links, only the given name gets the new image; permissions set on the previous file are not kept; and on Windows a path containing a device name without an extension (such as the folder `NUL` in `NUL/a.png`) or a name ending with a dot or a space is rejected, while a file name such as `NUL.png` is accepted. A symbolic link given as `fpOut` is still written through, and the parent folder must still exist.
- **Messages of write failures**: they are now fixed messages starting with `invalid fpOut: ` or `failed to write fpOut: `, listed in the table above. Previously they were Node.js messages containing the path. Not every failure has a code: check whether `err.code` exists first, and check the message when it does not.
- **Invalid input file**: a missing or invalid `fpInp` now rejects with `invalid fpInp: must be an existing file` (previously `fpInp[<path>] does not exist`). Update any code that compares the message. A symbolic link that points to a file is now accepted.
- **`background: null`** (jpg, jpeg) now means not given and uses `'#fff'` (previously it produced a black background). Pass `'#000'` for black.
- **Encoder options that are `undefined` or `null`** now mean not given and use the defaults of this package (previously they replaced them with the defaults of `sharp`, for example `quality` 80 instead of 100 for jpg and tiff, `compressionLevel` 6 instead of 9 for png, and lossy instead of lossless webp). Pass the value explicitly if you relied on the defaults of `sharp`.
- **Data URL MIME type**: it now follows the actual output format. `heif`, which is encoded with AV1, is declared as `image/avif` (previously `image/heif`), and with `force: false` the format kept by `sharp` is declared (previously the one of the requested extension). The image bytes are unchanged.
- **Reading `opt` in `convert()`, `resize()`, `crop()` and `base64()`**: these functions now read `opt` exactly like `proc()` instead of copying it first. Changes that a callback makes to `opt.background` or to an encoder option take effect, non-enumerable own properties are read for the options of this package (such as `density` and `background`; non-enumerable encoder options are not passed to `sharp`), and the options that a function does not use are not read at all. When callbacks are given, do not change the same `opt` elsewhere while a call is pending; pass a separate object to each call. Without callbacks all five functions, including `proc()`, read everything before returning the promise.
- **Options whose getter throws**: `density`, `background`, `returnBase64` and the callbacks are treated as not given, and an encoder option rejects with `invalid opt.<key>: must be a readable value` (previously the original error was passed through).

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
