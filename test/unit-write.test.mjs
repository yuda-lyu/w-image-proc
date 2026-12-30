import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'
import writeOut from '../src/writeOut.mjs'
import withFileLink from './tools/withFileLink.mjs'


//需求:
//(1)寫檔中途失敗或無法就位時reject, 既有之fpOut維持原內容, 原不存在者仍不存在, 不留暫存檔
//(2)失敗之訊息為固定詞彙(不帶路徑), 系統錯誤碼於code
//(3)上層資料夾不存在時拒絕, 不自動建立
//(4)fpOut為連結者寫入其所指之檔, 連結保留(原有行為)
//(5)fpOut與fpInp為同一檔時可用
//(6)暫存檔清除不了者, 錯誤之numLeftover為其個數(不帶路徑); 沒有殘留者無此鍵
//(7)README所列各情形之訊息與有無code
//(8)帶副檔名之裝置名(NUL.png等)照常寫出
describe('unit-write', function() {

    let dir = './test/_tmp/unit-write'
    let fpIn = `${dir}/in.png`
    let fd = `${dir}/out` //輸出專用, 供核對有無多出之檔
    let fpOut = `${fd}/o.png`

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(fpIn, await sharp({ create: { width: 40, height: 30, channels: 3, background: { r: 200, g: 100, b: 50 } } }).png().toBuffer())
    })

    beforeEach(function() {
        fs.rmSync(fd, { recursive: true, force: true })
        fs.mkdirSync(fd)
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let entries = [
        ['proc', (fp) => wi.proc(fpIn, fp)],
        ['convert', (fp) => wi.convert(fpIn, fp)],
        ['resize', (fp) => wi.resize(fpIn, fp, { funGetWidth: () => 20 })],
        ['crop', (fp) => wi.crop(fpIn, 0, 0, 10, 10, fp)],
    ]

    let isPng = (fp) => fs.readFileSync(fp).subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))

    //withFs, 於f執行期間替換fs之一個函數
    let withFs = async (k, mk, f) => {
        let o = fs[k]
        fs[k] = mk(o)
        try {
            return await f()
        }
        finally {
            fs[k] = o
        }
    }

    let sysErr = (code) => Object.assign(new Error(`${code}: ${path.resolve(fpOut)}`), { code })

    //寫入8位元組後失敗(同磁碟滿)
    let halfWrite = (o) => (fp, buf, ...args) => {
        if (Buffer.isBuffer(buf) || buf instanceof Uint8Array) {
            o(fp, buf.subarray(0, 8), ...args)
            throw sysErr('ENOSPC')
        }
        return o(fp, buf, ...args)
    }

    entries.forEach(([name, f]) => {

        it(`${name}寫出之檔為完整圖片, 覆寫既有檔, 資料夾內無其他檔`, async function() {
            fs.writeFileSync(fpOut, 'OLD')
            assert.equal(await f(fpOut), 'ok')
            assert.ok(isPng(fpOut))
            assert.ok((await sharp(fs.readFileSync(fpOut)).metadata()).width > 0)
            assert.deepEqual(fs.readdirSync(fd), ['o.png'])
        })

        it(`${name}寫入中途失敗時reject, 既有檔維持原內容且不留暫存檔`, async function() {
            fs.writeFileSync(fpOut, 'OLD-CONTENT')
            await withFs('writeFileSync', halfWrite, () => assert.rejects(() => f(fpOut), { name: 'Error', message: 'failed to write fpOut: operation failed (code ENOSPC)', code: 'ENOSPC' }))
            assert.equal(fs.readFileSync(fpOut, 'utf8'), 'OLD-CONTENT')
            assert.deepEqual(fs.readdirSync(fd), ['o.png'])
        })

        it(`${name}寫入中途失敗時, 原不存在之輸出檔仍不存在`, async function() {
            await withFs('writeFileSync', halfWrite, () => assert.rejects(() => f(fpOut), { code: 'ENOSPC' }))
            assert.deepEqual(fs.readdirSync(fd), [])
        })

        it(`${name}之上層資料夾不存在時拒絕, 不建立資料夾`, async function() {
            await assert.rejects(() => f(`${fd}/none/o.png`), { name: 'Error', message: 'invalid fpOut: must be in an existing folder', code: 'ENOENT' })
            assert.deepEqual(fs.readdirSync(fd), [])
        })

    })

    it('就位(改名)失敗時reject, 既有檔維持原內容且不留暫存檔', async function() {
        fs.writeFileSync(fpOut, 'OLD-CONTENT')
        await withFs('renameSync', () => () => {
            throw sysErr('EPERM')
        }, () => assert.rejects(() => wi.convert(fpIn, fpOut), { message: 'failed to write fpOut: operation failed (code EPERM)', code: 'EPERM' }))
        assert.equal(fs.readFileSync(fpOut, 'utf8'), 'OLD-CONTENT')
        assert.deepEqual(fs.readdirSync(fd), ['o.png'])
    })

    it('輸出檔正被開著時, 成功則為完整新檔, 失敗則維持原內容', async function() {
        fs.writeFileSync(fpOut, 'OLD-CONTENT')
        let h = fs.openSync(fpOut, 'r')
        let err = null
        try {
            await wi.convert(fpIn, fpOut).catch((e) => {
                err = e
            })
        }
        finally {
            fs.closeSync(h)
        }
        if (err === null) {
            assert.ok(isPng(fpOut))
        }
        else {
            assert.equal(err.message, `failed to write fpOut: operation failed (code ${err.code})`)
            assert.equal(fs.readFileSync(fpOut, 'utf8'), 'OLD-CONTENT')
        }
        assert.deepEqual(fs.readdirSync(fd), ['o.png'])
    })

    it('fpOut為資料夾或指向資料夾之連結時拒絕, 其內容不變', async function() {
        fs.mkdirSync(`${fd}/folder.png`)
        fs.writeFileSync(`${fd}/folder.png/a.txt`, 'A')
        fs.symlinkSync(path.resolve(`${fd}/folder.png`), `${fd}/link.png`, 'junction')
        for (let fn of ['folder.png', 'link.png']) {
            await assert.rejects(() => wi.convert(fpIn, `${fd}/${fn}`), { message: 'invalid fpOut: must be a file or not exist', code: 'EISDIR' }, fn)
        }
        assert.deepEqual(fs.readdirSync(`${fd}/folder.png`), ['a.txt'])
        assert.equal(fs.lstatSync(`${fd}/link.png`).isSymbolicLink(), true)
        fs.unlinkSync(`${fd}/link.png`)
    })

    it('fpOut位於指向資料夾之連結內時, 寫入所指之資料夾', async function() {
        fs.mkdirSync(`${fd}/real`)
        fs.symlinkSync(path.resolve(`${fd}/real`), `${fd}/link`, 'junction')
        assert.equal(await wi.convert(fpIn, `${fd}/link/o.png`), 'ok')
        assert.ok(isPng(`${fd}/real/o.png`))
        assert.equal(fs.lstatSync(`${fd}/link`).isSymbolicLink(), true)
        fs.unlinkSync(`${fd}/link`)
    })

    it('fpOut為指向檔案之連結時, 寫入所指之檔且連結保留', async function() {
        fs.writeFileSync(`${fd}/target.png`, 'OLD')
        await withFileLink(`${fd}/target.png`, fpOut, async ({ isLinkKept }) => {
            assert.equal(await wi.convert(fpIn, fpOut), 'ok')
            assert.equal(isLinkKept(), true)
        })
        assert.ok(isPng(`${fd}/target.png`))
        assert.deepEqual(fs.readdirSync(fd), ['target.png'])
    })

    it('fpOut為懸空連結時, 建立所指之檔且連結保留', async function() {
        await withFileLink(`${fd}/target.png`, fpOut, async ({ isLinkKept }) => {
            assert.equal(await wi.convert(fpIn, fpOut), 'ok')
            assert.equal(isLinkKept(), true)
        })
        assert.ok(isPng(`${fd}/target.png`))
        assert.deepEqual(fs.readdirSync(fd), ['target.png'])
    })

    it('fpOut為連結而無法解出其所指時拒絕, 連結保留', async function() {
        fs.writeFileSync(`${fd}/target.png`, 'OLD')
        await withFileLink(`${fd}/target.png`, fpOut, async ({ isLinkKept }) => {
            let fail = () => {
                throw sysErr('EACCES')
            }
            await withFs('realpathSync', () => Object.assign(fail, { native: fail }), () => assert.rejects(() => wi.convert(fpIn, fpOut), { message: 'invalid fpOut: must be a file or not exist', code: 'EINVAL' }))
            assert.equal(isLinkKept(), true)
        })
        assert.equal(fs.readFileSync(`${fd}/target.png`, 'utf8'), 'OLD')
    })

    it('fpOut與fpInp為同一檔時, 結果與寫至他處者相同', async function() {
        let fpSame = `${fd}/same.png`
        fs.copyFileSync(fpIn, fpSame)
        await wi.resize(fpIn, fpOut, { funGetWidth: () => 20 })
        assert.equal(await wi.resize(fpSame, fpSame, { funGetWidth: () => 20 }), 'ok')
        assert.ok(fs.readFileSync(fpSame).equals(fs.readFileSync(fpOut)))
        assert.deepEqual(fs.readdirSync(fd).sort(), ['o.png', 'same.png'])
    })

    //(6)
    let catchAsync = async (f) => {
        try {
            await f()
        }
        catch (err) {
            return err
        }
        return null
    }

    it('寫入失敗且暫存檔清除不了時, 錯誤帶numLeftover為1, 訊息與欄位皆不含路徑', async function() {
        fs.writeFileSync(fpOut, 'OLD-CONTENT')
        let err = null
        await withFs('unlinkSync', () => () => {
            throw sysErr('EPERM')
        }, () => withFs('writeFileSync', halfWrite, async () => {
            err = await catchAsync(() => wi.convert(fpIn, fpOut))
        }))
        assert.equal(err.message, 'failed to write fpOut: operation failed (code ENOSPC)')
        assert.equal(err.code, 'ENOSPC')
        assert.equal(err.numLeftover, 1)
        assert.deepEqual(Object.keys(err).sort(), ['code', 'numLeftover'])
        assert.equal(fs.readdirSync(fd).length, 2) //原檔與殘留之暫存檔
        assert.equal(fs.readFileSync(fpOut, 'utf8'), 'OLD-CONTENT')
    })

    it('失敗而暫存檔已清除者, 錯誤沒有numLeftover', async function() {
        let errs = []
        await withFs('writeFileSync', halfWrite, async () => {
            errs.push(await catchAsync(() => wi.convert(fpIn, fpOut)))
        })
        errs.push(await catchAsync(() => wi.convert(fpIn, `${fd}/none/o.png`)))
        assert.deepEqual(errs.map((err) => ['numLeftover' in err, err.code]), [[false, 'ENOSPC'], [false, 'ENOENT']])
        assert.deepEqual(fs.readdirSync(fd), [])
    })

    //(7) README〈Breaking changes〉之寫檔失敗訊息表; code為undefined者表示錯誤沒有code
    let msgFolder = 'invalid fpOut: must be in an existing folder'
    let msgName = 'invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space'
    let failures = [
        ['上層資料夾不存在', 'none/a.png', msgFolder, 'ENOENT'],
        ['上層為檔案', 'file.txt/a.png', msgFolder, 'ENOTDIR'],
        ['更上層為檔案', 'file.txt/b/a.png', msgFolder, 'ENOENT'],
        ['目標為資料夾', 'folder.png', 'invalid fpOut: must be a file or not exist', 'EISDIR'],
        ['以分隔符結尾', 'a.png/', 'invalid fpOut: must be a file path', undefined],
    ]
    let failuresWin = [
        ['上層資料夾為裝置名', 'NUL/a.png', msgName, undefined],
        ['上層資料夾名以點結尾', 'sub./a.png', msgName, undefined],
        ['上層資料夾名以空白結尾', 'sub /a.png', msgName, undefined],
        ['檔名含不允許之字元', 'a?.png', 'invalid fpOut: must be a file path', undefined],
        ['上層資料夾名含不允許之字元', 'a|b/a.png', 'invalid fpOut: must not contain a parent folder name with control characters or <>:"|?*', undefined],
    ]
    let testFailure = ([label, name, message, code]) => {
        it(`fpOut之${label}時拒絕, 訊息固定, ${code === undefined ? '沒有code' : `code為${code}`}`, async function() {
            fs.writeFileSync(`${fd}/file.txt`, 'x')
            fs.mkdirSync(`${fd}/folder.png`)
            let err = await catchAsync(() => wi.convert(fpIn, `${path.resolve(fd)}/${name}`))
            assert.equal(err.message, message)
            assert.equal('code' in err, code !== undefined)
            assert.equal(err.code, code)
            assert.deepEqual(fs.readdirSync(fd).sort(), ['file.txt', 'folder.png'])
        })
    }
    failures.forEach(testFailure)
    if (process.platform === 'win32') {
        failuresWin.forEach(testFailure)
    }

    //(8)
    ;['NUL.png', 'con.jpg', 'aux.png', 'COM1.webp'].forEach((name) => {
        it(`fpOut之檔名為${name}時照常寫出, 可列舉、讀回與刪除`, async function() {
            let fp = `${path.resolve(fd)}/${name}`
            assert.equal(await wi.convert(fpIn, fp), 'ok')
            assert.deepEqual(fs.readdirSync(fd), [name])
            let m = await sharp(fs.readFileSync(fp)).metadata()
            assert.deepEqual([m.width, m.height], [40, 30])
            fs.unlinkSync(fp)
            assert.deepEqual(fs.readdirSync(fd), [])
        })
    })

    //writeOut為內部函數: 說明字串之失敗(無系統錯誤碼)亦轉為Error, 參數名為fpOut
    it('writeOut之說明字串失敗轉為Error且不帶code', function() {
        let catchErr = (f) => {
            try {
                f()
            }
            catch (err) {
                return err
            }
            return null
        }
        let a = catchErr(() => writeOut('', Buffer.from('x')))
        assert.ok(a instanceof Error)
        assert.equal(a.message, 'invalid fpOut: must be a non-empty string')
        assert.equal('code' in a, false)
        let b = catchErr(() => writeOut(fpOut, 'x'))
        assert.ok(b instanceof Error)
        assert.equal(b.message, 'failed to write fpOut: invalid buf: must be a Uint8Array')
        assert.equal('code' in b, false)
        assert.deepEqual(fs.readdirSync(fd), [])
    })

})
