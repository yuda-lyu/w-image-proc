import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import cp from 'child_process'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求(帳本R-IO-01): 呼叫當下定案之輸出位置, 呼叫端其後切換工作目錄不影響寫到何處
//(1)相對之fpOut寫至呼叫當下之工作目錄, 切換後之工作目錄內同名檔(大小、修改時間、內容)不變, 亦不多出項目
//(2)輸入檔讀自呼叫當下之工作目錄
//(3)給絕對路徑者之行為不變
//(4)相對之fpOut之拒絕訊息與代碼與絕對者相同: 轉換不得使原本拒收者成為可寫
describe('unit-cwd', function() {

    let dir = './test/_tmp/unit-cwd'
    let child = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tools', 'lateChdirChild.mjs')
    let RED = { r: 200, g: 20, b: 20 }
    let BLUE = { r: 20, g: 20, b: 200 }

    let png = (background) => sharp({ create: { width: 40, height: 30, channels: 3, background } }).png().toBuffer()

    before(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    //snapshot, 夾內各項目之相對路徑、大小、修改時間與內容雜湊
    let snapshot = (fd) => fs.readdirSync(fd, { recursive: true }).sort().map((name) => {
        let s = fs.statSync(path.join(fd, name))
        if (!s.isFile()) {
            return `${name}/`
        }
        return `${name} ${s.size} ${s.mtimeMs} ${crypto.createHash('sha256').update(fs.readFileSync(path.join(fd, name))).digest('hex')}`
    })

    //prepare, 甲夾放紅色in.png; 乙夾放藍色in.png與同名之out.png(含sub/), 兩夾皆有sub/
    let prepare = async (name) => {
        let A = path.resolve(dir, name, 'A')
        let B = path.resolve(dir, name, 'B')
        fs.mkdirSync(path.join(A, 'sub'), { recursive: true })
        fs.mkdirSync(path.join(B, 'sub'), { recursive: true })
        fs.writeFileSync(path.join(A, 'in.png'), await png(RED))
        fs.writeFileSync(path.join(B, 'in.png'), await png(BLUE))
        fs.writeFileSync(path.join(B, 'out.png'), 'VICTIM')
        fs.writeFileSync(path.join(B, 'sub', 'out.png'), 'VICTIM')
        return { A, B }
    }

    //run, 於子行程呼叫後立即切換工作目錄
    let run = (A, B, name) => {
        let r = cp.spawnSync(process.execPath, [child, A, B, name], { encoding: 'utf8', timeout: 60000, windowsHide: true })
        assert.equal(r.status, 0, r.stderr)
        return JSON.parse(r.stdout)
    }

    //info, 圖檔之寬高與左上像素
    let info = async (fp) => {
        let buf = fs.readFileSync(fp)
        let { data, info: i } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
        return [i.width, i.height, data[0], data[1], data[2]]
    }

    let red = [RED.r, RED.g, RED.b]

    ;[
        ['proc', 'out.png', [40, 30]],
        ['proc-size', 'out.png', [20, 15]],
        ['convert', 'out.png', [40, 30]],
        ['resize', 'out.png', [20, 15]],
        ['crop', 'out.png', [10, 10]],
        ['convert-sub', 'sub/out.png', [40, 30]],
        ['convert-abs', 'out.png', [40, 30]],
    ].forEach(([name, out, size]) => {
        it(`${name}: 呼叫後立即切換工作目錄, 仍寫至呼叫當下之夾, 另一夾之項目不變`, async function() {
            let { A, B } = await prepare(name)
            let before_ = snapshot(B)

            let r = run(A, B, name)

            assert.deepEqual(r, { ok: 'ok' })
            assert.deepEqual(snapshot(B), before_)
            assert.deepEqual(await info(path.join(A, out)), [...size, ...red])
        })
    })

    it('base64: 輸入檔讀自呼叫當下之工作目錄', async function() {
        let { A, B } = await prepare('base64')
        let before_ = snapshot(B)

        let r = run(A, B, 'base64')

        let buf = Buffer.from(r.ok.split(',')[1], 'base64')
        let { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true })
        assert.deepEqual([data[0], data[1], data[2]], red)
        assert.deepEqual(snapshot(B), before_)
    })

    //(4) 相對者與絕對者之訊息及代碼相同, 且皆不寫任何項目
    let relNames = ['o.png/', 'o.png\\', 'dir.png/', 'o?.png', 'none/o.png', 'file.txt/o.png', 'dir.png']
    if (process.platform === 'win32') {
        relNames.push('NUL/o.png', 'sub./o.png', 'sub /o.png', 'a|b/o.png')
    }
    relNames.forEach((name) => {
        it(`相對之fpOut為${JSON.stringify(name)}時, 拒絕之訊息與代碼同絕對路徑者, 不寫任何項目`, async function() {
            let fd = `${dir}/msg`
            fs.rmSync(fd, { recursive: true, force: true })
            fs.mkdirSync(`${fd}/dir.png`, { recursive: true })
            fs.writeFileSync(`${fd}/file.txt`, 'x')
            fs.writeFileSync(`${fd}/in.png`, await png(RED))
            let before_ = snapshot(fd)
            let reject = async (fp) => {
                let r = await wi.convert(`${fd}/in.png`, fp).then(() => 'resolve', (err) => [err.message, err.code])
                return r
            }

            let rel = await reject(`${fd}/${name}`)
            let abs = await reject(`${path.resolve(fd)}/${name}`)

            assert.notEqual(rel, 'resolve')
            assert.deepStrictEqual(rel, abs)
            assert.deepEqual(snapshot(fd), before_)
        })
    })

    it('取不到工作目錄時, 相對之fpOut仍由寫檔處回報固定訊息, 不丟出轉換時之例外', async function() {
        let fd = `${dir}/nocwd`
        fs.mkdirSync(fd, { recursive: true })
        fs.writeFileSync(`${fd}/in.png`, await png(RED))
        let before_ = snapshot(fd)

        let cwd = process.cwd
        process.cwd = () => {
            throw Object.assign(new Error('ENOENT: uv_cwd'), { code: 'ENOENT' })
        }
        let r
        try {
            r = await wi.convert(`${fd}/in.png`, `${fd}/o.png`).then(() => 'resolve', (err) => [err.message, err.code])
        }
        finally {
            process.cwd = cwd
        }

        assert.deepStrictEqual(r, ['failed to write fpOut: operation failed (code ENOENT)', 'ENOENT'])
        assert.deepEqual(snapshot(fd), before_)
    })

})
