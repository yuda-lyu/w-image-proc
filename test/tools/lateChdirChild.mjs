//子行程: 於甲夾呼叫受測函數後立即切換工作目錄至乙夾(工作目錄為行程層級之狀態, 不在測試行程內切換)
//用法: node lateChdirChild.mjs <甲夾> <乙夾> <案名>; 結果以JSON印於標準輸出
import path from 'path'
import wi from '../../src/WImageProc.mjs'


let [fdA, fdB, name] = process.argv.slice(2)


let jobs = {
    'proc': () => wi.proc('in.png', 'out.png'),
    'proc-size': () => wi.proc('in.png', 'out.png', { funGetSize: async () => ({ width: 20, height: 15 }) }),
    'convert': () => wi.convert('in.png', 'out.png'),
    'resize': () => wi.resize('in.png', 'out.png', { funGetWidth: () => 20 }),
    'crop': () => wi.crop('in.png', 0, 0, 10, 10, 'out.png'),
    'convert-sub': () => wi.convert('in.png', 'sub/out.png'),
    'convert-abs': () => wi.convert(path.join(fdA, 'in.png'), path.join(fdA, 'out.png')),
    'base64': () => wi.base64('in.png', 'png'),
}


process.chdir(fdA)
let pm = jobs[name]()
process.chdir(fdB) //呼叫後立即切換, 其間沒有任何等待
let r = await pm.then((v) => ({ ok: v }), (err) => ({ err: String(err?.message ?? err) }))
process.stdout.write(JSON.stringify(r))
