import isestr from 'wsemi/src/isestr.mjs'
import fsGetEntryKind from 'wsemi/src/fsGetEntryKind.mjs'
import fsRealPath from 'wsemi/src/fsRealPath.mjs'
import fsWriteBufferAtomic from 'wsemi/src/fsWriteBufferAtomic.mjs'


//toTarget, fpOut本身為連結者回其所指之位置(含目標尚不存在者), 其餘與解不出者回原值: 原子寫入不經連結寫入其指向, 故先解出, 使連結保留而內容寫入所指之檔
let toTarget = (fpOut) => {
    if (fsGetEntryKind(fpOut).success !== 'link') {
        return fpOut
    }
    return fsRealPath(fpOut) ?? fpOut
}


//寫出圖檔: 先完整寫入同資料夾之暫存檔再取代fpOut, 失敗時fpOut維持原狀且不留暫存檔; 上層資料夾須已存在(不自動建立)
//失敗即拋錯, 訊息為固定詞彙(不帶路徑), 系統錯誤碼保留於code
let writeOut = (fpOut, buf) => {
    let { error } = fsWriteBufferAtomic(toTarget(fpOut), buf, { createParent: false })
    if (error) {

        //msg, error為說明字串或帶code之Error, 其參數名fp改為本套件之fpOut
        let msg = isestr(error) ? error : error.message
        msg = msg.startsWith('invalid fp: ') ? msg.replace('invalid fp: ', 'invalid fpOut: ') : `failed to write fpOut: ${msg}`

        let err = new Error(msg)
        if (error.code !== undefined) {
            err.code = error.code
        }
        throw err
    }
}


export default writeOut
