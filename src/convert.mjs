import { procCore } from './proc.mjs'


/**
 * 圖片轉換
 *
 * @param {String} fpInp 輸入來源圖片位置字串
 * @param {String} fpOut 輸入目標圖片位置字串，相對路徑依呼叫當下之工作目錄(同proc)
 * @param {Object} [opt={}] 輸入設定物件，鍵同proc，含各種類編碼設定，其中funGetWidth、funGetHeight、funGetSize、裁切四鍵與returnBase64不採用(不讀取)，非一般物件或不可讀即reject，預設{}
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
 *     let key = 'convert'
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
 *         let r = await wi.convert(fpIn, fpOut, opt)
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
let convert = async(fpInp, fpOut, opt = {}) => {
    let r = await procCore(fpInp, fpOut, opt, {
        cropLeft: null, //不採用
        cropTop: null, //不採用
        cropWidth: null, //不採用
        cropHeight: null, //不採用
        funGetWidth: null, //不採用
        funGetHeight: null, //不採用
        funGetSize: null, //不採用
        returnBase64: false,
    })
    return r
}


export default convert
