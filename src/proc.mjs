import fs from 'fs'
import get from 'lodash-es/get.js'
import toLower from 'lodash-es/toLower.js'
import pickBy from 'lodash-es/pickBy.js'
import isNil from 'lodash-es/isNil.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import cint from 'wsemi/src/cint.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import getFileNameExt from 'wsemi/src/getFileNameExt.mjs'
import fsIsFile from 'wsemi/src/fsIsFile.mjs'
import sharp from 'sharp'
import buf2b64 from './buf2b64.mjs'
import toPx from './toPx.mjs'
import chkOpt from './chkOpt.mjs'
import writeOut from './writeOut.mjs'


//回呼回值轉像素整數: 須為大於0之有效數字(含十進位數字字串), 四捨五入後須在1~100000000
let toPxRet = (v, name) => toPx(v, name, 'a positive number', 1, { gt: 0 })


//本套件自用之鍵, 不轉傳sharp(sharp之編碼選項無同名者)
let KEYS_OWN = ['funGetWidth', 'funGetHeight', 'funGetSize', 'cropLeft', 'cropTop', 'cropWidth', 'cropHeight', 'density', 'returnBase64', 'background', 'debug', 'funLog']


/**
 * 圖片處理
 *
 * opt須為一般物件(undefined、null視為未給)，非一般物件或不可讀即reject(invalid opt: must be a readable object)；只讀其自有屬性。
 * 某鍵之值非預期時視為未給，改用預設(opt.debug為true時以警告提示)；裁切四鍵除外，給了而無效，或給了任一鍵而四鍵未齊，即reject。
 * 數值類(裁切值、density、回呼回值)只收有效數字或十進位數字字串，不收'0x10'、'Infinity'、NaN、布林等。
 * 回呼回值非正數，或四捨五入後不在1~100000000時，reject固定訊息(invalid ret...: must be ...)。
 * 輸出格式依fpOut之副檔名，不支援之格式(例如bmp、heic)由sharp拒絕；heif以AV1編碼。
 * 編碼選項(例如quality、compressionLevel)原樣轉傳sharp，值為undefined、null者視為未給，讀取拋錯者reject(invalid opt.<鍵>: must be a readable value)。
 * 編碼選項給force為false時，sharp保留輸入圖片之格式，實際格式可能與副檔名不同：寫檔時照樣寫出，Base64之MIME依實際格式。
 * 有給回呼者，background與編碼選項於回呼完成後才讀取，故回呼中改寫opt者仍生效；無回呼者皆於呼叫當下讀取。
 * 寫檔為先完整寫入同資料夾之暫存檔再取代fpOut，失敗時reject且原檔不變；fpOut之資料夾須已存在。
 *
 * @param {String} fpInp 輸入來源圖片位置字串，須為既有檔案(含指向檔案之連結)，否則reject(invalid fpInp: must be an existing file)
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
 * @param {String} [opt.background='#fff'] 輸入jpg、jpeg之透明處底色，格式為sharp可解析之顏色，預設'#fff'
 * @param {Boolean} [opt.returnBase64=false] 輸入是否回傳Base64字串布林值，預設false
 * @return {Promise} 回傳Promise，resolve當returnBase64=false時回傳成功訊息'ok'，當returnBase64=true時回傳data URL字串(data:<MIME>;base64,<內容>)，reject回傳錯誤訊息
 * @example
 *
 * 詳見convert、resize、crop、base64範例
 *
 */
let proc = async (fpInp, fpOut, opt = {}) => {
    let r = await procCore(fpInp, fpOut, opt, {})
    return r
}


//procCore, proc、convert、resize、crop、base64共用之內部實作, 五個入口對同一個opt之收拒與讀取時點故皆相同
//fix為入口指定之{ 鍵: 定值 }: 所列之鍵直接採用定值, 完全不讀opt之同名鍵(不檢測、不觸發存取器), 其餘之鍵讀opt; fix只由各入口以程式常數給予, 不得由公開入口傳入
let procCore = async (fpInp, fpOut, opt, fix) => {
    //注意sharp不能使用toFile須改使用fs讀寫buf, 否則會容易鎖死檔案

    //check opt
    chkOpt(opt)

    //check, 指向檔案之連結視為檔案, 懸空連結與指向資料夾者拒絕; 訊息不帶輸入值
    if (!fsIsFile(fpInp, { followLink: true })) {
        throw new Error('invalid fpInp: must be an existing file')
    }

    //rd, 只讀一般物件之自有屬性, 非預期之輸入視為未給而改用預設
    let rd = getOptReader('w-image-proc proc', opt)

    //rdFix, 入口已指定者取定值, 其餘以read讀opt; 只看自有屬性(不受原型上之同名鍵影響)
    let rdFix = (key, read) => Object.hasOwn(fix, key) ? fix[key] : read(key)

    //funGetWidth, funGetHeight, funGetSize
    let rdFun = (key) => rd(key, null, isfun, 'a function', 'null')
    let funGetWidth = rdFix('funGetWidth', rdFun)
    let funGetHeight = rdFix('funGetHeight', rdFun)
    let funGetSize = rdFix('funGetSize', rdFun)

    //cropLeft, cropTop, cropWidth, cropHeight, 決定輸出內容故給了而無效即拒絕(先於讀檔)
    let rdCrop = (key) => rd.strictNum(key, null, {}, 'a valid number')
    let cropLeft = rdFix('cropLeft', rdCrop)
    let cropTop = rdFix('cropTop', rdCrop)
    let cropWidth = rdFix('cropWidth', rdCrop)
    let cropHeight = rdFix('cropHeight', rdCrop)

    //四鍵決定裁切範圍, 給了任一鍵而四鍵未齊即拒絕
    let crops = [['cropLeft', cropLeft], ['cropTop', cropTop], ['cropWidth', cropWidth], ['cropHeight', cropHeight]]
    if (crops.some(([, v]) => v !== null)) {
        let miss = crops.find(([, v]) => v === null)
        if (miss) {
            throw new Error(`invalid opt.${miss[0]}: must be a valid number when any crop option is given`)
        }
    }

    //density, 96dpi與瀏覽器比例一致
    let density = cint(rd.num('density', 96, {}, 'a valid number'))

    //returnBase64
    let returnBase64 = rdFix('returnBase64', (key) => rd(key, false, isbol, 'a boolean', 'false'))

    //background, jpg之透明底色, 於編碼時才讀(呼叫端回呼中改寫者仍生效), 未給(undefined、null)時為'#fff', 其餘原樣交給sharp
    let getBackground = () => rd.read('background') ?? '#fff'

    //optEnc, 轉傳sharp之編碼選項, 於編碼時才讀(同background); 值為undefined、null者為未給, 須去除以免蓋掉下列各格式之預設
    let getOptEnc = () => pickBy(rd.rest(KEYS_OWN), (v) => !isNil(v))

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

    //img, 此處至編碼之間不得有await: 無回呼者之opt須於呼叫當下讀完, 呼叫端以同一個opt改值後接續呼叫者才不互相影響
    let img = sharp(bufIn, { density })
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
            ...getOptEnc(),
        }),
        jpg: () => img.flatten({ background: getBackground() }).jpeg({
            quality: 100, // 1–100
            progressive: false,
            chromaSubsampling: '4:2:0',
            optimiseCoding: true, // 有助於壓縮
            mozjpeg: false,
            overshootDeringing: false,
            ...getOptEnc(),
        }),
        jpeg: () => img.flatten({ background: getBackground() }).jpeg({
            quality: 100, // 1–100
            progressive: false,
            chromaSubsampling: '4:2:0',
            optimiseCoding: true, // 有助於壓縮
            mozjpeg: false,
            overshootDeringing: false,
            ...getOptEnc(),
        }),
        webp: () => img.webp({
            quality: 100,
            alphaQuality: 100, // 透明通道品質
            lossless: true, // 無損支援透明
            ...getOptEnc(),
        }),
        avif: () => img.avif({
            quality: 50, // 1–100
            lossless: false,
            chromaSubsampling: '4:2:0',
            ...getOptEnc(),
        }),
        heif: () => img.heif({
            compression: 'av1', // sharp之必要選項(預建libvips只能編出av1)
            ...getOptEnc(),
        }),
        gif: () => img.gif({
            effort: 7, // 1–10 (壓縮努力程度)
            ...getOptEnc(),
        }),
        tiff: () => img.tiff({
            quality: 100,
            compression: 'jpeg', // 預設是 JPEG 壓縮的 TIFF
            predictor: 'horizontal',
            pyramid: false,
            tile: false,
            ...getOptEnc(),
        }),
    }

    //toFormat, 只看自有屬性(副檔名為constructor等原型上之名稱者交由sharp拒絕)
    if (Object.hasOwn(kpFormat, extOut)) {
        img = kpFormat[extOut]()
    }
    else {
        img = img.toFormat(extOut)
    }

    //bufOut
    let { data: bufOut, info } = await img.toBuffer({ resolveWithObject: true })

    //returnBase64
    if (returnBase64) {

        //fmt, 實際輸出之格式(force為false時可能與extOut不同); sharp對avif與heif皆回報heif, 以av1編碼者為avif
        let fmt = info.format
        if (fmt === 'heif' && (await sharp(bufOut).metadata()).compression === 'av1') {
            fmt = 'avif'
        }

        //pb64
        let pb64 = buf2b64(bufOut, fmt)
        // console.log('b64', b64)

        return pb64
    }

    //writeOut
    writeOut(fpOut, bufOut)

    return 'ok'
}


export { procCore }
export default proc
