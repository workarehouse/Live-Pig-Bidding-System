import { useMessage } from '/@/hooks/web/useMessage'

/**
 * 订单分配：手动分配头数(pigcnt) 与 自动分配头数(syspigcnt) 不一致时，必须填写分配说明
 * - init：加载分配数据时重置提醒状态
 * - remindOnChange：修改头数时提醒一次
 * - validate：提交前逐行检查，不通过返回 false
 */
export function useAllotMsgCheck() {
    const { createMessage } = useMessage()
    // 已提醒过的行，避免输入时每次按键都弹提示
    const remindedRows = new Set<any>()

    const getRowKey = (row) => row.bidid ?? row.id
    const normCnt = (v) => (v === null || v === undefined || v === '' ? null : Number(v))
    const hasMsg = (row) => !!String(row.msg ?? '').trim()

    // 手动分配头数与自动分配头数不一致（任一方为空、另一方有值也算不一致）
    function isPigcntChanged(row) {
        return normCnt(row.pigcnt) !== normCnt(row.syspigcnt)
    }

    // 加载分配数据时重置提醒状态（手动分配头数直接用后端返回的 pigcnt，不做改动）
    function init() {
        remindedRows.clear()
    }

    function remindOnChange(row) {
        if (!row || !isPigcntChanged(row) || hasMsg(row)) return
        const key = getRowKey(row)
        if (remindedRows.has(key)) return
        remindedRows.add(key)
        createMessage.warning(`${row.bidusrnam ?? ''} 的分配头数与自动分配不一致，请填写分配说明`)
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
