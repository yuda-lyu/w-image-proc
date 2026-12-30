import fs from 'fs'
import getDiagBriefErr from 'wsemi/src/getDiagBriefErr.mjs'


//讀入輸入檔(呼叫端已判定為既有檔案), 讀取失敗(無權限、被占用、判定後才被移除等)即拋錯
//訊息為固定詞彙(不帶路徑, 與writeOut之寫檔失敗同式), 系統錯誤碼於code, 原錯誤(其訊息含路徑)於cause
let readInp = (fpInp) => {
    try {
        return fs.readFileSync(fpInp)
    }
    catch (cause) {
        let { message, code } = getDiagBriefErr(cause, { format: 'error' })
        let err = new Error(`failed to read fpInp: ${message}`, { cause })
        if (code !== undefined) {
            err.code = code
        }
        throw err
    }
}


export default readInp
