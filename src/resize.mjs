import { procCore } from './proc.mjs'


/**
 * 圖片縮小
 *
 * 尺寸由opt之funGetWidth、funGetHeight或funGetSize依原圖尺寸計算，只縮小不放大，皆未給時不縮小。原圖尺寸為實際處理之圖之尺寸：向量圖已依opt.density點陣化，帶EXIF方向者已轉正。
 *
 * @param {String} fpInp 輸入來源圖片位置字串
 * @param {String} fpOut 輸入目標圖片位置字串，相對路徑依呼叫當下之工作目錄(同proc)
 * @param {Object} [opt={}] 輸入設定物件，鍵同proc，含各種類編碼設定，其中裁切四鍵與returnBase64不採用(不讀取)，非一般物件或不可讀即reject，預設{}
 * @param {Function} [opt.funGetWidth=null] 輸入指定圖片寬度函數，高度等比例縮放，同proc，預設null
 * @param {Function} [opt.funGetHeight=null] 輸入指定圖片高度函數，寬度等比例縮放，同proc，預設null
 * @param {Function} [opt.funGetSize=null] 輸入指定圖片寬高度函數，同proc，預設null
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
 *     let key = 'resize'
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
 *             funGetWidth: (mt) => {
 *                 // console.log('mt', mt)
 *                 return mt.width / 2
 *             }
 *         }
 *         let r = await wi.resize(fpIn, fpOut, opt)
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
let resize = async (fpInp, fpOut, opt = {}) => {
    let r = await procCore(fpInp, fpOut, opt, {
        cropLeft: null, //不採用
        cropTop: null, //不採用
        cropWidth: null, //不採用
        cropHeight: null, //不採用
        returnBase64: false,
    })
    return r
}


export default resize
