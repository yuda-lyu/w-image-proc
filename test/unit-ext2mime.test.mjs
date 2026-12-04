import assert from 'assert'
import fs from 'fs'
import ext2mime from '../src/ext2mime.mjs'
import wi from '../src/WImageProc.mjs'


//需求: returnBase64之data URL, 其MIME須與輸出內容相符(含avif、tiff、tif、jpe); 無對應者為application/octet-stream
//getFileType於副檔名為''(或非字串)時回傳全表、未收錄者回傳null, 兩者皆須落預設
describe('unit-ext2mime', function() {

    let octet = 'application/octet-stream'

    let kp = [
        ['png', 'image/png'],
        ['jpg', 'image/jpeg'],
        ['jpeg', 'image/jpeg'],
        ['jpe', 'image/jpeg'],
        ['gif', 'image/gif'],
        ['svg', 'image/svg+xml'],
        ['webp', 'image/webp'],
        ['avif', 'image/avif'],
        ['tiff', 'image/tiff'],
        ['tif', 'image/tiff'],
        ['bmp', 'image/bmp'],
        ['AVIF', 'image/avif'],
        ['Png', 'image/png'],
    ]
    kp.forEach(([ext, mime]) => {
        it(`ext2mime('${ext}')回傳${mime}`, function() {
            assert.strictEqual(ext2mime(ext), mime)
        })
    })

    let ds = [
        ['空字串', ''],
        ['未給', undefined],
        ['null', null],
        ['數字', 5],
        ['物件', {}],
        ['raw(表內未收錄)', 'raw'],
        ['未知副檔名', 'xyz'],
        ['原型鏈名稱', 'constructor'],
    ]
    ds.forEach(([label, ext]) => {
        it(`ext2mime(${label})回傳預設`, function() {
            assert.strictEqual(ext2mime(ext), octet)
        })
    })

    //端到端: 公開入口base64之data URL, 其宣告之MIME與解碼後內容之檔頭一致
    let isPng = (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    let isJpg = (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    let isGif = (b) => b.subarray(0, 4).toString('latin1') === 'GIF8'
    let isWebp = (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'
    let isAvif = (b) => b.subarray(4, 12).toString('latin1') === 'ftypavif'
    let isTiff = (b) => b.subarray(0, 4).equals(Buffer.from([0x49, 0x49, 0x2a, 0x00])) || b.subarray(0, 4).equals(Buffer.from([0x4d, 0x4d, 0x00, 0x2a]))

    let es = [
        ['png', 'image/png', isPng],
        ['jpg', 'image/jpeg', isJpg],
        ['jpeg', 'image/jpeg', isJpg],
        ['jpe', 'image/jpeg', isJpg],
        ['gif', 'image/gif', isGif],
        ['webp', 'image/webp', isWebp],
        ['avif', 'image/avif', isAvif],
        ['tiff', 'image/tiff', isTiff],
        ['tif', 'image/tiff', isTiff],
        ['AVIF', 'image/avif', isAvif],
    ]
    es.forEach(([ext, mime, isContent]) => {
        it(`base64(.., '${ext}')之data URL為${mime}且內容相符`, async function() {
            let r = await wi.base64('./test/cocktail.png', ext, { funGetWidth: () => 40 })
            let head = `data:${mime};base64,`
            assert.strictEqual(r.slice(0, head.length), head)
            let b = Buffer.from(r.slice(head.length), 'base64')
            assert.ok(isContent(b), `content of ${ext} does not match ${mime}`)
        })
    })

    //proc之returnBase64亦同一條路徑
    it('proc(returnBase64)之avif亦標image/avif', async function() {
        let r = await wi.proc('./test/cocktail.png', './test/_tmp/unit-ext2mime/o.avif', { returnBase64: true, funGetWidth: () => 40 })
        assert.strictEqual(r.slice(0, 'data:image/avif;base64,'.length), 'data:image/avif;base64,')
        assert.strictEqual(fs.existsSync('./test/_tmp/unit-ext2mime/o.avif'), false) //returnBase64不寫檔
    })

})
