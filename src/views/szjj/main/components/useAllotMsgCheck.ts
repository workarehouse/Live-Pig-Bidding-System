import { useMessage } from '/@/hooks/web/useMessage'

/**
 * 订单分配：自动分配的头数被手动修改时，必须填写分配说明
 * - init：加载分配数据时记录后端带回的原始头数
 * - remindOnChange：修改头数时提醒一次
 * - validate：提交前逐行检查，不通过返回 false
 */
export function useAllotMsgCheck() {
    const { createMessage } = useMessage()
    // 后端带回的原始分配头数（只记录有值的行）
    const origPigcntMap = new Map<any, number>()
    // 已提醒过的行，避免输入时每次按键都弹提示
    const remindedRows = new Set<any>()

    const getRowKey = (row) => row.bidid ?? row.id
    const normCnt = (v) => (v === null || v === undefined || v === '' ? null : Number(v))
    const hasMsg = (row) => !!String(row.msg ?? '').trim()

    function isPigcntChanged(row) {
        const key = getRowKey(row)
        return origPigcntMap.has(key) && normCnt(row.pigcnt) !== origPigcntMap.get(key)
    }

    function init(rows: any[] = []) {
        origPigcntMap.clear()
        remindedRows.clear()
        rows.forEach((row) => {
            const cnt = normCnt(row.pigcnt)
            cnt !== null && origPigcntMap.set(getRowKey(row), cnt)
        })
    }

    function remindOnChange(row) {
        if (!row || !isPigcntChanged(row) || hasMsg(row)) return
        const key = getRowKey(row)
        if (remindedRows.has(key)) return
        remindedRows.add(key)
        createMessage.warning(`${row.bidusrnam ?? ''} 的分配头数已修改，请填写分配说明`)
    }

    function validate(rows: any[] = []) {
        const invalid = rows.filter((row) => isPigcntChanged(row) && !hasMsg(row))
        if (invalid.length) {
            createMessage.error(`以下客户修改了分配头数，请填写分配说明：${invalid.map((row) => row.bidusrnam).join('、')}`)
            return false
        }
        return true
    }

    return { init, remindOnChange, validate, getRowKey }
}
