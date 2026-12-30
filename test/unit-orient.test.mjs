import assert from 'assert/strict'
import fs from 'fs'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求(輸入圖片帶EXIF方向者, 例如手機直拍之照片):
//(1)處理前先依方向轉正: 五個入口之輸出皆等同以「已人工轉正之圖」為輸入者, 輸出不帶方向資訊
//(2)裁切座標、回呼所得之寬高皆以轉正後之圖計, 回呼所得之orientation為1(已轉正)
//(3)沒有方向資訊者與方向為1者輸出相同
describe('unit-orient', function() {

    let dir = './test/_tmp/unit-orient'
    let W = 40
    let H = 24

    //stored, 儲存之像素(列y、行x): 各像素值依位置而異
    let stored = Buffer.alloc(W * H * 3)
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            stored.set([x * 5 + 20, y * 9 + 10, x * 2 + y * 3], (y * W + x) * 3)
        }
    }

    //EXIF規格之Orientation: 儲存之第0列、第0行於畫面上之所在邊
    let sides = {
        1: ['top', 'left'],
        2: ['top', 'right'],
        3: ['bottom', 'right'],
        4: ['bottom', 'left'],
        5: ['left', 'top'],
        6: ['right', 'top'],
        7: ['right', 'bottom'],
        8: ['left', 'bottom'],
    }

    //toUpright, 依規格由儲存之像素算出畫面上應見之像素(不經sharp之轉正)
    let toUpright = (o) => {
        let [side0, side1] = sides[o]
        let swap = side0 === 'left' || side0 === 'right'
        let [width, height] = swap ? [H, W] : [W, H]
        let data = Buffer.alloc(stored.length)
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                let a = side0 === 'bottom' || side0 === 'right' ? H - 1 - y : y
                let b = side1 === 'right' || side1 === 'bottom' ? W - 1 - x : x
                let [vx, vy] = swap ? [a, b] : [b, a]
                stored.copy(data, (vy * width + vx) * 3, (y * W + x) * 3, (y * W + x) * 3 + 3)
            }
        }
        return { data, width, height }
    }

    let os = Object.keys(sides).map(Number)
    let fpOf = (o) => `${dir}/o${o}.png` //帶方向o
    let fpUp = (o) => `${dir}/up${o}.png` //人工轉正, 不帶方向

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        let rawStored = { raw: { width: W, height: H, channels: 3 } }
        for (let o of os) {
            fs.writeFileSync(fpOf(o), await sharp(stored, rawStored).withMetadata({ orientation: o }).png().toBuffer())
            let u = toUpright(o)
            fs.writeFileSync(fpUp(o), await sharp(u.data, { raw: { width: u.width, height: u.height, channels: 3 } }).png().toBuffer())
        }
        fs.writeFileSync(`${dir}/plain.png`, await sharp(stored, rawStored).png().toBuffer())
    })

    after(function() {
        fs.rmSync(dir, { recursive: true, force: true })
    })

    let n = 0
    let toFile = async (f) => {
        n++
        let fpOut = `${dir}/out${n}.png`
        assert.equal(await f(fpOut), 'ok')
        return fs.readFileSync(fpOut)
    }
    let entries = {
        proc: (fpInp, opt) => toFile((fpOut) => wi.proc(fpInp, fpOut, opt)),
        convert: (fpInp, opt) => toFile((fpOut) => wi.convert(fpInp, fpOut, opt)),
        resize: (fpInp, opt) => toFile((fpOut) => wi.resize(fpInp, fpOut, opt)),
        crop: (fpInp, opt) => toFile((fpOut) => wi.crop(fpInp, 3, 2, 9, 11, fpOut, opt)),
        base64: async (fpInp, opt) => Buffer.from((await wi.base64(fpInp, 'png', opt)).split(';base64,')[1], 'base64'),
    }

    let pixelsOf = async (buf) => {
        let { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        return { data, width: info.width, height: info.height }
    }

    it('測試資料確實帶方向, 且人工轉正之圖不帶方向', async function() {
        for (let o of os) {
            assert.equal((await sharp(fs.readFileSync(fpOf(o))).metadata()).orientation, o)
            assert.equal((await sharp(fs.readFileSync(fpUp(o))).metadata()).orientation, undefined)
        }
    })

    os.forEach((o) => {

        //(1)
        it(`方向${o}: convert輸出之像素為轉正後之圖, 不帶方向資訊`, async function() {
            let buf = await entries.convert(fpOf(o), {})
            let u = toUpright(o)
            let r = await pixelsOf(buf)
            assert.deepEqual([r.width, r.height], [u.width, u.height])
            assert.ok(r.data.equals(u.data), 'pixels differ')
            let m = await sharp(buf).metadata()
            assert.equal(m.orientation, undefined)
            assert.equal('exif' in m, false)
        })

        Object.keys(entries).forEach((name) => {
            it(`方向${o}: ${name}之輸出與以人工轉正之圖為輸入者相同`, async function() {
                assert.ok((await entries[name](fpOf(o), {})).equals(await entries[name](fpUp(o), {})), 'output differs')
            })
        })

        //(2)
        it(`方向${o}: 裁切座標以轉正後之圖計`, async function() {
            let u = toUpright(o)
            let r = await pixelsOf(await entries.crop(fpOf(o), {}))
            assert.deepEqual([r.width, r.height], [9, 11])
            for (let [x, y] of [[0, 0], [8, 0], [0, 10], [8, 10]]) {
                let i = ((y + 2) * u.width + x + 3) * 3
                assert.deepEqual([...r.data.subarray((y * 9 + x) * 3, (y * 9 + x) * 3 + 3)], [...u.data.subarray(i, i + 3)], `${x},${y}`)
            }
        })

        ;[
            ['funGetWidth', (mt) => mt.width / 2],
            ['funGetHeight', (mt) => mt.height / 2],
            ['funGetSize', (mt) => ({ width: mt.width / 2, height: mt.height / 4 })],
        ].forEach(([key, ret]) => {
            it(`方向${o}: ${key}所得之寬高為轉正後者且orientation為1, 縮小結果與以人工轉正之圖為輸入者相同`, async function() {
                let u = toUpright(o)
                let seen = null
                let opt = {
                    [key]: (mt) => {
                        seen = [mt.width, mt.height, mt.orientation]
                        return ret(mt)
                    },
                }
                let buf = await entries.resize(fpOf(o), opt)
                assert.deepEqual(seen, [u.width, u.height, 1])
                let m = await sharp(buf).metadata()
                assert.deepEqual([m.width, m.height], [u.width / 2, u.height / (key === 'funGetSize' ? 4 : 2)])
                assert.ok(buf.equals(await entries.resize(fpUp(o), { [key]: ret })), 'output differs')
            })
        })

        it(`方向${o}: 縮小與裁切並用者, 座標以轉正並縮小後之圖計`, async function() {
            let opt = { funGetWidth: (mt) => mt.width / 2, cropLeft: 1, cropTop: 2, cropWidth: 5, cropHeight: 6 }
            let buf = await entries.proc(fpOf(o), opt)
            assert.ok(buf.equals(await entries.proc(fpUp(o), opt)), 'output differs')
        })

    })

    //(2) 沒有方向資訊者不補
    it('沒有方向資訊之圖, 回呼所得之orientation維持未給', async function() {
        let seen = null
        await entries.resize(`${dir}/plain.png`, {
            funGetWidth: (mt) => {
                seen = mt
                return 10
            },
        })
        assert.deepEqual([seen.width, seen.height], [W, H])
        assert.equal(seen.orientation, undefined)
    })

    //(3)
    it('沒有方向資訊者與方向為1者輸出相同', async function() {
        for (let name of Object.keys(entries)) {
            assert.ok((await entries[name](`${dir}/plain.png`, {})).equals(await entries[name](fpOf(1), {})), name)
        }
    })

    //相機照片之格式: jpg為有損, 以各區塊之平均色比對
    it('jpg照片(方向6)轉jpg後為直立', async function() {
        let fpJpg = `${dir}/photo.jpg`
        //儲存為80x40, 左半紅右半藍; 方向6須順時針轉90度才是畫面所見, 故直立後上半紅下半藍
        let w = 80
        let h = 40
        let raw = Buffer.alloc(w * h * 3)
        for (let i = 0; i < w * h; i++) {
            raw[i * 3 + (i % w < w / 2 ? 0 : 2)] = 255
        }
        fs.writeFileSync(fpJpg, await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).withMetadata({ orientation: 6 }).jpeg({ quality: 100 }).toBuffer())
        let fpOut = `${dir}/photo-out.jpg`
        assert.equal(await wi.convert(fpJpg, fpOut), 'ok')
        let r = await pixelsOf(fs.readFileSync(fpOut))
        assert.deepEqual([r.width, r.height], [40, 80])
        let at = (x, y) => [...r.data.subarray((y * 40 + x) * 3, (y * 40 + x) * 3 + 3)]
        for (let x of [5, 35]) {
            let [a, b] = [at(x, 10), at(x, 70)]
            assert.ok(a[0] > 200 && a[2] < 60, `top ${a}`)
            assert.ok(b[2] > 200 && b[0] < 60, `bottom ${b}`)
        }
    })

})
