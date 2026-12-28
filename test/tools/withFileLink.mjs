import fs from 'fs'
import path from 'path'


//withFileLink, 建立指向檔案之符號連結fpLink -> fpTarget(目標可不存在, 即懸空連結), 於其間執行f, 結束即移除
//Windows未開啟開發人員模式且非系統管理員者不能建立檔案之符號連結(EPERM), 改於fs之同步函數模擬作業系統對該路徑之行為:
//  lstatSync回報為連結, readlinkSync回目標, statSync、readFileSync、writeFileSync、realpathSync(.native)皆跟進至目標; 對其他路徑不變
//f收到{ real, isLinkKept }: real為是否為真連結, isLinkKept()回fpLink是否仍為連結(未被一般檔案取代)
let withFileLink = async (fpTarget, fpLink, f) => {
    let abs = (p) => path.resolve(p)
    let target = abs(fpTarget)
    let link = abs(fpLink)

    //real
    let real = true
    try {
        fs.symlinkSync(target, link, 'file')
    }
    catch (err) {
        if (err.code !== 'EPERM') {
            throw err
        }
        real = false
    }
    if (real) {
        try {
            return await f({ real, isLinkKept: () => fs.lstatSync(link).isSymbolicLink() })
        }
        finally {
            fs.rmSync(link, { force: true })
        }
    }

    //simulate, link所在之資料夾以其實際位置比對(呼叫端可能先解析過上層)
    let isLink = (p) => typeof p === 'string' && (abs(p) === link || abs(p) === path.join(fs0.realpathSync.native(path.dirname(link)), path.basename(link)))
    let fs0 = {}
    for (let k of ['lstatSync', 'statSync', 'readlinkSync', 'readFileSync', 'writeFileSync', 'realpathSync']) {
        fs0[k] = fs[k]
    }
    let follow = (k) => (p, ...args) => fs0[k](isLink(p) ? target : p, ...args)
    fs.lstatSync = (p, ...args) => {
        if (!isLink(p) || fs0.lstatSync(p, { throwIfNoEntry: false }) !== undefined) { //實際已有一般檔案者(連結被取代)依實際回報
            return fs0.lstatSync(p, ...args)
        }
        let s = fs0.lstatSync(path.dirname(link), ...args)
        return Object.assign(Object.create(s), { isSymbolicLink: () => true, isDirectory: () => false, isFile: () => false })
    }
    fs.readlinkSync = (p, ...args) => isLink(p) ? target : fs0.readlinkSync(p, ...args)
    fs.statSync = follow('statSync')
    fs.readFileSync = follow('readFileSync')
    fs.writeFileSync = follow('writeFileSync')
    fs.realpathSync = Object.assign(follow('realpathSync'), {
        native: (p, ...args) => fs0.realpathSync.native(isLink(p) ? target : p, ...args),
    })
    try {
        return await f({ real, isLinkKept: () => fs.lstatSync(link).isSymbolicLink() })
    }
    finally {
        Object.assign(fs, fs0)
        fs.rmSync(link, { force: true }) //連結被取代者留下之一般檔案
    }
}


export default withFileLink
