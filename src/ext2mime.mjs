import get from 'lodash-es/get.js'
import getFileType from 'wsemi/src/getFileType.mjs'
import isestr from 'wsemi/src/isestr.mjs'


let ext2mime = (ext) => {
    //getFileType對表內未收錄之副檔名回傳null, 對非非空字串(含'')回傳全表, 兩者皆無acp而落預設
    let acp = get(getFileType(ext), 'acp')
    return isestr(acp) ? acp : 'application/octet-stream'
}


export default ext2mime
