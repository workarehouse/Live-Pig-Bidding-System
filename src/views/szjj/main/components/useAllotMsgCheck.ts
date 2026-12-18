import { unref, Ref } from 'vue'
import { useMessage } from '/@/hooks/web/useMessage'
import { renderEditCell } from '/@/components/Table/src/components/editable'
import type { BasicColumn } from '/@/components/Table'

const getRowKey = (row) => row.bidid ?? row.id
const normCnt = (v) => (v === null || v === undefined || v === '' ? null : Number(v))
const hasMsg = (row) => !!String(row.msg ?? '').trim()

// 手动分配头数与自动分配头数不一致（任一方为空、另一方有值也算不一致）
function isPigcntChanged(row) {
    return normCnt(row.pigcnt) !== normCnt(row.syspigcnt)
}

/**
 * 分配说明列的渲染：
 * - 自动分配（手动分配头数 = 自动分配头数）时只读显示
 * - 手动修改了分配头数后才可编辑
 * 注意：该列不要再配置 edit，否则 useColumns 会用 renderEditCell 覆盖这里的 customRender
 */
export function renderAllotMsgCell(column: BasicColumn, editable: Ref<boolean>) {
    const editRender = renderEditCell({ ...column, edit: true, editable: true })
    return (params) => (unref(editable) && isPigcntChanged(params.record) ? editRender(params) : params.text)
}

/**
 * 订单分配：手动分配头数(pigcnt) 与 自动分配头数(syspigcnt) 不一致时，必须填写分配说明
 * - init：加载分配数据时重置提醒状态，并记录各行原始分配头数和分配说明
 * - resolveMsg：修改头数后清空原分配说明，由用户重新填写；头数改回时恢复原说明
 * - remindOnChange：修改头数时提醒一次
 * - validate：提交前逐行检查，不通过返回 false
 */
export function useAllotMsgCheck() {
    const { createMessage } = useMessage()
    // 已提醒过的行，避免输入时每次按键都弹提示
    const remindedRows = new Set<any>()
    // 各行加载时的分配头数和分配说明
    const originRows = new Map<any, { pigcnt: number | null; msg: any }>()

    // 加载分配数据时重置状态（手动分配头数直接用后端返回的 pigcnt，不做改动）
    function init(rows: any[] = []) {
        remindedRows.clear()
        originRows.clear()
        rows.forEach((row) => originRows.set(getRowKey(row), { pigcnt: normCnt(row.pigcnt), msg: row.msg }))
    }

    // 返回修改头数后该行应有的分配说明
    function resolveMsg(row) {
        const origin = originRows.get(getRowKey(row))
        if (!origin) return row.msg
        // 与自动分配一致（该列只读）：恢复原说明
        if (!isPigcntChanged(row)) return origin.msg
        // 改回加载时的头数且未填写新说明：恢复原说明
        if (normCnt(row.pigcnt) === origin.pigcnt) return hasMsg(row) ? row.msg : origin.msg
        // 头数已修改：清空原说明，用户新填写的说明保留
        return row.msg === origin.msg ? '' : row.msg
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

    return { init, resolveMsg, remindOnChange, validate, getRowKey }
}
