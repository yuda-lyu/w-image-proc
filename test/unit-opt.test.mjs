import assert from 'assert'
import fs from 'fs'
import vm from 'vm'
import sharp from 'sharp'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import wi from '../src/WImageProc.mjs'


//需求:
//(1)funGetWidth、funGetHeight、funGetSize之回值非正數(或非有效數字)時, 以固定訊息拒絕, 不交給sharp
//(2)回值與裁切值只收有效數字(十進位數字或數字字串), '0x10'、'Infinity'不再視為數字
//(3)opt只讀一般物件之自有屬性; 各鍵之非預期值視為未給而改用預設; 非一般物件或不可讀之opt於五個入口皆拒絕
//(4)crop之位置參數為必須參數, 非有效數字即拒絕, 不得改為不裁切而回成功
//(5)proc之裁切四鍵決定輸出內容: 給了而非有效數字即拒絕(先於讀檔), 不得視為未給而寫出未裁切之圖
//(6)給了任一裁切鍵而四鍵未齊即拒絕
describe('unit-opt', function() {

    let dir = './test/_tmp/unit-opt'
    let fpIn = `${dir}/in.png` //40x30, 透明
    let fpGrad = `${dir}/grad.png` //40x30, 不透明, 各像素值依位置而異(像素(x,y)=(x*5, y*7, x+y*2))
    let fpSvg = `${dir}/in.svg` //720x360(72dpi), density=96時為960x480

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        let buf = await sharp({ create: { width: 40, height: 30, channels: 4, background: { r: 200, g: 100, b: 50, alpha: 0 } } }).png().toBuffer()
        fs.writeFileSync(fpIn, buf)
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
    let nextOut = (ext = 'png') => {
        n++
        return `${dir}/out${n}.${ext}`
    }

    let dimsOf = async (fp) => {
        let m = await sharp(fs.readFileSync(fp)).metadata()
        return [m.width, m.height]
    }

    let runDims = async (opt, inp = fpIn) => {
        let fpOut = nextOut()
        await wi.proc(inp, fpOut, opt)
        return await dimsOf(fpOut)
    }

    let bads = [
        ['undefined', undefined],
        ['null', null],
        ['0', 0],
        ['負數', -1],
        ['空字串', ''],
        ['純空白', '  '],
        ['非數字字串', 'abc'],
        ['0x10', '0x10'],
        ['字串Infinity', 'Infinity'],
        ['Infinity', Infinity],
        ['-Infinity', -Infinity],
        ['NaN', NaN],
        ['布林', true],
        ['底線數字', '1_000'],
        ['超出浮點範圍之字串', '1e400'],
        ['包裝物件', Object(5)],
        ['陣列', [5]],
        ['物件', {}],
    ]

    //(1) 回呼回值: 固定訊息拒絕(不帶值), 不留輸出檔
    let msgW = 'invalid ret for funGetWidth: must be a positive number'
    let msgH = 'invalid ret for funGetHeight: must be a positive number'
    let msgSw = 'invalid ret.width for funGetSize: must be a positive number'
    let msgSh = 'invalid ret.height for funGetSize: must be a positive number'

    let rejectsWith = async (opt, message) => {
        let fpOut = nextOut()
        await assert.rejects(() => wi.proc(fpIn, fpOut, opt), { name: 'Error', message })
        assert.strictEqual(fs.existsSync(fpOut), false)
    }

    bads.forEach(([label, v]) => {
        it(`funGetWidth回${label}時拒絕`, async function() {
            await rejectsWith({ funGetWidth: () => v }, msgW)
        })
        it(`funGetHeight回${label}時拒絕`, async function() {
            await rejectsWith({ funGetHeight: () => v }, msgH)
        })
        it(`funGetSize之width為${label}時拒絕`, async function() {
            await rejectsWith({ funGetSize: () => ({ width: v, height: 10 }) }, msgSw)
        })
        it(`funGetSize之height為${label}時拒絕`, async function() {
            await rejectsWith({ funGetSize: () => ({ width: 10, height: v }) }, msgSh)
        })
    })

    it('funGetSize回undefined或null時拒絕', async function() {
        await rejectsWith({ funGetSize: () => undefined }, msgSw)
        await rejectsWith({ funGetSize: () => null }, msgSw)
    })

    it('非同步回呼回無效值時亦拒絕', async function() {
        await rejectsWith({ funGetWidth: async () => undefined }, msgW)
        await rejectsWith({ funGetHeight: async () => '0x10' }, msgH)
        await rejectsWith({ funGetSize: async () => ({ width: 10 }) }, msgSh)
    })

    it('公開入口resize與base64之回呼回值亦同一訊息', async function() {
        let fpOut = nextOut()
        await assert.rejects(() => wi.resize(fpIn, fpOut, { funGetWidth: () => undefined }), { message: msgW })
        assert.strictEqual(fs.existsSync(fpOut), false)
        await assert.rejects(() => wi.base64(fpIn, 'png', { funGetHeight: () => 0 }), { message: msgH })
    })

    //合法回值: 輸出尺寸與改前相同(數字字串轉數值、小數四捨五入)
    it('funGetWidth回數字字串、小數與Promise', async function() {
        assert.deepStrictEqual(await runDims({ funGetWidth: () => '20' }), [20, 15])
        assert.deepStrictEqual(await runDims({ funGetWidth: () => 20.4 }), [20, 15])
        assert.deepStrictEqual(await runDims({ funGetWidth: async () => 8 }), [8, 6])
        assert.deepStrictEqual(await runDims({ funGetWidth: () => 20 }), [20, 15])
    })

    it('funGetHeight回數字字串', async function() {
        assert.deepStrictEqual(await runDims({ funGetHeight: () => '12' }), [16, 12])
    })

    it('funGetSize回數字字串', async function() {
        assert.deepStrictEqual(await runDims({ funGetSize: () => ({ width: ' 20 ', height: '1.2e1' }) }), [20, 12])
        assert.deepStrictEqual(await runDims({ funGetSize: async () => ({ width: 10, height: 20 }) }), [10, 20])
    })

    //funGet*非函數視為未給(不變)
    it('funGetWidth非函數時視為未給', async function() {
        assert.deepStrictEqual(await runDims({ funGetWidth: 5, funGetHeight: 'a', funGetSize: {} }), [40, 30])
    })

    //(2)(5) 裁切值: 四者齊備方裁切; 給了而非有效數字即拒絕
    let cropKeys = ['cropLeft', 'cropTop', 'cropWidth', 'cropHeight']
    let cropOk = { cropLeft: 4, cropTop: 3, cropWidth: 10, cropHeight: 8 }

    it('裁切值全為有效數字或數字字串時照裁切', async function() {
        assert.deepStrictEqual(await runDims({ ...cropOk }), [10, 8])
        assert.deepStrictEqual(await runDims({ cropLeft: '4', cropTop: ' 3 ', cropWidth: '10', cropHeight: '8.4' }), [10, 8])
    })

    it('縮小與裁切並用時先縮小後裁切, 裁切座標以縮小後之圖計', async function() {
        let fpOut = nextOut()
        await wi.proc(fpGrad, fpOut, { funGetWidth: () => 20, cropLeft: 10, cropTop: 5, cropWidth: 10, cropHeight: 10 })
        assert.deepStrictEqual(await dimsOf(fpOut), [10, 10])
        //分兩次呼叫(先縮小, 再裁切)之結果相同
        let fpA = nextOut()
        let fpB = nextOut()
        await wi.resize(fpGrad, fpA, { funGetWidth: () => 20 })
        await wi.crop(fpA, 10, 5, 10, 10, fpB)
        assert.ok(fs.readFileSync(fpOut).equals(fs.readFileSync(fpB)))
        //座標超出縮小後之圖(20x15)者拒絕, 即使仍在原圖(40x30)內
        let fpNone = nextOut()
        await assert.rejects(() => wi.proc(fpGrad, fpNone, { funGetWidth: () => 20, cropLeft: 20, cropTop: 15, cropWidth: 10, cropHeight: 10 }))
        assert.strictEqual(fs.existsSync(fpNone), false)
    })

    it('裁切鍵全為null、undefined或未給時不裁切', async function() {
        assert.deepStrictEqual(await runDims({ cropLeft: null, cropTop: null, cropWidth: null, cropHeight: null }), [40, 30])
        assert.deepStrictEqual(await runDims({ cropLeft: undefined, cropHeight: undefined }), [40, 30])
        assert.deepStrictEqual(await runDims({}), [40, 30])
    })

    //(6)給了任一裁切鍵而四鍵未齊即拒絕(跨鍵依賴), 訊息指出第一個未給之鍵; 14種缺鍵組合全列
    let msgDep = (k) => `invalid opt.${k}: must be a valid number when any crop option is given`
    for (let mask = 1; mask < 15; mask++) {
        let given = cropKeys.filter((k, i) => mask & (1 << i))
        let missing = cropKeys.filter((k, i) => !(mask & (1 << i)))
        it(`只給${given.join('、')}時拒絕, 指出${missing[0]}`, async function() {
            let opt = {}
            for (let k of given) {
                opt[k] = cropOk[k]
            }
            let fpOut = nextOut()
            await assert.rejects(() => wi.proc(fpIn, fpOut, opt), { name: 'Error', message: msgDep(missing[0]) })
            assert.strictEqual(fs.existsSync(fpOut), false)
        })
    }

    it('未給之鍵寫為null或undefined時亦視為未給而拒絕', async function() {
        await assert.rejects(() => wi.proc(fpIn, nextOut(), { ...cropOk, cropHeight: null }), { message: msgDep('cropHeight') })
        await assert.rejects(() => wi.proc(fpIn, nextOut(), { ...cropOk, cropLeft: undefined }), { message: msgDep('cropLeft') })
        await assert.rejects(() => wi.proc(fpIn, nextOut(), { cropTop: 0 }), { message: msgDep('cropLeft') }) //0亦為已給
    })

    it('裁切鍵未齊之檢查先於讀取輸入檔與回呼', async function() {
        let reads = []
        let called = 0
        let readOrig = fs.readFileSync
        fs.readFileSync = (...args) => {
            reads.push(args[0])
            return readOrig(...args)
        }
        try {
            await assert.rejects(() => wi.proc(fpIn, nextOut(), {
                cropWidth: 10,
                funGetWidth: () => {
                    called++
                    return 10
                },
            }), { message: msgDep('cropLeft') })
        }
        finally {
            fs.readFileSync = readOrig
        }
        assert.strictEqual(reads.length, 0)
        assert.strictEqual(called, 0)
    })

    it('包裝函數之使用端只給部分裁切鍵照舊移除(不拒絕)', async function() {
        let a = nextOut()
        await wi.convert(fpIn, a, { cropLeft: 4 })
        assert.deepStrictEqual(await dimsOf(a), [40, 30])
        let b = nextOut()
        await wi.resize(fpIn, b, { cropTop: 3 })
        assert.deepStrictEqual(await dimsOf(b), [40, 30])
        assert.strictEqual((await wi.base64(fpIn, 'png', { cropWidth: 10 })).slice(0, 22), 'data:image/png;base64,')
        let c = nextOut()
        await wi.crop(fpIn, 4, 3, 10, 8, c, { cropLeft: 'abc' })
        assert.deepStrictEqual(await dimsOf(c), [10, 8])
    })

    let cropBads = [['0x10', '0x10'], ['字串Infinity', 'Infinity'], ['Infinity', Infinity], ['超出浮點範圍之字串', '1e400'], ['0b1', '0b1'], ['布林', true], ['非數字字串', 'abc'], ['空字串', ''], ['NaN', NaN], ['陣列', [5]], ['物件', {}]]
    cropKeys.forEach((k) => {
        cropBads.forEach(([label, v]) => {
            it(`proc之opt.${k}為${label}時拒絕, 不寫出檔`, async function() {
                let fpOut = nextOut()
                await assert.rejects(() => wi.proc(fpIn, fpOut, { ...cropOk, [k]: v }), { name: 'Error', message: `invalid opt.${k}: must be a valid number` })
                assert.strictEqual(fs.existsSync(fpOut), false)
            })
        })
        it(`proc只給無效之opt.${k}時亦拒絕`, async function() {
            await assert.rejects(() => wi.proc(fpIn, nextOut(), { [k]: 'abc' }), { message: `invalid opt.${k}: must be a valid number` })
        })
    })

    it('裁切鍵讀取即拋錯時拒絕', async function() {
        let o = {}
        Object.defineProperty(o, 'cropTop', {
            enumerable: true,
            get() {
                throw new Error('custom')
            },
        })
        await assert.rejects(() => wi.proc(fpIn, nextOut(), o), { message: 'invalid opt.cropTop: must be a valid number' })
    })

    it('裁切鍵之檢查先於讀取輸入檔與回呼', async function() {
        let reads = []
        let called = 0
        let readOrig = fs.readFileSync
        fs.readFileSync = (...args) => {
            reads.push(args[0])
            return readOrig(...args)
        }
        try {
            await assert.rejects(() => wi.proc(fpIn, nextOut(), {
                cropWidth: 'abc',
                funGetWidth: () => {
                    called++
                    return 10
                },
            }), { message: 'invalid opt.cropWidth: must be a valid number' })
        }
        finally {
            fs.readFileSync = readOrig
        }
        assert.strictEqual(reads.length, 0)
        assert.strictEqual(called, 0)
    })

    it('包裝函數convert、resize、base64照舊移除使用端之裁切鍵(無效值亦不拒絕)', async function() {
        let opt = { cropLeft: 'abc', cropTop: 'abc', cropWidth: 'abc', cropHeight: 'abc' }
        let a = nextOut()
        await wi.convert(fpIn, a, opt)
        assert.deepStrictEqual(await dimsOf(a), [40, 30])
        let b = nextOut()
        await wi.resize(fpIn, b, opt)
        assert.deepStrictEqual(await dimsOf(b), [40, 30])
        assert.strictEqual((await wi.base64(fpIn, 'png', opt)).slice(0, 22), 'data:image/png;base64,')
    })

    //(4) crop之位置參數
    let pos = ['left', 'top', 'width', 'height']
    let posBads = [['0x10', '0x10'], ['字串Infinity', 'Infinity'], ['Infinity', Infinity], ['NaN', NaN], ['undefined', undefined], ['null', null], ['非數字字串', 'abc'], ['空字串', ''], ['布林', true], ['陣列', [5]]]
    pos.forEach((name, i) => {
        posBads.forEach(([label, v]) => {
            it(`crop之${name}為${label}時拒絕, 不寫出未裁切之圖`, async function() {
                let args = [4, 3, 10, 8]
                args[i] = v
                let fpOut = nextOut()
                await assert.rejects(() => wi.crop(fpIn, ...args, fpOut), { name: 'Error', message: `invalid ${name}: must be a valid number` })
                assert.strictEqual(fs.existsSync(fpOut), false)
            })
        })
    })

    it('crop之位置參數為數字字串時輸出與數字相同, 且取自指定之位置', async function() {
        let fpA = nextOut()
        let fpB = nextOut()
        await wi.crop(fpGrad, 4, 3, 10, 8, fpA)
        await wi.crop(fpGrad, '4', ' 3 ', '10', '8.4', fpB)
        assert.deepStrictEqual(await dimsOf(fpA), [10, 8])
        assert.ok(fs.readFileSync(fpA).equals(fs.readFileSync(fpB)))
        let px = await sharp(fs.readFileSync(fpA)).removeAlpha().raw().toBuffer()
        assert.deepStrictEqual([...px.subarray(0, 3)], [20, 21, 10]) //原圖(4,3)之像素
        assert.deepStrictEqual([...px.subarray(px.length - 3)], [65, 70, 33]) //原圖(13,10)之像素
    })

    it('crop之位置參數於讀取輸入檔之前檢測', async function() {
        await assert.rejects(() => wi.crop(`${dir}/not-exist.png`, 'abc', 3, 10, 8, nextOut()), { message: 'invalid left: must be a valid number' })
    })

    //(2)(3) density
    it('density未給、null或非有效數字時為96', async function() {
        assert.deepStrictEqual(await runDims({}, fpSvg), [960, 480])
        assert.deepStrictEqual(await runDims({ density: null }, fpSvg), [960, 480])
        for (let v of ['0x10', 'abc', 'Infinity', Infinity, NaN, true, '1e400', [192]]) {
            assert.deepStrictEqual(await runDims({ density: v }, fpSvg), [960, 480], `density=${String(v)}`)
        }
    })

    it('density為數字字串時取其值, 小數四捨五入(輸出與改前相同)', async function() {
        assert.deepStrictEqual(await runDims({ density: '144' }, fpSvg), [1440, 720])
        assert.deepStrictEqual(await runDims({ density: 144 }, fpSvg), [1440, 720])
        assert.deepStrictEqual(await runDims({ density: 96.4 }, fpSvg), [960, 480])
        assert.deepStrictEqual(await runDims({ density: '96.4' }, fpSvg), [960, 480])
    })

    //(3) opt須為一般物件: 五個入口皆讀裁切嚴格鍵(或轉呼叫之), 非一般物件或不可讀之opt即拒絕
    let msgOpt = 'invalid opt: must be a readable object'

    let entries = [
        ['proc', (fpInp, fpOut, o) => wi.proc(fpInp, fpOut, o)],
        ['convert', (fpInp, fpOut, o) => wi.convert(fpInp, fpOut, o)],
        ['resize', (fpInp, fpOut, o) => wi.resize(fpInp, fpOut, o)],
        ['crop', (fpInp, fpOut, o) => wi.crop(fpInp, 4, 3, 10, 8, fpOut, o)],
        ['base64', (fpInp, fpOut, o) => wi.base64(fpInp, 'png', o)],
    ]

    //標籤與值; 值以函數產生, 避免斷言或標籤讀取不可讀之值
    let unreadables = [
        ['類別實例', () => new (class {
            constructor() {
                this.funGetWidth = () => 10
                this.cropLeft = 4
            }
        })()],
        ['空之類別實例', () => new (class {})()],
        ['原型鏈物件', () => Object.create({ funGetWidth: () => 10 })],
        ['陣列', () => []],
        ['Map', () => new Map()],
        ['Date', () => new Date(0)],
        ['函數', () => () => 1],
        ['字串', () => 'abc'],
        ['空字串', () => ''],
        ['數字0', () => 0],
        ['false', () => false],
        ['已撤銷之Proxy', () => {
            let rv = Proxy.revocable({}, {})
            rv.revoke()
            return rv.proxy
        }],
        ['判型即拋錯之Proxy', () => new Proxy({}, {
            getPrototypeOf() {
                throw new Error('custom')
            },
        })],
    ]

    entries.forEach(([name, f]) => {
        it(`${name}之非一般物件或不可讀opt即拒絕, 不寫出檔`, async function() {
            for (let [label, mk] of unreadables) {
                let fpOut = nextOut()
                await assert.rejects(() => f(fpGrad, fpOut, mk()), { name: 'Error', message: msgOpt }, `${name} ${label}`)
                assert.strictEqual(fs.existsSync(fpOut), false, `${name} ${label}`)
            }
        })
        it(`${name}之opt檢查先於存取輸入檔`, async function() {
            await assert.rejects(() => f(`${dir}/not-exist.png`, nextOut(), []), { message: msgOpt })
        })
        it(`${name}之opt為未給、null、一般物件(含原型為null、他realm)時照常`, async function() {
            let nul = Object.create(null)
            for (let o of [undefined, null, {}, nul, vm.runInNewContext('({})')]) {
                await f(fpGrad, nextOut(), o)
            }
        })
    })

    let bytesOf = async (f, ext) => {
        let fpOut = nextOut(ext)
        await f(fpOut)
        return fs.readFileSync(fpOut)
    }

    //每一格式各有一個轉傳點: 一般物件之編碼選項確實轉傳
    let encsOf = {
        png: { compressionLevel: 0 },
        jpg: { quality: 1 },
        jpeg: { quality: 1 },
        webp: { lossless: false, quality: 1 },
        avif: { quality: 1 },
        heif: { quality: 1 },
        gif: { colours: 2 },
        tiff: { quality: 1 },
    }
    Object.entries(encsOf).forEach(([ext, encs]) => {
        it(`proc之一般物件編碼選項轉傳至${ext}`, async function() {
            let base = await bytesOf((fp) => wi.proc(fpGrad, fp, {}), ext)
            assert.ok(!base.equals(await bytesOf((fp) => wi.proc(fpGrad, fp, { ...encs }), ext)))
        })
    })

    it('一般物件(含原型為null者)之編碼選項照轉傳', async function() {
        let o = Object.create(null)
        o.quality = 1
        for (let opt of [{ quality: 1 }, o]) {
            let baseConv = await bytesOf((fp) => wi.convert(fpGrad, fp), 'jpg')
            assert.ok(!baseConv.equals(await bytesOf((fp) => wi.proc(fpGrad, fp, opt), 'jpg')), 'proc')
            assert.ok(!baseConv.equals(await bytesOf((fp) => wi.convert(fpGrad, fp, opt), 'jpg')), 'convert')
            assert.ok(!baseConv.equals(await bytesOf((fp) => wi.resize(fpGrad, fp, opt), 'jpg')), 'resize')
            let baseCrop = await bytesOf((fp) => wi.crop(fpGrad, 4, 3, 10, 8, fp), 'jpg')
            assert.ok(!baseCrop.equals(await bytesOf((fp) => wi.crop(fpGrad, 4, 3, 10, 8, fp, opt), 'jpg')), 'crop')
            assert.notStrictEqual(await wi.base64(fpGrad, 'jpg', opt), await wi.base64(fpGrad, 'jpg'), 'base64')
        }
    })

    //一般物件亦只讀自有屬性: 鍵暫時掛於Object.prototype(結束即移除), 不得生效
    let withProto = async (k, v, f) => {
        // eslint-disable-next-line no-extend-native
        Object.defineProperty(Object.prototype, k, { configurable: true, enumerable: false, writable: true, value: v })
        try {
            return await f()
        }
        finally {
            delete Object.prototype[k]
        }
    }

    it('一般物件之opt不讀原型上之鍵', async function() {
        let fp = {
            funGetWidth: [() => 10, [40, 30]],
            funGetHeight: [() => 12, [40, 30]],
            funGetSize: [() => ({ width: 10, height: 12 }), [40, 30]],
            density: [192, [960, 480]],
        }
        for (let [k, [v, dims]] of Object.entries(fp)) {
            assert.deepStrictEqual(await withProto(k, v, () => runDims({}, k === 'density' ? fpSvg : fpIn)), dims, k)
        }
        //裁切鍵: 原型上之鍵不讀, 其餘三鍵自有即屬未齊而拒絕
        for (let k of cropKeys) {
            let own = { ...cropOk }
            delete own[k]
            await assert.rejects(() => withProto(k, cropOk[k], () => runDims(own)), { message: msgDep(k) }, k)
        }
        let fpOut = nextOut()
        assert.strictEqual(await withProto('returnBase64', true, () => wi.proc(fpIn, fpOut, {})), 'ok')
        let fpJpg = nextOut('jpg')
        await withProto('background', '#000000', () => wi.proc(fpIn, fpJpg, {}))
        assert.ok((await firstPixel(fpJpg)).every((v) => v > 245))
    })

    it('opt為null或Object.create(null)時照常', async function() {
        assert.deepStrictEqual(await runDims(null), [40, 30])
        let o = Object.create(null)
        o.funGetWidth = () => 10
        assert.deepStrictEqual(await runDims(o), [10, 8])
    })

    it('opt.debug時警告非預期之鍵, 訊息不帶值', async function() {
        getOptReader.resetWarned()
        let msgs = []
        let funLog = (msg) => {
            msgs.push(msg)
        }
        await runDims({ debug: true, funLog, density: '0x10', returnBase64: 'yes', funGetWidth: 987654, funGetHeight: 987654, funGetSize: 987654 })
        let all = msgs.join('\n')
        assert.ok(all.includes('invalid opt.density: must be a valid number, using default 96'), all)
        assert.ok(all.includes('invalid opt.returnBase64: must be a boolean, using default false'), all)
        for (let k of ['funGetWidth', 'funGetHeight', 'funGetSize']) {
            assert.ok(all.includes(`invalid opt.${k}: must be a function, using default null`), `${k}\n${all}`)
        }
        assert.ok(!all.includes('0x10') && !all.includes('yes') && !all.includes('987654'), all)
    })

    it('returnBase64非布林時視為false而寫檔', async function() {
        let fpOut = nextOut()
        let r = await wi.proc(fpIn, fpOut, { returnBase64: 'true' })
        assert.strictEqual(r, 'ok')
        assert.strictEqual(fs.existsSync(fpOut), true)
    })

    it('returnBase64為true時回傳data URL且不寫檔', async function() {
        let fpOut = nextOut()
        let r = await wi.proc(fpIn, fpOut, { returnBase64: true })
        assert.strictEqual(r.slice(0, 22), 'data:image/png;base64,')
        assert.strictEqual(fs.existsSync(fpOut), false)
    })

    //background(jpg之透明底色)仍依opt
    let firstPixel = async (fp) => {
        let r = await sharp(fs.readFileSync(fp)).raw().toBuffer()
        return [r[0], r[1], r[2]]
    }

    it('回呼中改寫opt.background者照舊生效(編碼時才讀)', async function() {
        let a = nextOut('jpg')
        let o = { background: '#ffffff' }
        o.funGetWidth = () => {
            o.background = '#000000'
            return 10
        }
        await wi.proc(fpIn, a, o)
        assert.ok((await firstPixel(a)).every((v) => v < 10))
        let b = nextOut('jpeg')
        let p = {}
        p.funGetHeight = async () => {
            p.background = '#000000'
            return 12
        }
        await wi.proc(fpIn, b, p)
        assert.ok((await firstPixel(b)).every((v) => v < 10))
    })

    it('jpg之background未給為白、給#000000為黑', async function() {
        let a = nextOut('jpg')
        let b = nextOut('jpg')
        let c = nextOut('jpeg')
        await wi.proc(fpIn, a, {})
        await wi.proc(fpIn, b, { background: '#000000' })
        await wi.proc(fpIn, c, { background: '#000000' })
        assert.ok((await firstPixel(a)).every((v) => v > 245))
        assert.ok((await firstPixel(b)).every((v) => v < 10))
        assert.ok((await firstPixel(c)).every((v) => v < 10))
    })

})
