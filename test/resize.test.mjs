import _ from 'lodash-es'
import w from 'wsemi'
import assert from 'assert'
import wi from '../src/WImageProc.mjs'


describe('resize', function() {

    let test = async () => {

        let hashs = []
        let hashsTrue = []

        let pre = 'test'
        let key = 'resize'

        let ts = []
        _.each(['png', 'svg'], (extIn) => {
            _.each([
                {
                    ext: 'jpg',
                },
                {
                    ext: 'webp',
                },
                {
                    ext: 'png',
                    opt: {
                        compressionLevel: 9, //標準輸出檔之壓縮等級(同預設)
                    },
                },
            ], (o) => {
                ts.push({
                    in: {
                        ext: extIn,
                    },
                    out: {
                        ...o,
                    },
                })
            })
        })

        await w.pmSeries(ts, async (t) => {
            // console.log('t', t)

            let fpIn = `./test/cocktail.${t.in.ext}`
            let fpOut = `./test/cocktail_${pre}_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
            let fpOutTrue = `./test/cocktail_true_${key}[${t.in.ext}_to_${t.out.ext}].${t.out.ext}`
            let opt = {
                ..._.get(t, 'out.opt', {}),
                funGetWidth: (mt) => {
                // console.log('mt', mt)
                    return mt.width / 2
                }
            }
            await wi.resize(fpIn, fpOut, opt)
            // console.log(t, r)

            hashs.push(await w.fsGetFileBasicHash(fpOut))
            hashsTrue.push(await w.fsGetFileBasicHash(fpOutTrue))

            w.fsDeleteFile(fpOut)

        })

        return {
            hashs,
            hashsTrue,
        }
    }
    // await test()
    //     .catch((err) => {
    //         console.log(err)
    //     })

    it('resize', async function() {
        let m = await test()
        let r = m.hashs
        let rr = m.hashsTrue
        assert.strict.deepEqual(r, rr)
    })

})
