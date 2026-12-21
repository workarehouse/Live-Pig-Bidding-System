<template>
    <BasicModal
        v-bind="$attrs"
        @register="register"
        title="订单信息"
        @visible-change="handleVisibleChange"
        :width="1360"
        :height="500"
        cancelText="关闭"
        :centered="false"
        @ok="saveData"
        :show-ok-btn="saveflg"
    >
        <Description title="猪源信息" :collapseOptions="{ canExpand: false }" :column="2" :data="mainData" :schema="schema_desc" :width="850" />

        <!--<a-button type="primary" @click="closeModal" class="mr-2"> 从内部关闭弹窗 </a-button>
    <a-button type="primary" @click="setModalProps"> 从内部修改title </a-button>-->

        <Description
            title="竞价概况"
            :collapseOptions="{ canExpand: false }"
            :column="2"
            :data="bidData"
            :schema="schema_bid"
            :width="850"
            v-if="bidData.price"
        />

        <BasicTable @register="registerOrdTable" @edit-change="saveRowData" />
    </BasicModal>
</template>
<script lang="ts">
import { defineComponent, ref, nextTick } from 'vue'
import { BasicModal, useModalInner } from '/@/components/Modal'

import { Description, DescItem, useDescription } from '/@/components/Description/index'
import { getallotinfo, saveAllotInfo } from '../SzjjBusiMain.api'
import { BasicTable, useTable, BasicColumn } from '/@/components/Table'
import { Console } from 'console'
import { useAllotMsgCheck, renderAllotMsgCell } from '../../main/components/useAllotMsgCheck'

const saveflg = ref(true)
// Emits声明
// const emit = defineEmits(['register','success']);
const schema_desc: DescItem[] = [
    {
        field: 'farmerName',
        label: '猪场'
    },
    {
        field: 'pignam',
        label: '品种',
        render: (curVal, data) => {
            return `${curVal}`
        }
    },
    {
        field: 'pigcnt',
        label: '数量'
    },
    {
        field: 'avgwgt',
        label: '均重'
    },
    {
        field: 'beginPrice',
        label: '底价'
    },
    {
        field: 'incprice',
        label: '加价幅度'
    },
    {
        field: 'beginDatetime',
        label: '竞拍时间',
        render: (curVal, data) => {
            //return `${data.beginDatetime}~${data.endDatetime?"":data.endDatetime.substring(0, 10)}`;
            if (!data.beginDatetime || !data.endDatetime) return ''
            else {
                return data.beginDatetime + '~' + data.endDatetime.substring(11, 16)
            }
        }
    },
    {
        field: 'createTime',
        label: '发布时间'
    }
]
const schema_bid: DescItem[] = [
    {
        field: 'price',
        label: '最高出价'
    },
    {
        field: 'cnt',
        label: '参拍客户',
        render(val, data) {
            return val + ' 家'
        }
    }
]

const ordTableSchema: BasicColumn[] = [
    {
        title: '排名',
        width: 50,
        dataIndex: 'bidord',
        align: 'center'
    },
    {
        title: '客户名称',
        width: 100,
        dataIndex: 'bidusrnam',
        align: 'left'
    },
    {
        title: '出价时间',
        width: 80,
        dataIndex: 'credat',
        align: 'center',
        customRender: ({ record }) => {
            let str = record.credat
            return str.substring(11, 16)
        }
    },
    {
        title: '出价',
        width: 80,
        dataIndex: 'bidprice',
        align: 'right'
    },
    {
        title: '出价数量',
        width: 80,
        dataIndex: 'bidpigcnt',
        align: 'right'
    },
    {
        title: '最低可接受头数',
        width: 150,
        dataIndex: 'minpigcnt',
        align: 'center'
    },
    {
        title: '自动分配头数',
        width: 110,
        dataIndex: 'syspigcnt',
        align: 'center'
    },
    {
        title: '手动分配头数',
        width: 190,
        dataIndex: 'pigcnt',
        align: 'center',
        editRule: true,
        editComponent: 'InputNumber',
        editComponentProps: { precision: 0, placeholder: '生猪头数' },
        edit: saveflg,
        editable: saveflg
    },
    {
        title: '分配说明',
        width: 340,
        dataIndex: 'msg',
        align: 'center',
        // 自动分配时只读，手动修改头数后才可编辑（不要加 edit，否则会覆盖 customRender）
        customRender: renderAllotMsgCell(
            { dataIndex: 'msg', align: 'center', editComponentProps: { placeholder: '已修改分配头数, 请填写分配说明' } },
            saveflg
        )
    },
    {
        title: '客户需求',
        width: 350,
        dataIndex: 'custreq',
        editComponentProps: { placeholder: '客户需求' },
        align: 'center',
        edit: saveflg,
        editable: saveflg
    }
    // {
    //     title: '小计1',
    //     width: 80,
    //     dataIndex: 'amt',
    //     align: 'right'
    // }
]
var formData = { auctid: 0, dts: [] }
export default defineComponent({
    components: { BasicModal, Description, BasicTable },
    props: {
        userData: { type: Object }
    },
    setup(props) {
        const mainData = ref({})
        const bidData = ref({})
        const ordTableData = ref([])
        const allotCheck = useAllotMsgCheck()

        const [registerOrdTable, { updateTableDataRecord }] = useTable({
            title: '订单分配',
            columns: ordTableSchema,
            pagination: false,
            dataSource: ordTableData,
            showIndexColumn: false,
            scroll: { y: 300 }
        })

        const [register, { setModalProps, closeModal }] = useModalInner((data) => {
            data && onDataReceive(data)
        })

        async function onDataReceive(data) {
            console.log('Data Received', data)

            const resp_data = await getallotinfo({ id: data.record.id }, null)
            console.log(JSON.stringify(resp_data))
            mainData.value = resp_data
            allotCheck.init(resp_data.dtlst)
            ordTableData.value = resp_data.dtlst
            formData.auctid = data.record.id
            formData.dts = resp_data.dtlst
            saveflg.value = resp_data.state != 'Y'

            if (resp_data.bestBid) {
                bidData.value = { price: resp_data.bestBid.price, cnt: resp_data.dtlst ? resp_data.dtlst.length : 0 }
            } else {
                bidData.value = {}
            }

            // 方式1;
            // setFieldsValue({
            //   field2: data.data,
            //   field1: data.info,
            // });

            // // 方式2
            //modelRef.value = { field2: resp_data.farmerName, field1: resp_data.pignam };

            // setProps({
            //   model:{ field2: data.data, field1: data.info }
            // })
        }

        function handleVisibleChange(v) {
            v && props.userData && nextTick(() => onDataReceive(props.userData))
        }
        async function saveData() {
            console.log('*********************************')
            console.log('-----formData----' + JSON.stringify(formData))

            // 自动分配的头数被修改过的行，必须填写分配说明
            if (!allotCheck.validate(formData.dts)) return

            const resp_data = await saveAllotInfo(formData, null)

            console.log('-----formData----' + JSON.stringify(resp_data))
            //关闭弹窗
            closeModal()
        }
        function saveRowData({ column, value, record }) {
            //修改表单数据
            for (var i = 0; i < formData.dts.length; i++) {
                let rowdata = formData.dts[i]

                if (record.id) {
                    // 按ID查
                    if (record.id == rowdata.id) {
                        rowdata[column.dataIndex] = value
                        break
                    }
                } else {
                    //按bidid查
                    if (record.bidid == rowdata.bidid) {
                        rowdata[column.dataIndex] = value
                        break
                    }
                }

                console.log('-------rowdata----' + rowdata)
            }

            if (column.dataIndex === 'pigcnt') {
                const key = allotCheck.getRowKey(record)
                const row = formData.dts.find((row) => allotCheck.getRowKey(row) === key)
                if (row) {
                    // 修改头数后清空分配说明让用户填写，改回原头数时恢复；同步到表格行，使分配说明列切换可编辑/只读
                    row.msg = allotCheck.resolveMsg(row)
                    updateTableDataRecord(record.key, { pigcnt: row.pigcnt, msg: row.msg })
                }
                allotCheck.remindOnChange(row)

                console.log('-------record----' + JSON.stringify(record))
                const {
                    editValueRefs: { amt, pigcnt }
                } = record
                amt.value = pigcnt.value * 100
            }

            /*if(column.dataIndex=='pigcnt'){
          record['pigcnt']=value;
        }
        if(column.dataIndex=='msg'){
          record['msg']=value;
        }*/

            console.log('-------record----' + JSON.stringify(record))
            console.log('-----------' + JSON.stringify(formData))
        }

        return {
            register,
            handleVisibleChange,
            saveData,
            saveRowData,
            closeModal,
            saveflg,
            schema_desc,
            schema_bid,
            mainData,
            bidData,
            registerOrdTable,
            ordTableSchema,
            ordTableData
        }
    }
})
</script>
