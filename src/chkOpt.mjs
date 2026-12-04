import isPlainObj from 'wsemi/src/isPlainObj.mjs'


//opt須為一般物件或未給(undefined、null), 非一般物件或判型即拋錯者(不可讀)即拒絕
//五個入口皆讀裁切嚴格鍵(proc)或轉呼叫之(convert、resize、crop、base64), 故皆套用
let chkOpt = (opt) => {
    if (opt !== undefined && opt !== null && !isPlainObj(opt)) {
        throw new Error('invalid opt: must be a readable object')
    }
}


export default chkOpt
