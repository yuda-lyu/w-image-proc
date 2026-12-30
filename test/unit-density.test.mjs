import assert from 'assert/strict'
import fs from 'fs'
import sharp from 'sharp'
import wi from '../src/WImageProc.mjs'


//需求:
//(1)向量圖之回呼所得之寬高, 為該圖依opt.density(未給為96)實際點陣化之尺寸, 即與未縮小之輸出相同
//(2)點陣圖之寬高與density無關
//(3)density無法使用時於回呼之前即拒絕
describe('unit-density', function() {

    let dir = './test/_tmp/unit-density'
    let fpSvg = `${dir}/in.svg` //720x360(72dpi)

    before(async function() {
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(fpSvg, '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="360"><rect width="720" height="360" fill="#f00"/></svg>', 'utf8')
        for (let ext of ['png', 'jpg', 'webp', 'gif', 'tiff', 'avif']) {
            fs.writeFileSync(`${dir}/in.${ext}`, await sharp({ create: { width: 40, height: 30, channels: 3, background: '#48a' } }).withMetadata({ density: 300 }).toFormat(ext).toBuffer())
        }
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
    let dimsOf = async (buf) => {
        let m = await sharp(buf).metadata()
        return [m.width, m.height]
    }
    //採用回呼之入口
    let entries = {
        proc: (fpInp, opt) => toFile((fpOut) => wi.proc(fpInp, fpOut, opt)),
        resize: (fpInp, opt) => toFile((fpOut) => wi.resize(fpInp, fpOut, opt)),
        base64: async (fpInp, opt) => Buffer.from((await wi.base64(fpInp, 'png', opt)).split(';base64,')[1], 'base64'),
    }

    //density: 720x360(72dpi)之圖應點陣化之尺寸
    let cases = [
        ['未給', {}, [960, 480]],
        ['為72', { density: 72 }, [720, 360]],
        ['為144', { density: 144 }, [1440, 720]],
        ['為非有效數字', { density: '0x10' }, [960, 480]],
    ]

    Object.keys(entries).forEach((name) => {
        cases.forEach(([label, optDen, [w, h]]) => {

            //(1)
            it(`${name}之density${label}時, svg回呼所得之寬高為${w}x${h}, 與未縮小之輸出相同`, async function() {
                let seen = []
                let see = (ret) => (mt) => {
                    seen.push([mt.width, mt.height])
                    return ret(mt)
                }
                let half = await entries[name](fpSvg, { ...optDen, funGetWidth: see((mt) => mt.width / 2) })
                let quarter = await entries[name](fpSvg, { ...optDen, funGetHeight: see((mt) => mt.height / 4) })
                let same = await entries[name](fpSvg, { ...optDen, funGetSize: see((mt) => ({ width: mt.width, height: mt.height })) })
                assert.deepEqual(seen, [[w, h], [w, h], [w, h]])
                assert.deepEqual(await dimsOf(half), [w / 2, h / 2])
                assert.deepEqual(await dimsOf(quarter), [w / 4, h / 4])
                assert.deepEqual(await dimsOf(same), [w, h])
                assert.ok(same.equals(await entries[name](fpSvg, optDen)), 'same size but output differs')
            })

        })
    })

    //(2)
    ;['png', 'jpg', 'webp', 'gif', 'tiff', 'avif'].forEach((ext) => {
        it(`${ext}之回呼所得之寬高與density無關`, async function() {
            for (let [label, optDen] of cases) {
                let seen = null
                let buf = await entries.resize(`${dir}/in.${ext}`, {
                    ...optDen,
                    funGetWidth: (mt) => {
                        seen = [mt.width, mt.height]
                        return mt.width / 2
                    },
                })
                assert.deepEqual(seen, [40, 30], label)
                assert.deepEqual(await dimsOf(buf), [20, 15], label)
            }
        })
    })

    //(3)
    it('density超出sharp之值域時拒絕, 不呼叫回呼, 不寫出檔', async function() {
        let nCall = 0
        let fpOut = `${dir}/none.png`
        await assert.rejects(() => wi.resize(fpSvg, fpOut, {
            density: 0,
            funGetWidth: () => {
                nCall++
                return 10
            },
        }), /density/)
        assert.equal(nCall, 0)
        assert.equal(fs.existsSync(fpOut), false)
    })

})
