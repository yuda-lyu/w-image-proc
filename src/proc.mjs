import fs from 'fs'
import get from 'lodash-es/get.js'
import toLower from 'lodash-es/toLower.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import cint from 'wsemi/src/cint.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import haskey from 'wsemi/src/haskey.mjs'
import getFileNameExt from 'wsemi/src/getFileNameExt.mjs'
import fsIsFile from 'wsemi/src/fsIsFile.mjs'
import sharp from 'sharp'
import buf2b64 from './buf2b64.mjs'
import toPx from './toPx.mjs'
import chkOpt from './chkOpt.mjs'


//回呼回值轉像素整數: 須為大於0之有效數字(含十進位數字字串), 四捨五入後須在1~100000000
let toPxRet = (v, name) => toPx(v, name, 'a positive number', 1, { gt: 0 })


/**
 * 圖片處理
 *
 * opt須為一般物件(undefined、null視為未給)，非一般物件或不可讀即reject(invalid opt: must be a readable object)；只讀其自有屬性。
 * 某鍵之值非預期時視為未給，改用預設(opt.debug為true時以警告提示)；裁切四鍵除外，給了而無效，或給了任一鍵而四鍵未齊，即reject。
 * 數值類(裁切值、density、回呼回值)只收有效數字或十進位數字字串，不收'0x10'、'Infinity'、NaN、布林等。
 * 回呼回值非正數，或四捨五入後不在1~100000000時，reject固定訊息(invalid ret...: must be ...)。
 * 輸出格式依fpOut之副檔名，不支援之格式(例如bmp、heic)由sharp拒絕；heif以AV1編碼。
 *
 * @param {String} fpInp 輸入來源圖片位置字串
 * @param {String} fpOut 輸入目標圖片位置字串
 * @param {Object} [opt={}] 輸入設定物件，含各種類編碼設定，預設{}
 * @param {Function} [opt.funGetWidth=null] 輸入指定圖片寬度函數，函數輸入會提供圖片metadata物件，須回傳(或resolve)正數，四捨五入為整數，預設null
 * @param {Function} [opt.funGetHeight=null] 輸入指定圖片高度函數，函數輸入會提供圖片metadata物件，須回傳(或resolve)正數，四捨五入為整數，預設null
 * @param {Function} [opt.funGetSize=null] 輸入指定圖片寬高度函數，函數輸入會提供圖片metadata物件，須回傳(或resolve)含width與height正數之物件，四捨五入為整數，預設null
 * @param {Integer} [opt.cropLeft=null] 輸入裁切左邊座標整數，單位px，四個裁切值須全給或全不給，給了而非有效數字即reject，預設null
 * @param {Integer} [opt.cropTop=null] 輸入裁切上邊座標整數，單位px，同上，預設null
 * @param {Integer} [opt.cropWidth=null] 輸入裁切圖寬整數，單位px，同上，預設null
 * @param {Integer} [opt.cropHeight=null] 輸入裁切圖高整數，單位px，同上，預設null
 * @param {Integer} [opt.density=96] 輸入DPI整數，主要用於向量圖轉點陣圖，非有效數字視為未給，小數四捨五入，預設96
 * @param {Boolean} [opt.returnBase64=false] 輸入是否回傳Base64字串布林值，預設false
 * @return {Promise} 回傳Promise，resolve當returnBase64=false時回傳成功訊息，當returnBase64=true時回傳Base64字串，reject回傳錯誤訊息
 * @example
 *
 * 詳見convert、resize、crop、base64範例
 *
 */
let proc = async (fpInp, fpOut, opt = {}) => {
    //注意sharp不能使用toFile須改使用fs讀寫buf, 否則會容易鎖死檔案

    //check opt
    chkOpt(opt)

    //check
    if (!fsIsFile(fpInp)) {
        throw new Error(`fpInp[${fpInp}] does not exist`)
    }

    //rd, 只讀一般物件之自有屬性, 非預期之輸入視為未給而改用預設
    let rd = getOptReader('w-image-proc proc', opt)

    //funGetWidth, funGetHeight, funGetSize
    let funGetWidth = rd('funGetWidth', null, isfun, 'a function', 'null')
    let funGetHeight = rd('funGetHeight', null, isfun, 'a function', 'null')
    let funGetSize = rd('funGetSize', null, isfun, 'a function', 'null')

    //cropLeft, cropTop, cropWidth, cropHeight, 決定輸出內容故給了而無效即拒絕(先於讀檔)
    let cropLeft = rd.strict('cropLeft', null, isenum, 'a valid number')
    let cropTop = rd.strict('cropTop', null, isenum, 'a valid number')
    let cropWidth = rd.strict('cropWidth', null, isenum, 'a valid number')
    let cropHeight = rd.strict('cropHeight', null, isenum, 'a valid number')

    //四鍵決定裁切範圍, 給了任一鍵而四鍵未齊即拒絕
    let crops = [['cropLeft', cropLeft], ['cropTop', cropTop], ['cropWidth', cropWidth], ['cropHeight', cropHeight]]
    if (crops.some(([, v]) => v !== null)) {
        let miss = crops.find(([, v]) => v === null)
        if (miss) {
            throw new Error(`invalid opt.${miss[0]}: must be a valid number when any crop option is given`)
        }
    }

    //density, 96dpi與瀏覽器比例一致
    let density = cint(rd('density', 96, isenum, 'a valid number', '96'))

    //returnBase64
    let returnBase64 = rd('returnBase64', false, isbol, 'a boolean', 'false')

    //background, jpg之透明底色, 於編碼時才讀(呼叫端回呼中改寫者仍生效), 未給時為'#fff', 其餘原樣交給sharp
    let getBackground = () => {
        let b = rd.read('background')
        return b === undefined ? '#fff' : b
    }

    //extOut
    let extOut = getFileNameExt(fpOut)
    extOut = toLower(extOut)
    // console.log('extOut', extOut)

    //bufIn
    let bufIn = fs.readFileSync(fpInp)

    //width, height
    let width = null
    let height = null
    if (isfun(funGetSize) || isfun(funGetWidth) || isfun(funGetHeight)) {

        //meta
        let meta = await sharp(bufIn).metadata() //metadata()讀取後內部stream會被消耗, 不能再用於resize

        if (isfun(funGetSize)) {

            //funGetSize
            let s = funGetSize(cloneDeep(meta))
            if (ispm(s)) {
                s = await s
            }

            //check
            width = toPxRet(get(s, 'width'), 'ret.width for funGetSize')
            height = toPxRet(get(s, 'height'), 'ret.height for funGetSize')

        }
        else if (isfun(funGetWidth)) {

            //funGetWidth
            let v = funGetWidth(cloneDeep(meta))
            if (ispm(v)) {
                v = await v
            }

            //check
            width = toPxRet(v, 'ret for funGetWidth')

        }
        else if (isfun(funGetHeight)) {

            //funGetHeight
            let v = funGetHeight(cloneDeep(meta))
            if (ispm(v)) {
                v = await v
            }

            //check
            height = toPxRet(v, 'ret for funGetHeight')

        }
    }

    //img
    let img = await sharp(bufIn, { density })
    let bProcWidth = isenum(width)
    let bProcHeight = isenum(height)
    let bProcCrop = isenum(cropLeft) && isenum(cropTop) && isenum(cropWidth) && isenum(cropHeight)
    if (bProcWidth && bProcHeight) {

        //resize
        img = img.resize({
            width,
            height,
            withoutEnlargement: true, //拒絕放大圖片
        })

    }
    else if (bProcWidth && !bProcHeight) {

        //resize
        img = img.resize({
            width, //等比例縮放
            withoutEnlargement: true, //拒絕放大圖片
        })

    }
    else if (!bProcWidth && bProcHeight) {

        //resize
        img = img.resize({
            height, //等比例縮放
            withoutEnlargement: true, //拒絕放大圖片
        })

    }
    if (bProcCrop) {

        //cint
        cropLeft = cint(cropLeft)
        cropTop = cint(cropTop)
        cropWidth = cint(cropWidth)
        cropHeight = cint(cropHeight)

        //extract
        img = img.extract({
            left: cropLeft,
            top: cropTop,
            width: cropWidth,
            height: cropHeight,
        })

    }

    //kpFormat
    let kpFormat = {
        png: () => img.png({
            compressionLevel: 9, // 範圍 0–9
            adaptiveFiltering: false,
            palette: false, // 是否使用 palette（會變成8-bit）
            quality: 100, // palette=true 才有用
            colors: 256, // palette=true 才有用
            ...opt,
        }),
        jpg: () => img.flatten({ background: getBackground() }).jpeg({
            quality: 100, // 1–100
            progressive: false,
            chromaSubsampling: '4:2:0',
            optimiseCoding: true, // 有助於壓縮
            mozjpeg: false,
            overshootDeringing: false,
            ...opt,
        }),
        jpeg: () => img.flatten({ background: getBackground() }).jpeg({
            quality: 100, // 1–100
            progressive: false,
            chromaSubsampling: '4:2:0',
            optimiseCoding: true, // 有助於壓縮
            mozjpeg: false,
            overshootDeringing: false,
            ...opt,
        }),
        webp: () => img.webp({
            quality: 100,
            alphaQuality: 100, // 透明通道品質
            lossless: true, // 無損支援透明
            ...opt,
        }),
        avif: () => img.avif({
            quality: 50, // 1–100
            lossless: false,
            speed: 5, // 0–9 (0 最慢最好)
            chromaSubsampling: '4:2:0',
            ...opt,
        }),
        heif: () => img.heif({
            ...opt,
            compression: rd.read('compression') ?? 'av1', // sharp之必要選項, 未給(undefined、null)取av1(預建libvips只能編出av1)
        }),
        gif: () => img.gif({
            effort: 7, // 1–10 (壓縮努力程度)
            interlace: false,
            ...opt,
        }),
        tiff: () => img.tiff({
            quality: 100,
            compression: 'jpeg', // 預設是 JPEG 壓縮的 TIFF
            predictor: 'horizontal',
            pyramid: false,
            tile: false,
            ...opt,
        }),
    }

    //toFormat
    if (haskey(kpFormat, extOut)) {
        img = kpFormat[extOut]()
    }
    else {
        img = img.toFormat(extOut)
    }

    //bufOut
    let bufOut = await img.toBuffer()

    //returnBase64
    if (returnBase64) {

        //pb64
        let pb64 = buf2b64(bufOut, extOut)
        // console.log('b64', b64)

        return pb64
    }

    //writeFileSync
    fs.writeFileSync(fpOut, bufOut)

    return 'ok'
}


export default proc
