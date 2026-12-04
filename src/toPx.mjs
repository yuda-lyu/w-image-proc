import isenum from 'wsemi/src/isenum.mjs'
import cint from 'wsemi/src/cint.mjs'


//像素值之上限, sharp之resize寬高(1~100000000)與extract座標、寬高(0~100000000)皆以此為上限
let PX_MAX = 100000000


//檢測並四捨五入為像素整數, 訊息不帶值:
//v須通過isenum(v, spec), 否則訊息之種類描述為desc; 四捨五入後須在[min, PX_MAX]
let toPx = (v, name, desc, min, spec) => {
    if (!isenum(v, spec)) {
        throw new Error(`invalid ${name}: must be ${desc}`)
    }
    let n = cint(v)
    if (n < min || n > PX_MAX) {
        throw new Error(`invalid ${name}: must be a number that rounds to an integer from ${min} to ${PX_MAX}`)
    }
    return n
}


export default toPx
