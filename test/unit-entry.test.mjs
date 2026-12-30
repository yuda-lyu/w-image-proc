import assert from 'assert/strict'
import fs from 'fs'
import sharp from 'sharp'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import wi from '../src/WImageProc.mjs'


//需求:
//(1)convert、resize、crop、base64與proc對同一個opt之收拒、讀取時點相同: 回呼中改寫opt者生效, 不可列舉之自有鍵照讀
//(2)各入口不採用之鍵完全不讀: 給無效值或讀取即拋錯者皆不影響結果
//(3)編碼選項之值為undefined、null者視為未給(取本套件之預設); 讀取拋錯者以固定訊息拒絕
//(4)無回呼者於呼叫當下讀完opt: 以同一個opt改值後接續呼叫(不等待前一次)者互不影響
//(5)內部引數不得由公開入口傳入
//(6)background為null視為未給
//(7)轉傳之編碼選項只取自有且可列舉者; 轉交sharp之各選項物件不受Object.prototype上之鍵影響
//(8)opt.debug為true時, 非預期之值以(訊息, { fn, reason, key })交opt.funLog; 不為true者不呼叫
describe('unit-entry', function() {

    let dir = './test/_tmp/unit-entry'
    let fpIn = `${dir}/in.png` //40x30, 全透明
    let fpGrad = `${dir}/grad.png` //40x30, 不透明, 各像素值依位置而異
    let fpSvg = `${dir}/in.svg` //720x360(72dpi), density=96時為960x480

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(fpIn, await sharp({ create: { width: 40, height: 30, channels: 4, background: { r: 200, g: 100, b: 50, alpha: 0 } } }).png().toBuffer())
        let raw = Buffer.alloc(40 * 30 * 3)
        for (let y = 0; y < 30; y++) {
            for (let x = 0; x < 40; x++) {
                raw.set([x * 5, y * 7, x + y * 2], (y * 40 + x) * 3)
            }
        }
        fs.writeFileSync(fpGrad, await sharp(raw, { raw: { width: 40, height: 30, channels: 3 } }).png().toBuffer())
        fs.writeFileSync(fpSvg, '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360"><rect width="720" height="360" fill="#f00"/></svg>', 'utf8')
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let n = 0
    let toFile = async (ext, f) => {
        n++
        let fpOut = `${dir}/out${n}.${ext}`
        assert.equal(await f(fpOut), 'ok')
        return fs.readFileSync(fpOut)
    }

    //entries, 各入口以(輸入檔, 格式, opt)執行, 回輸出內容(Buffer)
    let entries = {
        proc: (fpInp, ext, opt) => toFile(ext, (fpOut) => wi.proc(fpInp, fpOut, opt)),
        convert: (fpInp, ext, opt) => toFile(ext, (fpOut) => wi.convert(fpInp, fpOut, opt)),
        resize: (fpInp, ext, opt) => toFile(ext, (fpOut) => wi.resize(fpInp, fpOut, opt)),
        crop: (fpInp, ext, opt) => toFile(ext, (fpOut) => wi.crop(fpInp, 4, 3, 10, 8, fpOut, opt)),
        base64: async (fpInp, ext, opt) => Buffer.from((await wi.base64(fpInp, ext, opt)).split(';base64,')[1], 'base64'),
    }
    let names = Object.keys(entries)
    let namesCall = ['proc', 'resize', 'base64'] //採用回呼者

    let dimsOf = async (buf) => {
        let m = await sharp(buf).metadata()
        return [m.width, m.height]
    }
    let isAll = async (buf, f) => (await sharp(buf).raw().toBuffer()).every(f)
    let isBlack = (buf) => isAll(buf, (v) => v < 10)
    let isWhite = (buf) => isAll(buf, (v) => v > 245)

    let hidden = (o) => {
        let r = {}
        for (let [k, v] of Object.entries(o)) {
            Object.defineProperty(r, k, { value: v, enumerable: false })
        }
        return r
    }

    //(1) 回呼中改寫
    namesCall.forEach((name) => {
        ;[
            ['funGetWidth', () => 10],
            ['funGetHeight', () => 10],
            ['funGetSize', () => ({ width: 10, height: 10 })],
        ].forEach(([key, ret]) => {
            it(`${name}之${key}中改寫opt.background者生效(同步與非同步回呼)`, async function() {
                let a = { background: '#ffffff' }
                a[key] = () => {
                    a.background = '#000000'
                    return ret()
                }
                assert.ok(await isBlack(await entries[name](fpIn, 'jpg', a)), 'sync')
                let b = { background: '#ffffff' }
                b[key] = async () => {
                    await Promise.resolve()
                    b.background = '#000000'
                    return ret()
                }
                assert.ok(await isBlack(await entries[name](fpIn, 'jpeg', b)), 'async')
            })
        })
        it(`${name}之回呼中改寫編碼選項者生效`, async function() {
            let base = await entries[name](fpGrad, 'jpg', { quality: 1, funGetWidth: () => 20 })
            let o = { quality: 90 }
            o.funGetWidth = () => {
                o.quality = 1
                return 20
            }
            assert.ok((await entries[name](fpGrad, 'jpg', o)).equals(base))
        })
    })

    //(1) 不可列舉之自有鍵
    names.forEach((name) => {
        it(`${name}讀取不可列舉之自有鍵background`, async function() {
            assert.ok(await isBlack(await entries[name](fpIn, 'jpg', hidden({ background: '#000000' }))))
        })
    })
    ;['proc', 'convert', 'resize', 'base64'].forEach((name) => {
        it(`${name}讀取不可列舉之自有鍵density`, async function() {
            assert.deepEqual(await dimsOf(await entries[name](fpSvg, 'png', hidden({ density: 144 }))), [1440, 720])
        })
    })
    namesCall.forEach((name) => {
        it(`${name}讀取不可列舉之自有鍵funGetWidth`, async function() {
            assert.deepEqual(await dimsOf(await entries[name](fpIn, 'png', hidden({ funGetWidth: () => 20 }))), [20, 15])
        })
    })

    //(2) 不採用之鍵
    let keysCrop = ['cropLeft', 'cropTop', 'cropWidth', 'cropHeight']
    let keysCall = ['funGetWidth', 'funGetHeight', 'funGetSize']
    let unused = {
        convert: [...keysCrop, ...keysCall, 'returnBase64'],
        resize: [...keysCrop, 'returnBase64'],
        crop: [...keysCrop, ...keysCall, 'returnBase64'],
        base64: [...keysCrop, 'returnBase64'],
    }
    Object.entries(unused).forEach(([name, keys]) => {
        keys.forEach((key) => {
            it(`${name}不讀取其不採用之鍵${key}`, async function() {
                let base = await entries[name](fpGrad, 'png', {})
                let nGet = 0
                let o = {
                    get [key]() {
                        nGet++
                        throw new Error('custom')
                    },
                }
                assert.ok((await entries[name](fpGrad, 'png', o)).equals(base), 'getter')
                assert.equal(nGet, 0)
                let valid = { returnBase64: name !== 'base64', funGetWidth: () => 10, funGetHeight: () => 10, funGetSize: () => ({ width: 10, height: 10 }) }
                for (let v of [valid[key] ?? 1, 'abc']) {
                    assert.ok((await entries[name](fpGrad, 'png', { [key]: v })).equals(base), 'value')
                }
            })
        })
    })

    //(2) 採用之寬鬆鍵讀取拋錯者視為未給, 不因轉傳編碼選項而再讀
    let unread = (key) => ({
        get [key]() {
            throw new Error('custom')
        },
    })
    names.forEach((name) => {
        it(`${name}之density、background讀取拋錯者視為未給`, async function() {
            for (let key of ['density', 'background']) {
                let base = await entries[name](fpIn, 'jpg', {})
                assert.ok((await entries[name](fpIn, 'jpg', unread(key))).equals(base), key)
            }
        })
    })
    it('proc之回呼鍵與returnBase64讀取拋錯者視為未給, 裁切鍵則拒絕', async function() {
        let base = await entries.proc(fpGrad, 'png', {})
        for (let key of [...keysCall, 'returnBase64']) {
            assert.ok((await entries.proc(fpGrad, 'png', unread(key))).equals(base), key)
        }
        for (let key of keysCrop) {
            await assert.rejects(() => wi.proc(fpGrad, `${dir}/none.png`, unread(key)), { message: `invalid opt.${key}: must be a valid number` })
        }
        assert.equal(fs.existsSync(`${dir}/none.png`), false)
    })

    //(2) debug、funLog不轉傳, 且未採用之鍵不產生警告
    it('convert於debug時對未採用之鍵不警告', async function() {
        let msgs = []
        let o = { debug: true, funLog: (msg) => msgs.push(msg), cropLeft: 'abc', funGetWidth: 5, returnBase64: 'yes' }
        await entries.convert(fpGrad, 'png', o)
        assert.deepEqual(msgs, [])
    })

    //(3) 編碼選項
    names.forEach((name) => {
        it(`${name}之編碼選項為undefined、null者同未給`, async function() {
            for (let [ext, key] of [['jpg', 'quality'], ['jpeg', 'quality'], ['png', 'compressionLevel'], ['webp', 'lossless'], ['tiff', 'quality']]) {
                let base = await entries[name](fpGrad, ext, {})
                for (let v of [undefined, null]) {
                    assert.ok((await entries[name](fpGrad, ext, { [key]: v })).equals(base), `${ext} ${key} ${v}`)
                }
            }
        })
        it(`${name}之編碼選項為false、0者照轉傳`, async function() {
            assert.ok(!(await entries[name](fpGrad, 'png', { compressionLevel: 0 })).equals(await entries[name](fpGrad, 'png', {})), '0')
            let a = await entries[name](fpGrad, 'webp', { lossless: false, quality: 1 })
            assert.ok(!a.equals(await entries[name](fpGrad, 'webp', {})), 'false')
        })
        it(`${name}之編碼選項讀取拋錯者以固定訊息拒絕`, async function() {
            await assert.rejects(() => entries[name](fpGrad, 'jpg', unread('quality')), { name: 'Error', message: 'invalid opt.quality: must be a readable value' })
            assert.equal(fs.existsSync(`${dir}/out${n}.jpg`), false)
        })
        it(`${name}之compressionLevel轉傳sharp`, async function() {
            let raw = await sharp(await entries[name](fpGrad, 'png', {})).png({ compressionLevel: 5, adaptiveFiltering: false, palette: false }).toBuffer()
            assert.ok((await entries[name](fpGrad, 'png', { compressionLevel: 5 })).equals(raw), 'level 5')
            assert.ok(!raw.equals(await entries[name](fpGrad, 'png', {})), 'default')
        })
    })

    //(4) 同一個opt改值後接續呼叫
    names.forEach((name) => {
        it(`${name}以同一個opt改值後接續呼叫, 各依呼叫當下之值`, async function() {
            let a1 = await entries[name](fpGrad, 'jpg', { quality: 1 })
            let a2 = await entries[name](fpGrad, 'jpg', { quality: 90 })
            let o = {}
            o.quality = 1
            let p1 = entries[name](fpGrad, 'jpg', o)
            o.quality = 90
            let p2 = entries[name](fpGrad, 'jpg', o)
            let [b1, b2] = await Promise.all([p1, p2])
            assert.ok(b1.equals(a1) && b2.equals(a2))
        })
        it(`${name}不改寫傳入之opt`, async function() {
            let o = Object.freeze({ quality: 50, compression: null, density: '96' })
            await entries[name](fpGrad, 'jpg', o)
            assert.deepEqual(o, { quality: 50, compression: null, density: '96' })
        })
    })

    //(5) 公開入口多給之引數不作為內部引數
    it('公開入口多給之引數不影響結果', async function() {
        let fix = { returnBase64: true, funGetWidth: () => 10, cropLeft: 0, cropTop: 0, cropWidth: 5, cropHeight: 5 }
        let fpOut = `${dir}/extra.png`
        for (let f of [() => wi.proc(fpGrad, fpOut, {}, fix), () => wi.convert(fpGrad, fpOut, {}, fix), () => wi.resize(fpGrad, fpOut, {}, fix)]) {
            assert.equal(await f(), 'ok')
            assert.deepEqual(await dimsOf(fs.readFileSync(fpOut)), [40, 30])
        }
        assert.equal(await wi.crop(fpGrad, 4, 3, 10, 8, fpOut, {}, fix), 'ok')
        assert.deepEqual(await dimsOf(fs.readFileSync(fpOut)), [10, 8])
        assert.equal(await wi.base64(fpGrad, 'png', {}, { returnBase64: false }), await wi.base64(fpGrad, 'png'))
    })
    it('公開物件只有五個函數', function() {
        assert.deepEqual(Object.keys(wi), names)
    })

    //(7)
    names.forEach((name) => {
        it(`${name}之編碼選項不可列舉者不轉傳, 讀取即拋錯者亦不觸發`, async function() {
            let base = await entries[name](fpGrad, 'jpg', {})
            assert.ok(!base.equals(await entries[name](fpGrad, 'jpg', { quality: 1 })), 'quality has no effect')
            assert.ok((await entries[name](fpGrad, 'jpg', hidden({ quality: 1 }))).equals(base), 'value')
            let o = Object.defineProperty({}, 'quality', {
                enumerable: false,
                get() {
                    throw new Error('custom')
                },
            })
            assert.ok((await entries[name](fpGrad, 'jpg', o)).equals(base), 'getter')
        })
    })

    //withProto, 於f執行期間在Object.prototype掛上可列舉之鍵; 只在呼叫至編碼前之同步區段內有其他讀取者受影響, 故以同一行程依序執行
    let withProto = async (key, value, writable, f) => {
        // eslint-disable-next-line no-extend-native
        Object.defineProperty(Object.prototype, key, { value, writable, enumerable: true, configurable: true })
        try {
            return await f()
        }
        finally {
            delete Object.prototype[key]
        }
    }
    let protos = [
        ['jpg', {}, 'quality', 1],
        ['jpg', {}, 'force', false],
        ['jpeg', {}, 'progressive', true],
        ['png', {}, 'compressionLevel', 0],
        ['png', {}, 'palette', true],
        ['webp', {}, 'effort', 0],
        ['webp', {}, 'force', false],
        ['avif', {}, 'effort', 0],
        ['avif', {}, 'bitdepth', 10],
        ['avif', {}, 'force', false],
        ['heif', {}, 'quality', 1],
        ['gif', {}, 'colours', 2],
        ['tiff', {}, 'resolutionUnit', 'cm'],
        ['tiff', {}, 'force', false],
        ['png', {}, 'limitInputPixels', 10],
        ['png', { funGetSize: () => ({ width: 20, height: 10 }) }, 'fit', 'contain'],
        ['png', { funGetWidth: () => 20 }, 'kernel', 'nearest'],
        ['png', { funGetHeight: () => 15 }, 'kernel', 'nearest'],
    ]
    protos.forEach(([ext, opt, key, value]) => {
        it(`輸出${ext}${Object.keys(opt).map((k) => `(${k})`).join('')}時, Object.prototype之${key}不影響結果`, async function() {
            let run = () => wi.proc(fpGrad, `${dir}/none.${ext}`, { returnBase64: true, ...opt })
            let base = await run()
            for (let writable of [true, false]) {
                assert.ok(await withProto(key, value, writable, run) === base, `writable=${writable}`)
            }
        })
    })

    it('輸出avif時固定以av1編碼, opt.compression不影響結果, 其他編碼選項有作用', async function() {
        let base = await entries.convert(fpGrad, 'avif', {})
        assert.equal((await sharp(base).metadata()).compression, 'av1')
        assert.ok((await entries.convert(fpGrad, 'avif', { compression: 'hevc' })).equals(base))
        assert.ok(!(await entries.convert(fpGrad, 'avif', { quality: 1 })).equals(base))
    })

    it('透明圖輸出jpg時, Object.prototype之force不影響壓平', async function() {
        let r = await withProto('force', false, true, () => entries.proc(fpIn, 'jpg', {}))
        assert.equal((await sharp(r).metadata()).format, 'jpeg')
        assert.ok(await isWhite(r))
    })

    //(8)
    it('opt.debug為true時以funLog回報非預期之值, 不為true者不回報', async function() {
        getOptReader.resetWarned()
        let calls = []
        let funLog = (...args) => {
            calls.push(args)
        }
        for (let debug of [undefined, false, 'true', 1]) {
            await wi.base64(fpGrad, 'png', { debug, funLog, density: '0x10' })
        }
        assert.deepEqual(calls, [])
        await wi.base64(fpGrad, 'png', { debug: true, funLog, density: '0x10' })
        assert.equal(calls.length, 1)
        let [msg, info] = calls[0]
        assert.equal(msg, '[w-image-proc proc] invalid opt.density: must be a valid number, using default 96')
        assert.deepEqual(info, { fn: 'w-image-proc proc', reason: 'invalid', key: 'density' })
    })

    //(6) background為null
    names.forEach((name) => {
        it(`${name}之background為undefined、null者為白底`, async function() {
            for (let ext of ['jpg', 'jpeg']) {
                for (let v of [undefined, null]) {
                    assert.ok(await isWhite(await entries[name](fpIn, ext, { background: v })), `${ext} ${v}`)
                }
            }
        })
    })

})
