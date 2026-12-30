import assert from 'assert/strict'
import fs from 'fs'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求: 未給編碼選項時採本套件之預設(README〈Breaking changes〉與規則帳本R-OPT-01), 期望值由直接呼叫sharp並明給全部選項產生;
//      另以改變其中一項之輸出不同, 證明比對分辨得出該項
describe('unit-default', function() {

    let dir = './test/_tmp/unit-default'
    let fpIn = `${dir}/in.png` //64x48, 半透明漸層加細節, 各像素值依位置而異
    let buf = null

    before(async function() {
        fs.rmSync(dir, { recursive: true, force: true })
        fs.mkdirSync(dir, { recursive: true })
        let raw = Buffer.alloc(64 * 48 * 4)
        for (let y = 0; y < 48; y++) {
            for (let x = 0; x < 64; x++) {
                raw.set([x * 4, y * 5, (x * y * 7) % 256, 128 + x], (y * 64 + x) * 4)
            }
        }
        buf = await sharp(raw, { raw: { width: 64, height: 48, channels: 4 } }).png().toBuffer()
        fs.writeFileSync(fpIn, buf)
    })
    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let toJpeg = (opt) => sharp(buf).flatten({ background: '#fff' }).jpeg({ quality: 100, chromaSubsampling: '4:2:0', ...opt }).toBuffer()
    let cases = {
        jpg: [toJpeg, { quality: 99 }, { quality: 80 }, { chromaSubsampling: '4:4:4' }, { progressive: true }],
        jpeg: [toJpeg, { quality: 99 }, { quality: 80 }, { chromaSubsampling: '4:4:4' }, { progressive: true }],
        png: [(opt) => sharp(buf).png({ compressionLevel: 9, adaptiveFiltering: false, palette: false, ...opt }).toBuffer(), { compressionLevel: 6 }, { palette: true }],
        webp: [(opt) => sharp(buf).webp({ quality: 100, alphaQuality: 100, lossless: true, ...opt }).toBuffer(), { lossless: false }],
        avif: [(opt) => sharp(buf).avif({ quality: 50, lossless: false, chromaSubsampling: '4:2:0', ...opt }).toBuffer(), { quality: 49 }, { chromaSubsampling: '4:4:4' }],
        heif: [(opt) => sharp(buf).heif({ compression: 'av1', ...opt }).toBuffer(), { quality: 40 }],
        gif: [(opt) => sharp(buf).gif({ effort: 7, ...opt }).toBuffer(), { colours: 4 }],
        tiff: [(opt) => sharp(buf).tiff({ quality: 100, compression: 'jpeg', predictor: 'horizontal', pyramid: false, tile: false, ...opt }).toBuffer(), { quality: 80 }, { compression: 'lzw' }],
    }
    Object.entries(cases).forEach(([ext, [f, ...others]]) => {
        it(`輸出${ext}而未給編碼選項時, 採本套件之預設`, async function() {
            let fpOut = `${dir}/o.${ext}`
            await wi.convert(fpIn, fpOut)
            let r = fs.readFileSync(fpOut)
            assert.ok(r.equals(await f({})), 'default')
            for (let o of others) {
                assert.ok(!r.equals(await f(o)), `not distinguishable: ${JSON.stringify(o)}`)
            }
        })
    })

    //sharp於mozjpeg為true時會一併開啟overshootDeringing, 本套件之預設為false故仍不開啟; 用邊緣分明之圖才看得出差異
    it('輸出jpg而給mozjpeg為true時, 未給之overshootDeringing仍採本套件之預設', async function() {
        let svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#fff"/><path d="M5 5L50 20L20 55Z" fill="#000"/></svg>')
        let bufEdge = await sharp(svg).png().toBuffer()
        let fpEdge = `${dir}/edge.png`
        fs.writeFileSync(fpEdge, bufEdge)
        let f = (opt) => sharp(bufEdge).flatten({ background: '#fff' }).jpeg({ quality: 50, mozjpeg: true, ...opt }).toBuffer()
        let fpOut = `${dir}/edge.jpg`
        await wi.convert(fpEdge, fpOut, { quality: 50, mozjpeg: true })
        let r = fs.readFileSync(fpOut)
        assert.ok(r.equals(await f({ overshootDeringing: false })), 'default')
        assert.ok(!r.equals(await f({})), 'not distinguishable')
    })

})
