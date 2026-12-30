import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'
import withFileLink from './tools/withFileLink.mjs'


//需求:
//(1)輸入檔不存在或無效時, 五個入口皆以固定訊息拒絕, 不回顯輸入值
//(2)指向檔案之連結視為檔案; 懸空連結與指向資料夾之連結拒絕
//(3)輸入檔存在而讀取失敗時, 訊息為固定詞彙(不帶路徑), 系統錯誤碼於code, 原錯誤於cause
describe('unit-input', function() {

    let dir = './test/_tmp/unit-input'
    let fpIn = `${dir}/in.png`

    before(async function() {
        fs.mkdirSync(`${dir}/folder`, { recursive: true })
        fs.writeFileSync(fpIn, await sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 200, g: 100, b: 50 } } }).png().toBuffer())
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let fpOut = `${dir}/out.png`
    afterEach(function() {
        fs.rmSync(fpOut, { force: true })
    })

    let entries = [
        ['proc', (fpInp) => wi.proc(fpInp, fpOut)],
        ['convert', (fpInp) => wi.convert(fpInp, fpOut)],
        ['resize', (fpInp) => wi.resize(fpInp, fpOut, { funGetWidth: () => 20 })],
        ['crop', (fpInp) => wi.crop(fpInp, 0, 0, 10, 10, fpOut)],
        ['base64', (fpInp) => wi.base64(fpInp, 'png')],
    ]

    let msg = 'invalid fpInp: must be an existing file'

    let badToString = {
        toString() {
            throw new Error('secret-name')
        },
    }

    let bads = [
        ['不存在之路徑', `${dir}/secret-name.png`],
        ['資料夾', `${dir}/folder`],
        ['未給', undefined],
        ['null', null],
        ['空字串', ''],
        ['數字', 5],
        ['物件', {}],
        ['Symbol', Symbol('secret-name')],
        ['轉字串即拋錯之物件', badToString],
    ]

    entries.forEach(([name, f]) => {

        bads.forEach(([label, v]) => {
            it(`${name}之輸入檔為${label}時拒絕, 訊息不帶值`, async function() {
                await assert.rejects(() => f(v), { name: 'Error', message: msg })
                assert.equal(fs.existsSync(fpOut), false)
            })
        })

        it(`${name}之輸入檔為指向檔案之連結時, 結果與直接給該檔者相同`, async function() {
            let run = async (fpInp) => {
                let r = await f(fpInp)
                return name === 'base64' ? r : fs.readFileSync(fpOut).toString('base64')
            }
            let direct = await run(fpIn)
            let linked = await withFileLink(fpIn, `${dir}/link.png`, () => run(`${dir}/link.png`))
            assert.ok(linked === direct, 'output differs')
        })

        ;['EACCES', 'EBUSY', 'ENOENT'].forEach((code) => {
            it(`${name}之輸入檔存在而讀取得${code}時, 以固定訊息拒絕, 不寫出檔`, async function() {
                let orig = fs.readFileSync
                let raw = Object.assign(new Error(`${code}: operation, open '${path.resolve(fpIn)}'`), { code })
                fs.readFileSync = (p, ...args) => {
                    if (p === fpIn) {
                        throw raw
                    }
                    return orig(p, ...args)
                }
                let err = null
                try {
                    await f(fpIn).catch((e) => {
                        err = e
                    })
                }
                finally {
                    fs.readFileSync = orig
                }
                assert.ok(err instanceof Error)
                assert.equal(err.message, `failed to read fpInp: operation failed (code ${code})`)
                assert.equal(err.code, code)
                assert.ok(err.cause === raw, 'cause is not the original error')
                assert.deepEqual(Object.keys(err), ['code']) //cause不可列舉, 序列化不帶出路徑
                assert.equal(fs.existsSync(fpOut), false)
            })
        })

        it(`${name}之輸入檔讀取得沒有代碼之錯誤時, 訊息固定而沒有code`, async function() {
            let orig = fs.readFileSync
            fs.readFileSync = (p, ...args) => {
                if (p === fpIn) {
                    throw new Error('secret-name')
                }
                return orig(p, ...args)
            }
            let err = null
            try {
                await f(fpIn).catch((e) => {
                    err = e
                })
            }
            finally {
                fs.readFileSync = orig
            }
            assert.equal(err.message, 'failed to read fpInp: operation failed')
            assert.equal('code' in err, false)
        })

        it(`${name}之輸入檔為懸空連結時拒絕`, async function() {
            await withFileLink(`${dir}/none.png`, `${dir}/dangling.png`, () => assert.rejects(() => f(`${dir}/dangling.png`), { name: 'Error', message: msg }))
        })

        it(`${name}之輸入檔為指向資料夾之連結時拒絕`, async function() {
            let link = `${dir}/linkfolder.png`
            fs.symlinkSync(path.resolve(`${dir}/folder`), link, 'junction')
            try {
                await assert.rejects(() => f(link), { name: 'Error', message: msg })
            }
            finally {
                fs.unlinkSync(link)
            }
        })

    })

})
