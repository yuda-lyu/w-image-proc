import isestr from 'wsemi/src/isestr.mjs'
import fsWriteBufferAtomic from 'wsemi/src/fsWriteBufferAtomic.mjs'


//寫出圖檔: 先完整寫入同資料夾之暫存檔再取代fpOut, 失敗時fpOut維持原狀且不留暫存檔; 上層資料夾須已存在(不自動建立); fpOut本身為連結者寫入所指之檔(含尚不存在者)而連結保留
//失敗即拋錯, 訊息為固定詞彙(不帶路徑), 系統錯誤碼保留於code; 暫存檔清除不了者另於numLeftover記其個數(沒有殘留者無此鍵)
let writeOut = (fpOut, buf) => {
    let { error, leftovers } = fsWriteBufferAtomic(fpOut, buf, { createParent: false, followLink: true, name: 'fpOut' })
    if (error) {

        //msg, error為說明字串或帶code之Error, 參數本身無效者已含參數名, 其餘(系統錯誤)加上所做之事
        let msg = isestr(error) ? error : error.message
        if (!msg.startsWith('invalid fpOut: ')) {
            msg = `failed to write fpOut: ${msg}`
        }

        let err = new Error(msg)
        if (error.code !== undefined) {
            err.code = error.code
        }
        if (leftovers !== undefined) {
            err.numLeftover = leftovers.length
        }
        throw err
    }
}


export default writeOut
