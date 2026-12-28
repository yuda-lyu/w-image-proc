import isPlainObj from 'wsemi/src/isPlainObj.mjs'


//opt須為一般物件或未給(undefined、null), 非一般物件或判型即拋錯者(不可讀)即拒絕
//proc讀裁切嚴格鍵故須拒絕; convert、resize、crop、base64不讀該等鍵而與proc共用procCore, 收拒相同
let chkOpt = (opt) => {
    if (opt !== undefined && opt !== null && !isPlainObj(opt)) {
        throw new Error('invalid opt: must be a readable object')
    }
}


export default chkOpt
