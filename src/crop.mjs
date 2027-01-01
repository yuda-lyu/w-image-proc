import { procCore } from './proc.mjs'
import toPx from './toPx.mjs'


/**
 * 圖片裁切
 *
 * 輸入圖片帶EXIF方向者先依方向轉正，裁切座標以轉正後之圖計；向量圖以依opt.density點陣化後之圖計。
 *
 * @param {String} fpInp 輸入來源圖片位置字串
 * @param {Integer} left 輸入裁切左邊座標整數，單位px，須為有效數字或十進位數字字串，四捨五入後須在0~100000000，否則reject
 * @param {Integer} top 輸入裁切上邊座標整數，單位px，同上
 * @param {Integer} width 輸入裁切圖寬整數，單位px，同上但須在1~100000000
 * @param {Integer} height 輸入裁切圖高整數，單位px，同上
 * @param {String} fpOut 輸入目標圖片位置字串，相對路徑依呼叫當下之工作目錄(同proc)
 * @param {Object} [opt={}] 輸入設定物件，鍵同proc，含各種類編碼設定，其中裁切四鍵(以位置參數為準)、funGetWidth、funGetHeight、funGetSize與returnBase64不採用(不讀取)，非一般物件或不可讀即reject，預設{}
 * @return {Promise} 回傳Promise，resolve回傳成功訊息'ok'，reject回傳錯誤訊息
 * @example
 *
 * import _ from 'lodash-es'
 * import w from 'wsemi'
 * import wi from './src/WImageProc.mjs'
 *
 * let test = async () => {
 *
 *     let pre = ''
 *     let key = 'crop'
 *
 *     let ts = []
 *     _.each(['png', 'svg'], (extIn) => {
 *         _.each([
 *             {
 *                 ext: 'jpg',
 *             },
 *             {
 *                 ext: 'webp',
 *             },
 *             {
 *                 ext: 'png',
 *                 opt: {
 *                     compressionLevel: 5,
 *                 },
 *             },
 *         ], (o) => {
 *             ts.push({
 *                 in: {
 *                     ext: extIn,
 *                 },
 *                 out: {
 *                     ...o,
 *                 },
 *             })
 *         })
 *     })
 *
 *     await w.pmSeries(ts, async (t) => {
 *         // console.log('t', t)
 *         let fpIn = `./test/cocktail.${t.in.ext}`
 *         let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
 *         let opt = {
 *             ..._.get(t, 'out.opt', {}),
 *         }
 *         let left = 100
 *         let top = 100
 *         let width = 400
 *         let height = 400
 *         let r = await wi.crop(fpIn, left, top, width, height, fpOut, opt)
 *         console.log(t, r)
 *     })
 *
 * }
 * await test()
 *     .catch((err) => {
 *         console.log(err)
 *     })
 *
 */
let crop = async (fpInp, left, top, width, height, fpOut, opt = {}) => {

    //check, 裁切座標與尺寸為必須參數: 非有效數字, 或四捨五入後超出sharp之extract值域(寬高0無法產出)即拒絕
    let cropLeft = toPx(left, 'left', 'a valid number', 0)
    let cropTop = toPx(top, 'top', 'a valid number', 0)
    let cropWidth = toPx(width, 'width', 'a valid number', 1)
    let cropHeight = toPx(height, 'height', 'a valid number', 1)

    let r = await procCore(fpInp, fpOut, opt, {
        cropLeft,
        cropTop,
        cropWidth,
        cropHeight,
        funGetWidth: null, //不採用
        funGetHeight: null, //不採用
        funGetSize: null, //不採用
        returnBase64: false,
    })
    return r
}


export default crop
