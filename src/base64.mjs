import { procCore } from './proc.mjs'


/**
 * 圖片轉Base64字串
 *
 * @param {String} fpInp 輸入來源圖片位置字串
 * @param {String} ext 輸入目標格式字串
 * @param {Object} [opt={}] 輸入設定物件，鍵同proc，含各種類編碼設定，其中裁切四鍵與returnBase64不採用(不讀取)，非一般物件或不可讀即reject，預設{}
 * @return {Promise} 回傳Promise，resolve回傳data URL字串(data:<MIME>;base64,<內容>)，MIME依實際輸出之格式，reject回傳錯誤訊息
 * @example
 *
 * import fs from 'fs'
 * import _ from 'lodash-es'
 * import w from 'wsemi'
 * import wi from './src/WImageProc.mjs'
 *
 * let test = async () => {
 *
 *     let pre = ''
 *     let key = 'base64'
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
 *         let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].base64` //html
 *         let ext = t.out.ext
 *         let opt = {
 *             ..._.get(t, 'out.opt', {}),
 *         }
 *         let b64 = await wi.base64(fpIn, ext, opt)
 *         // b64 = `
 *         //     <img src="${b64}">
 *         // `
 *         fs.writeFileSync(fpOut, b64, 'utf8')
 *         console.log(t.in.ext, t.out.ext, 'ok')
 *     })
 *
 * }
 * await test()
 *     .catch((err) => {
 *         console.log(err)
 *     })
 *
 */
let base64 = async (fpInp, ext, opt = {}) => {
    //fpOut只供取輸出格式(returnBase64不寫檔)
    let r = await procCore(fpInp, `out.${ext}`, opt, {
        cropLeft: null, //不採用
        cropTop: null, //不採用
        cropWidth: null, //不採用
        cropHeight: null, //不採用
        returnBase64: true,
    })
    return r
}


export default base64
