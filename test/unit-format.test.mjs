import assert from 'assert'
import fs from 'fs'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求: 不支援之輸出格式(bmp、heic)回sharp之錯誤、不寫出檔;
//heif缺sharp之必要選項compression, 給定預設'av1'(本機之libvips只能編出AV1), 其餘編碼選項照轉傳;
//data URL之MIME依實際輸出之格式(heif以AV1編碼者為image/avif, 編碼選項force為false而保留輸入格式者依輸入格式); 寫檔時格式與副檔名不同者維持寫出
describe('unit-format', function() {

    let dir = './test/_tmp/unit-format'
    let fpGrad = `${dir}/grad.png`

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

    it('副檔名為原型鏈上之名稱(constructor)時回sharp之不支援格式錯誤, 不寫出檔', async function() {
        let fpOut = `${dir}/o.constructor`
        await assert.rejects(() => wi.convert(fpGrad, fpOut), /for format but received constructor/)
        assert.strictEqual(fs.existsSync(fpOut), false)
        await assert.rejects(() => wi.base64(fpGrad, 'constructor'), /for format but received constructor/)
    })

    ;['bmp', 'BMP'].forEach((ext) => {
        it(`輸出${ext}回sharp之不支援格式錯誤, 不寫出檔`, async function() {
            let fpOut = `${dir}/o.${ext}`
            await assert.rejects(() => wi.convert(fpGrad, fpOut), /for format but received bmp/)
            assert.strictEqual(fs.existsSync(fpOut), false)
            await assert.rejects(() => wi.base64(fpGrad, ext), /for format but received bmp/)
        })
    })

    it('輸出heic(HEVC)不支援, reject且不寫出檔', async function() {
        let fpOut = `${dir}/o.heic`
        await assert.rejects(() => wi.convert(fpGrad, fpOut))
        assert.strictEqual(fs.existsSync(fpOut), false)
        await assert.rejects(() => wi.base64(fpGrad, 'heic'))
    })

    let checkHeif = async (buf) => {
        let m = await sharp(buf).metadata()
        assert.strictEqual(m.format, 'heif')
        assert.strictEqual(m.compression, 'av1')
        assert.deepStrictEqual([m.width, m.height], [40, 30])
    }

    it('convert輸出heif', async function() {
        let fpOut = `${dir}/o.heif`
        let r = await wi.convert(fpGrad, fpOut)
        assert.strictEqual(r, 'ok')
        await checkHeif(fs.readFileSync(fpOut))
    })

    ;['heif', 'HEIF'].forEach((ext) => {
        it(`base64輸出${ext}之data URL為image/avif(內容以AV1編碼)`, async function() {
            let r = await wi.base64(fpGrad, ext)
            let head = 'data:image/avif;base64,'
            assert.strictEqual(r.slice(0, head.length), head)
            await checkHeif(Buffer.from(r.slice(head.length), 'base64'))
        })
    })

    //force為false時sharp保留輸入圖片之格式
    let isFmt = {
        png: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
        jpg: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
        webp: (b) => b.subarray(8, 12).toString('latin1') === 'WEBP',
        gif: (b) => b.subarray(0, 4).toString('latin1') === 'GIF8',
        tiff: (b) => ['II*\0', 'MM\0*'].includes(b.subarray(0, 4).toString('latin1')),
        avif: (b) => b.subarray(4, 12).toString('latin1') === 'ftypavif',
    }
    let mimes = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', tiff: 'image/tiff', avif: 'image/avif' }
    Object.keys(isFmt).forEach((extInp) => {
        it(`force為false而輸入為${extInp}時, data URL之MIME與內容皆為${extInp}; 寫檔維持寫出`, async function() {
            let fpInp = `${dir}/inp.${extInp}`
            await wi.convert(fpGrad, fpInp)
            for (let ext of ['png', 'jpg', 'webp', 'avif', 'heif', 'gif', 'tiff']) {
                let r = await wi.base64(fpInp, ext, { force: false })
                let head = `data:${mimes[extInp]};base64,`
                assert.strictEqual(r.slice(0, head.length), head, ext)
                assert.ok(isFmt[extInp](Buffer.from(r.slice(head.length), 'base64')), ext)
                assert.strictEqual(await wi.proc(fpInp, `${dir}/none.${ext}`, { force: false, returnBase64: true }), r, ext)
                let fpOut = `${dir}/force.${ext}`
                assert.strictEqual(await wi.convert(fpInp, fpOut, { force: false }), 'ok', ext)
                assert.ok(isFmt[extInp](fs.readFileSync(fpOut)), ext)
            }
        })
    })

    it('compression給undefined或null時仍取預設av1', async function() {
        let base = await wi.base64(fpGrad, 'heif')
        assert.strictEqual(await wi.base64(fpGrad, 'heif', { compression: undefined }), base)
        assert.strictEqual(await wi.base64(fpGrad, 'heif', { compression: null }), base)
    })

    it('heif之編碼選項照轉傳(quality、lossless), 可覆寫compression', async function() {
        let a = await wi.base64(fpGrad, 'heif', { quality: 1 })
        let b = await wi.base64(fpGrad, 'heif', { quality: 100 })
        let c = await wi.base64(fpGrad, 'heif', { lossless: true })
        assert.notStrictEqual(a, b)
        assert.notStrictEqual(b, c)
        await assert.rejects(() => wi.base64(fpGrad, 'heif', { compression: 'jpeg' }), /compression/)
    })

})
