import assert from 'assert'
import fs from 'fs'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求: 回呼回值與crop位置參數, 四捨五入後超出值域即以固定訊息拒絕(不帶值), 值域內者照舊
//回呼回值: 1~100000000(sharp之resize寬高); crop之left、top: 0~100000000, width、height: 1~100000000(sharp之extract, 寬高0無法產出)
//opt之裁切鍵與density之值域不由本套件檢查(維持由sharp拒絕)
describe('unit-range', function() {

    let dir = './test/_tmp/unit-range'
    let fpGrad = `${dir}/grad.png` //40x30, 像素(x,y)=(x*5, y*7, x+y*2)

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        let raw = Buffer.alloc(40 * 30 * 3)
        for (let y = 0; y < 30; y++) {
            for (let x = 0; x < 40; x++) {
                raw.set([x * 5, y * 7, x + y * 2], (y * 40 + x) * 3)
            }
        }
        fs.writeFileSync(fpGrad, await sharp(raw, { raw: { width: 40, height: 30, channels: 3 } }).png().toBuffer())
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let n = 0
    let nextOut = () => {
        n++
        return `${dir}/out${n}.png`
    }

    let dimsOf = async (fp) => {
        let m = await sharp(fs.readFileSync(fp)).metadata()
        return [m.width, m.height]
    }

    let msgRange = (name, min) => `invalid ${name}: must be a number that rounds to an integer from ${min} to 100000000`

    //回呼回值之四個落點
    let sites = [
        ['funGetWidth', 'ret for funGetWidth', (v) => ({ funGetWidth: () => v })],
        ['funGetHeight', 'ret for funGetHeight', (v) => ({ funGetHeight: () => v })],
        ['funGetSize之width', 'ret.width for funGetSize', (v) => ({ funGetSize: () => ({ width: v, height: 10 }) })],
        ['funGetSize之height', 'ret.height for funGetSize', (v) => ({ funGetSize: () => ({ width: 10, height: v }) })],
    ]
    let outs = [0.4, '0.49', 1e-300, 100000000.5, 100000001, '100000001', 1e300]

    sites.forEach(([label, name, mk]) => {
        outs.forEach((v) => {
            it(`${label}回${String(v)}(${typeof v})時以值域訊息拒絕`, async function() {
                let fpOut = nextOut()
                await assert.rejects(() => wi.proc(fpGrad, fpOut, mk(v)), { name: 'Error', message: msgRange(name, 1) })
                assert.strictEqual(fs.existsSync(fpOut), false)
            })
        })
    })

    it('非同步回呼超出值域時亦拒絕', async function() {
        await assert.rejects(() => wi.proc(fpGrad, nextOut(), { funGetWidth: async () => 0.1 }), { message: msgRange('ret for funGetWidth', 1) })
    })

    it('非正數與非有效數字仍為原訊息', async function() {
        await assert.rejects(() => wi.proc(fpGrad, nextOut(), { funGetWidth: () => 0 }), { message: 'invalid ret for funGetWidth: must be a positive number' })
        await assert.rejects(() => wi.proc(fpGrad, nextOut(), { funGetHeight: () => -1 }), { message: 'invalid ret for funGetHeight: must be a positive number' })
    })

    it('回呼回值之界內值照舊(0.5進位為1, 100000000不放大)', async function() {
        let run = async (opt) => {
            let fpOut = nextOut()
            await wi.proc(fpGrad, fpOut, opt)
            return await dimsOf(fpOut)
        }
        assert.strictEqual((await run({ funGetWidth: () => 0.5 }))[0], 1)
        assert.strictEqual((await run({ funGetHeight: () => '0.5' }))[1], 1)
        assert.deepStrictEqual(await run({ funGetWidth: () => 100000000 }), [40, 30])
        assert.deepStrictEqual(await run({ funGetHeight: () => 100000000.4 }), [40, 30])
        assert.deepStrictEqual(await run({ funGetSize: () => ({ width: 0.5, height: 0.5 }) }), [1, 1])
        await run({ funGetSize: () => ({ width: 100000000, height: 100000000 }) })
    })

    //crop位置參數
    let pos = [
        ['left', 0, [-0.6, -1, '-1', 100000000.5, 100000001, 1e300]],
        ['top', 0, [-0.6, -1, '-1', 100000000.5, 100000001, 1e300]],
        ['width', 1, [0, '0', 0.4, -1, 100000000.5, 100000001, 1e300]],
        ['height', 1, [0, '0', 0.4, -1, 100000000.5, 100000001, 1e300]],
    ]
    pos.forEach(([name, min, vs], i) => {
        vs.forEach((v) => {
            it(`crop之${name}為${String(v)}(${typeof v})時以值域訊息拒絕, 不寫出檔`, async function() {
                let args = [4, 3, 10, 8]
                args[i] = v
                let fpOut = nextOut()
                await assert.rejects(() => wi.crop(fpGrad, ...args, fpOut), { name: 'Error', message: msgRange(name, min) })
                assert.strictEqual(fs.existsSync(fpOut), false)
            })
        })
    })

    it('crop位置參數之值域檢查先於讀取輸入檔', async function() {
        await assert.rejects(() => wi.crop(`${dir}/not-exist.png`, 4, 3, 0, 8, nextOut()), { message: msgRange('width', 1) })
    })

    it('crop位置參數之界內值照舊(-0.4進位為0, 0.6進位為1)', async function() {
        let fpOut = nextOut()
        await wi.crop(fpGrad, -0.4, 3, 10, 0.6, fpOut)
        assert.deepStrictEqual(await dimsOf(fpOut), [10, 1])
        let px = await sharp(fs.readFileSync(fpOut)).removeAlpha().raw().toBuffer()
        assert.deepStrictEqual([...px.subarray(0, 3)], [0, 21, 6]) //原圖(0,3)之像素
    })

    //界線值100000000通過值域檢查, 其後由sharp依影像大小拒絕(正向證據: 已到達extract)
    pos.forEach(([name], i) => {
        it(`crop之${name}為100000000時通過值域檢查, 由extract依影像大小拒絕`, async function() {
            let args = [0, 0, 10, 8]
            args[i] = 100000000
            await assert.rejects(() => wi.crop(fpGrad, ...args, nextOut()), /extract_area/)
        })
    })

    it('opt之裁切鍵超出值域維持由sharp拒絕', async function() {
        await assert.rejects(() => wi.proc(fpGrad, nextOut(), { cropLeft: -1, cropTop: 0, cropWidth: 10, cropHeight: 8 }), /Expected integer between 0 and 100000000 for left/)
    })

    it('density超出值域維持由sharp拒絕', async function() {
        await assert.rejects(() => wi.proc(fpGrad, nextOut(), { density: 0 }), /for density/)
    })

})
