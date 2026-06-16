import { useState, useEffect, useMemo } from 'react'
import {
  Table,
  Tabs,
  Card,
  Button,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Tag,
  Space,
  Progress,
  Alert,
  Typography,
  message,
  Popconfirm,
  Row,
  Col,
  Descriptions,
  Switch,
  Statistic
} from 'antd'
import {
  PlusOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  WarningOutlined,
  ReloadOutlined,
  ShoppingCartOutlined,
  HistoryOutlined,
  ToolOutlined,
  InboxOutlined,
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  UserOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import { maintenanceService } from '@/services/maintenanceService'
import { approvalService } from '@/services/approvalService'
import type {
  MaintenanceWorkOrder,
  Equipment,
  SparePart,
  EngineeringTeam,
  WorkOrderStatus,
  PurchaseRequest,
  Employee
} from '@/types'

const { Title, Text } = Typography
const { Option } = Select
const { TabPane } = Tabs

const statusColors: Record<WorkOrderStatus, string> = {
  open: 'blue',
  in_progress: 'orange',
  completed: 'green',
  cancelled: 'default'
}

const statusLabels: Record<WorkOrderStatus, string> = {
  open: '待处理',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消'
}

const orderTypeLabels: Record<MaintenanceWorkOrder['type'], string> = {
  preventive: '预防性',
  corrective: '报修',
  emergency: '紧急'
}

const orderTypeColors: Record<MaintenanceWorkOrder['type'], string> = {
  preventive: 'blue',
  corrective: 'orange',
  emergency: 'red'
}

const priorityLabels: Record<MaintenanceWorkOrder['priority'], string> = {
  low: '低',
  medium: '中',
  high: '高',
  critical: '紧急'
}

const priorityColors: Record<MaintenanceWorkOrder['priority'], string> = {
  low: 'default',
  medium: 'blue',
  high: 'orange',
  critical: 'red'
}

const equipmentStatusColors: Record<Equipment['status'], string> = {
  operational: 'green',
  needs_maintenance: 'orange',
  under_maintenance: 'blue',
  broken: 'red'
}

const equipmentStatusLabels: Record<Equipment['status'], string> = {
  operational: '运行中',
  needs_maintenance: '需维保',
  under_maintenance: '维保中',
  broken: '故障'
}

const purchaseStatusColors: Record<PurchaseRequest['status'], string> = {
  pending: 'orange',
  approved: 'blue',
  rejected: 'red',
  completed: 'green'
}

const purchaseStatusLabels: Record<PurchaseRequest['status'], string> = {
  pending: '待审批',
  approved: '已批准',
  rejected: '已拒绝',
  completed: '已完成'
}

interface WorkOrderWithDetails extends MaintenanceWorkOrder {
  equipmentName: string
  teamName: string
}

interface ReorderRecord {
  id: string
  partName: string
  quantity: number
  date: string
}

function Maintenance() {
  const [workOrders, setWorkOrders] = useState<WorkOrderWithDetails[]>([])
  const [equipment, setEquipment] = useState<Equipment[]>([])
  const [spareParts, setSpareParts] = useState<SparePart[]>([])
  const [engineeringTeams, setEngineeringTeams] = useState<EngineeringTeam[]>([])
  const [reorderRecords, setReorderRecords] = useState<ReorderRecord[]>([])
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseRequest[]>([])
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null)
  const [currentTeam, setCurrentTeam] = useState<EngineeringTeam | null>(null)

  const [statusFilter, setStatusFilter] = useState<string>()
  const [priorityFilter, setPriorityFilter] = useState<string>()
  const [purchaseStatusFilter, setPurchaseStatusFilter] = useState<string>()
  const [teamFilter, setTeamFilter] = useState<string>()
  const [onlyMyTeam, setOnlyMyTeam] = useState(false)

  const [createOrderModalVisible, setCreateOrderModalVisible] = useState(false)
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [completeModalVisible, setCompleteModalVisible] = useState(false)
  const [equipmentDetailVisible, setEquipmentDetailVisible] = useState(false)
  const [reorderModalVisible, setReorderModalVisible] = useState(false)
  const [reorderHistoryVisible, setReorderHistoryVisible] = useState(false)
  const [createCorrectiveModalVisible, setCreateCorrectiveModalVisible] = useState(false)
  const [purchaseRequestModalVisible, setPurchaseRequestModalVisible] = useState(false)
  const [purchaseDetailModalVisible, setPurchaseDetailModalVisible] = useState(false)
  const [adjustmentModalVisible, setAdjustmentModalVisible] = useState(false)
  const [approvalModalVisible, setApprovalModalVisible] = useState(false)

  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrderWithDetails | null>(null)
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null)
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null)
  const [selectedPartForReorder, setSelectedPartForReorder] = useState<SparePart | null>(null)
  const [selectedEquipmentForOrder, setSelectedEquipmentForOrder] = useState<Equipment | null>(null)
  const [selectedPurchaseRequest, setSelectedPurchaseRequest] = useState<PurchaseRequest | null>(null)
  const [selectedPartForPurchase, setSelectedPartForPurchase] = useState<SparePart | null>(null)
  const [approvalType, setApprovalType] = useState<'approve' | 'reject'>('approve')

  const [usedParts, setUsedParts] = useState<{ partId: string; quantity: number }[]>([])

  const [createOrderForm] = Form.useForm()
  const [completeForm] = Form.useForm()
  const [reorderForm] = Form.useForm()
  const [correctiveForm] = Form.useForm()
  const [purchaseRequestForm] = Form.useForm()
  const [adjustmentForm] = Form.useForm()
  const [approvalForm] = Form.useForm()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const allWorkOrders = db.getAll('maintenanceWorkOrders')
    const allEquipment = db.getAll('equipment')
    const allSpareParts = db.getAll('spareParts')
    const allTeams = db.getAll('engineeringTeams')
    const allPurchaseRequests = db.getAll('purchaseRequests')
    const employees = db.getAll('employees')
    const currentEmp = employees[0] || null

    let team: EngineeringTeam | null = null
    if (currentEmp) {
      team = allTeams.find(t => t.memberIds.includes(currentEmp.id)) || null
    }

    const workOrdersWithDetails: WorkOrderWithDetails[] = allWorkOrders.map(order => {
      const equip = allEquipment.find(e => e.id === order.equipmentId)
      const t = allTeams.find(t => t.id === order.assignedTeamId)
      return {
        ...order,
        equipmentName: equip?.name || '未知设备',
        teamName: t?.name || '未分配'
      }
    })

    setWorkOrders(workOrdersWithDetails)
    setEquipment(allEquipment)
    setSpareParts(allSpareParts)
    setEngineeringTeams(allTeams)
    setPurchaseRequests(allPurchaseRequests as PurchaseRequest[])
    setCurrentEmployee(currentEmp as Employee | null)
    setCurrentTeam(team)
  }

  const lowInventoryParts = useMemo(() => {
    return maintenanceService.getLowInventoryParts()
  }, [spareParts])

  const filteredWorkOrders = useMemo(() => {
    let filtered = [...workOrders]
    if (statusFilter) {
      filtered = filtered.filter(o => o.status === statusFilter)
    }
    if (priorityFilter) {
      filtered = filtered.filter(o => o.priority === priorityFilter)
    }
    if (teamFilter) {
      filtered = filtered.filter(o => o.assignedTeamId === teamFilter)
    }
    if (onlyMyTeam && currentTeam) {
      filtered = filtered.filter(o => o.assignedTeamId === currentTeam.id)
    }
    return filtered.sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())
  }, [workOrders, statusFilter, priorityFilter, teamFilter, onlyMyTeam, currentTeam])

  const filteredPurchaseRequests = useMemo(() => {
    let filtered = [...purchaseRequests]
    if (purchaseStatusFilter) {
      filtered = filtered.filter(r => r.status === purchaseStatusFilter)
    }
    return filtered.sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())
  }, [purchaseRequests, purchaseStatusFilter])

  const isSupervisor = useMemo(() => {
    return currentEmployee?.role === 'manager'
  }, [currentEmployee])

  const statistics = useMemo(() => {
    const counts: Record<WorkOrderStatus, number> = {
      open: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0
    }
    workOrders.forEach(order => {
      counts[order.status]++
    })
    return counts
  }, [workOrders])

  const purchaseStatistics = useMemo(() => {
    const counts: Record<PurchaseRequest['status'], number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      completed: 0
    }
    purchaseRequests.forEach(req => {
      counts[req.status]++
    })
    return counts
  }, [purchaseRequests])

  const getInventoryStatus = (part: SparePart) => {
    if (part.quantity === 0) return { label: '缺货', color: 'red' }
    if (part.quantity <= part.reorderLevel) return { label: '低库存', color: 'orange' }
    return { label: '正常', color: 'green' }
  }

  const handleGenerateWorkOrders = () => {
    const orders = maintenanceService.generateWorkOrders()
    if (orders.length > 0) {
      message.success(`成功生成 ${orders.length} 条维保工单`)
      loadData()
    } else {
      message.info('当前没有需要生成维保工单的设备')
    }
  }

  const handleStartWorkOrder = (orderId: string) => {
    const success = maintenanceService.startWorkOrder(orderId)
    if (success) {
      message.success('工单已开始')
      loadData()
    } else {
      message.error('工单状态不允许开始')
    }
  }

  const handleCompleteWorkOrder = async () => {
    try {
      const values = await completeForm.validateFields()
      if (!selectedWorkOrder) return

      const success = maintenanceService.completeWorkOrder(
        selectedWorkOrder.id,
        values.actualCost,
        usedParts
      )

      if (success) {
        message.success('工单已完成')
        setCompleteModalVisible(false)
        setUsedParts([])
        completeForm.resetFields()
        loadData()
      } else {
        message.error('完成工单失败')
      }
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
    }
  }

  const handleCreateCorrectiveOrder = async () => {
    try {
      const values = await correctiveForm.validateFields()
      const order = maintenanceService.createCorrectiveOrder(
        values.equipmentId,
        values.description,
        values.priority
      )
      if (order) {
        message.success('报修工单创建成功')
        setCreateCorrectiveModalVisible(false)
        correctiveForm.resetFields()
        setSelectedEquipmentForOrder(null)
        loadData()
      }
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
    }
  }

  const handleReorderPart = async () => {
    try {
      const values = await reorderForm.validateFields()
      if (!selectedPartForReorder) return

      const success = maintenanceService.reorderPart(selectedPartForReorder.id, values.quantity)
      if (success) {
        const record: ReorderRecord = {
          id: db.generateId(),
          partName: selectedPartForReorder.name,
          quantity: values.quantity,
          date: dayjs().toISOString()
        }
        setReorderRecords(prev => [record, ...prev])
        message.success('补货成功')
        setReorderModalVisible(false)
        reorderForm.resetFields()
        loadData()
      } else {
        message.error('补货失败')
      }
    } catch (error) {
      console.error(error)
    }
  }

  const handleViewOrderDetail = (order: WorkOrderWithDetails) => {
    setSelectedWorkOrder(order)
    setDetailModalVisible(true)
  }

  const handleViewEquipmentDetail = (equip: Equipment) => {
    setSelectedEquipment(equip)
    setEquipmentDetailVisible(true)
  }

  const handleCreateOrderFromEquipment = (equip: Equipment) => {
    setSelectedEquipmentForOrder(equip)
    correctiveForm.setFieldsValue({
      equipmentId: equip.id,
      priority: 'medium'
    })
    setCreateCorrectiveModalVisible(true)
  }

  const handleOpenCompleteModal = (order: WorkOrderWithDetails) => {
    setSelectedWorkOrder(order)
    setUsedParts([])
    setCompleteModalVisible(true)
  }

  const handleOpenReorderModal = (part: SparePart) => {
    setSelectedPartForReorder(part)
    reorderForm.setFieldsValue({
      quantity: part.reorderLevel * 2
    })
    setReorderModalVisible(true)
  }

  const handleViewPartHistory = (part: SparePart) => {
    setSelectedPart(part)
    setReorderHistoryVisible(true)
  }

  const handleOpenPurchaseRequestModal = (part: SparePart) => {
    setSelectedPartForPurchase(part)
    purchaseRequestForm.setFieldsValue({
      quantity: part.reorderLevel * 2,
      reason: ''
    })
    setPurchaseRequestModalVisible(true)
  }

  const handleCreatePurchaseRequest = async () => {
    try {
      const values = await purchaseRequestForm.validateFields()
      if (!selectedPartForPurchase || !currentEmployee) return

      const request = maintenanceService.createPurchaseRequest(
        selectedPartForPurchase.id,
        values.quantity,
        values.reason,
        currentEmployee.id
      )

      if (request) {
        message.success('采购申请已提交')
        setPurchaseRequestModalVisible(false)
        purchaseRequestForm.resetFields()
        setSelectedPartForPurchase(null)
        loadData()
      } else {
        message.error('提交采购申请失败')
      }
    } catch (error) {
      console.error(error)
    }
  }

  const handleViewPurchaseDetail = (request: PurchaseRequest) => {
    setSelectedPurchaseRequest(request)
    setPurchaseDetailModalVisible(true)
  }

  const handleOpenApprovalModal = (request: PurchaseRequest, type: 'approve' | 'reject') => {
    setSelectedPurchaseRequest(request)
    setApprovalType(type)
    approvalForm.resetFields()
    setApprovalModalVisible(true)
  }

  const handleApprovePurchase = async () => {
    try {
      const values = await approvalForm.validateFields()
      if (!selectedPurchaseRequest || !currentEmployee) return

      const success = maintenanceService.approvePurchaseRequest(
        selectedPurchaseRequest.id,
        currentEmployee.id,
        values.comments
      )

      if (success) {
        message.success('采购申请已批准')
        setApprovalModalVisible(false)
        loadData()
      } else {
        message.error('批准失败')
      }
    } catch (error) {
      console.error(error)
    }
  }

  const handleRejectPurchase = async () => {
    try {
      const values = await approvalForm.validateFields()
      if (!selectedPurchaseRequest || !currentEmployee) return

      const success = maintenanceService.rejectPurchaseRequest(
        selectedPurchaseRequest.id,
        currentEmployee.id,
        values.comments
      )

      if (success) {
        message.success('采购申请已拒绝')
        setApprovalModalVisible(false)
        loadData()
      } else {
        message.error('拒绝失败')
      }
    } catch (error) {
      console.error(error)
    }
  }

  const handleCompletePurchase = (requestId: string) => {
    const success = maintenanceService.completePurchaseRequest(requestId)
    if (success) {
      message.success('入库成功，库存已更新')
      loadData()
    } else {
      message.error('入库失败')
    }
  }

  const handleOpenAdjustmentModal = (order: WorkOrderWithDetails) => {
    setSelectedWorkOrder(order)
    adjustmentForm.resetFields()
    setAdjustmentModalVisible(true)
  }

  const handleRequestAdjustment = async () => {
    try {
      const values = await adjustmentForm.validateFields()
      if (!selectedWorkOrder || !currentEmployee) return

      const requestedChanges: Record<string, any> = {}
      if (values.description) {
        requestedChanges.description = values.description
      }
      if (values.priority) {
        requestedChanges.priority = values.priority
      }

      approvalService.requestAdjustment(
        'maintenance',
        selectedWorkOrder.id,
        currentEmployee.id,
        requestedChanges,
        values.reason
      )

      message.success('调整申请已提交')
      setAdjustmentModalVisible(false)
      adjustmentForm.resetFields()
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message)
      }
    }
  }

  const addUsedPart = (partId: string, quantity: number) => {
    const existing = usedParts.find(p => p.partId === partId)
    if (existing) {
      setUsedParts(prev =>
        prev.map(p =>
          p.partId === partId ? { ...p, quantity: p.quantity + quantity } : p
        )
      )
    } else {
      setUsedParts(prev => [...prev, { partId, quantity }])
    }
  }

  const removeUsedPart = (partId: string) => {
    setUsedParts(prev => prev.filter(p => p.partId !== partId))
  }

  const workOrderColumns: ColumnsType<WorkOrderWithDetails> = [
    {
      title: '设备名称',
      dataIndex: 'equipmentName',
      key: 'equipmentName',
      width: 150,
      fixed: 'left'
    },
    {
      title: '工单类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: MaintenanceWorkOrder['type']) => (
        <Tag color={orderTypeColors[type]}>{orderTypeLabels[type]}</Tag>
      )
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 80,
      render: (priority: MaintenanceWorkOrder['priority']) => (
        <Tag color={priorityColors[priority]}>{priorityLabels[priority]}</Tag>
      )
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      width: 200,
      ellipsis: true
    },
    {
      title: '分配班组',
      dataIndex: 'teamName',
      key: 'teamName',
      width: 120
    },
    {
      title: '预估费用',
      dataIndex: 'estimatedCost',
      key: 'estimatedCost',
      width: 100,
      render: (cost: number) => `¥${cost.toLocaleString()}`
    },
    {
      title: '实际费用',
      dataIndex: 'actualCost',
      key: 'actualCost',
      width: 100,
      render: (cost?: number) => cost ? `¥${cost.toLocaleString()}` : '-'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: WorkOrderStatus) => (
        <Tag color={statusColors[status]}>{statusLabels[status]}</Tag>
      )
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '开始时间',
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 160,
      render: (time?: string) => time ? dayjs(time).format('YYYY-MM-DD HH:mm') : '-'
    },
    {
      title: '完成时间',
      dataIndex: 'completedAt',
      key: 'completedAt',
      width: 160,
      render: (time?: string) => time ? dayjs(time).format('YYYY-MM-DD HH:mm') : '-'
    },
    {
      title: '操作',
      key: 'actions',
      width: 260,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {record.status === 'open' && (
            <Button
              type="link"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleStartWorkOrder(record.id)}
            >
              开始
            </Button>
          )}
          {record.status === 'in_progress' && (
            <Button
              type="link"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleOpenCompleteModal(record)}
            >
              完成
            </Button>
          )}
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleOpenAdjustmentModal(record)}
          >
            申请调整
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewOrderDetail(record)}
          >
            详情
          </Button>
        </Space>
      )
    }
  ]

  const purchaseRequestColumns: ColumnsType<PurchaseRequest> = [
    {
      title: '备件名称',
      dataIndex: 'partName',
      key: 'partName',
      width: 150,
      fixed: 'left'
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 100,
      render: (price: number) => `¥${price.toLocaleString()}`
    },
    {
      title: '总费用',
      dataIndex: 'totalCost',
      key: 'totalCost',
      width: 120,
      render: (cost: number) => `¥${cost.toLocaleString()}`
    },
    {
      title: '申请原因',
      dataIndex: 'reason',
      key: 'reason',
      width: 200,
      ellipsis: true
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: PurchaseRequest['status']) => (
        <Tag color={purchaseStatusColors[status]}>{purchaseStatusLabels[status]}</Tag>
      )
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '审批时间',
      dataIndex: 'approvedAt',
      key: 'approvedAt',
      width: 160,
      render: (time?: string) => time ? dayjs(time).format('YYYY-MM-DD HH:mm') : '-'
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {record.status === 'pending' && isSupervisor && (
            <>
              <Button
                type="link"
                size="small"
                icon={<CheckOutlined />}
                onClick={() => handleOpenApprovalModal(record, 'approve')}
              >
                批准
              </Button>
              <Button
                type="link"
                size="small"
                danger
                icon={<CloseOutlined />}
                onClick={() => handleOpenApprovalModal(record, 'reject')}
              >
                拒绝
              </Button>
            </>
          )}
          {record.status === 'approved' && (
            <Button
              type="link"
              size="small"
              icon={<InboxOutlined />}
              onClick={() => handleCompletePurchase(record.id)}
            >
              入库
            </Button>
          )}
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewPurchaseDetail(record)}
          >
            详情
          </Button>
        </Space>
      )
    }
  ]

  const equipmentColumns: ColumnsType<Equipment> = [
    {
      title: '设备名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      fixed: 'left'
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120
    },
    {
      title: '位置',
      dataIndex: 'location',
      key: 'location',
      width: 150
    },
    {
      title: '采购日期',
      dataIndex: 'purchaseDate',
      key: 'purchaseDate',
      width: 120
    },
    {
      title: '运行时长',
      dataIndex: 'totalUsageHours',
      key: 'totalUsageHours',
      width: 100,
      render: (hours: number) => `${hours} 小时`
    },
    {
      title: '维保周期',
      dataIndex: 'maintenanceInterval',
      key: 'maintenanceInterval',
      width: 100,
      render: (interval: number) => `${interval} 小时`
    },
    {
      title: '上次维保日期',
      dataIndex: 'lastMaintenanceDate',
      key: 'lastMaintenanceDate',
      width: 160,
      render: (date?: string) => date ? dayjs(date).format('YYYY-MM-DD') : '-'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: Equipment['status']) => (
        <Tag color={equipmentStatusColors[status]}>
          {equipmentStatusLabels[status]}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewEquipmentDetail(record)}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<ToolOutlined />}
            onClick={() => handleCreateOrderFromEquipment(record)}
          >
            创建工单
          </Button>
        </Space>
      )
    }
  ]

  const sparePartColumns: ColumnsType<SparePart> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      fixed: 'left'
    },
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      width: 120
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 100
    },
    {
      title: '当前库存',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (quantity: number, record: SparePart) => {
        const percentage = Math.min((quantity / (record.reorderLevel * 2)) * 100, 100)
        const status = getInventoryStatus(record)
        return (
          <div>
            <Progress
              percent={Math.round(percentage)}
              status={status.color === 'red' ? 'exception' : status.color === 'orange' ? 'normal' : 'success'}
              showInfo={false}
              size="small"
              style={{ marginBottom: 4 }}
            />
            <Text strong>{quantity}</Text>
          </div>
        )
      }
    },
    {
      title: '警戒线',
      dataIndex: 'reorderLevel',
      key: 'reorderLevel',
      width: 100
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 100,
      render: (price: number) => `¥${price.toLocaleString()}`
    },
    {
      title: '库存状态',
      key: 'inventoryStatus',
      width: 100,
      render: (_, record) => {
        const status = getInventoryStatus(record)
        return <Tag color={status.color}>{status.label}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<ShoppingCartOutlined />}
            onClick={() => handleOpenPurchaseRequestModal(record)}
          >
            申请采购
          </Button>
          <Button
            type="link"
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewPartHistory(record)}
          >
            记录
          </Button>
        </Space>
      )
    }
  ]

  return (
    <div style={{ padding: 24 }}>
      <Title level={3} style={{ marginBottom: 24 }}>设备维保管理</Title>

      <Tabs defaultActiveKey="1">
        <TabPane tab="维保工单" key="1">
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #1890ff' }}>
                <Statistic title="待处理" value={statistics.open} valueStyle={{ color: '#1890ff', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #faad14' }}>
                <Statistic title="进行中" value={statistics.in_progress} valueStyle={{ color: '#faad14', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #52c41a' }}>
                <Statistic title="已完成" value={statistics.completed} valueStyle={{ color: '#52c41a', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #8c8c8c' }}>
                <Statistic title="已取消" value={statistics.cancelled} valueStyle={{ color: '#8c8c8c', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
          </Row>

          <Card
            title="工单列表"
            extra={
              <Space wrap>
                <Select
                  placeholder="按状态筛选"
                  style={{ width: 150 }}
                  allowClear
                  value={statusFilter}
                  onChange={setStatusFilter}
                >
                  <Option value="open">待处理</Option>
                  <Option value="in_progress">进行中</Option>
                  <Option value="completed">已完成</Option>
                  <Option value="cancelled">已取消</Option>
                </Select>
                <Select
                  placeholder="按优先级筛选"
                  style={{ width: 150 }}
                  allowClear
                  value={priorityFilter}
                  onChange={setPriorityFilter}
                >
                  <Option value="low">低</Option>
                  <Option value="medium">中</Option>
                  <Option value="high">高</Option>
                  <Option value="critical">紧急</Option>
                </Select>
                <Select
                  placeholder="按班组筛选"
                  style={{ width: 160 }}
                  allowClear
                  value={teamFilter}
                  onChange={setTeamFilter}
                >
                  {engineeringTeams.map(team => (
                    <Option key={team.id} value={team.id}>{team.name}</Option>
                  ))}
                </Select>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <UserOutlined />
                  <span style={{ fontSize: 13 }}>只看我的</span>
                  <Switch
                    checked={onlyMyTeam}
                    onChange={setOnlyMyTeam}
                    size="small"
                  />
                </div>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleGenerateWorkOrders}
                >
                  生成维保工单
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setSelectedEquipmentForOrder(null)
                    correctiveForm.resetFields()
                    setCreateCorrectiveModalVisible(true)
                  }}
                >
                  新建报修工单
                </Button>
              </Space>
            }
          >
            <Table
              columns={workOrderColumns}
              dataSource={filteredWorkOrders}
              rowKey="id"
              scroll={{ x: 1600 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
            />
          </Card>
        </TabPane>

        <TabPane tab="设备管理" key="2">
          <Card title="设备列表">
            <Table
              columns={equipmentColumns}
              dataSource={equipment}
              rowKey="id"
              scroll={{ x: 1200 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
            />
          </Card>
        </TabPane>

        <TabPane tab="备件库存" key="3">
          {lowInventoryParts.length > 0 && (
            <Alert
              message="低库存预警"
              description={
                <div>
                  <WarningOutlined style={{ marginRight: 8, color: '#faad14' }} />
                  当前有 {lowInventoryParts.length} 种备件库存低于警戒线，请及时补货
                </div>
              }
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}

          <Card title="备件列表">
            <Table
              columns={sparePartColumns}
              dataSource={spareParts}
              rowKey="id"
              scroll={{ x: 1000 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
            />
          </Card>
        </TabPane>

        <TabPane tab="采购申请" key="4">
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #faad14' }}>
                <Statistic title="待审批" value={purchaseStatistics.pending} valueStyle={{ color: '#faad14', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #1890ff' }}>
                <Statistic title="已批准" value={purchaseStatistics.approved} valueStyle={{ color: '#1890ff', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #ff4d4f' }}>
                <Statistic title="已拒绝" value={purchaseStatistics.rejected} valueStyle={{ color: '#ff4d4f', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card style={{ textAlign: 'center', borderLeft: '4px solid #52c41a' }}>
                <Statistic title="已完成" value={purchaseStatistics.completed} valueStyle={{ color: '#52c41a', fontSize: 28, fontWeight: 'bold' }} />
              </Card>
            </Col>
          </Row>

          <Card
            title="采购申请列表"
            extra={
              <Space>
                <Select
                  placeholder="按状态筛选"
                  style={{ width: 150 }}
                  allowClear
                  value={purchaseStatusFilter}
                  onChange={setPurchaseStatusFilter}
                >
                  <Option value="pending">待审批</Option>
                  <Option value="approved">已批准</Option>
                  <Option value="rejected">已拒绝</Option>
                  <Option value="completed">已完成</Option>
                </Select>
              </Space>
            }
          >
            <Table
              columns={purchaseRequestColumns}
              dataSource={filteredPurchaseRequests}
              rowKey="id"
              scroll={{ x: 1400 }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showQuickJumper: true,
                showTotal: (total) => `共 ${total} 条记录`
              }}
            />
          </Card>
        </TabPane>
      </Tabs>

      <Modal
        title="新建报修工单"
        open={createCorrectiveModalVisible}
        onOk={handleCreateCorrectiveOrder}
        onCancel={() => {
          setCreateCorrectiveModalVisible(false)
          correctiveForm.resetFields()
          setSelectedEquipmentForOrder(null)
        }}
        width={600}
        okText="确认创建"
        cancelText="取消"
      >
        <Form
          form={correctiveForm}
          layout="vertical"
        >
          <Form.Item
            name="equipmentId"
            label="选择设备"
            rules={[{ required: true, message: '请选择设备' }]}
          >
            <Select placeholder="请选择设备">
              {equipment.filter(e => e.status !== 'broken').map(equip => (
                <Option key={equip.id} value={equip.id}>
                  {equip.name} ({equip.type})
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="description"
            label="故障描述"
            rules={[{ required: true, message: '请输入故障描述' }]}
          >
            <Input.TextArea rows={4} placeholder="请详细描述故障情况" />
          </Form.Item>
          <Form.Item
            name="priority"
            label="优先级"
            rules={[{ required: true, message: '请选择优先级' }]}
          >
            <Select placeholder="请选择优先级">
              <Option value="medium">中</Option>
              <Option value="high">高</Option>
              <Option value="critical">紧急</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="工单详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={700}
      >
        {selectedWorkOrder && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="设备名称">
              {selectedWorkOrder.equipmentName}
            </Descriptions.Item>
            <Descriptions.Item label="工单类型">
              <Tag color={orderTypeColors[selectedWorkOrder.type]}>
              {orderTypeLabels[selectedWorkOrder.type]}
            </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="优先级">
              <Tag color={priorityColors[selectedWorkOrder.priority]}>
                {priorityLabels[selectedWorkOrder.priority]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={statusColors[selectedWorkOrder.status]}>
                {statusLabels[selectedWorkOrder.status]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="分配班组" span={2}>
              {selectedWorkOrder.teamName}
            </Descriptions.Item>
            <Descriptions.Item label="描述" span={2}>
              {selectedWorkOrder.description}
            </Descriptions.Item>
            <Descriptions.Item label="预估费用">
              ¥{selectedWorkOrder.estimatedCost.toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label="实际费用">
              {selectedWorkOrder.actualCost ? `¥${selectedWorkOrder.actualCost.toLocaleString()}` : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="创建时间">
              {dayjs(selectedWorkOrder.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="开始时间">
              {selectedWorkOrder.startedAt
                ? dayjs(selectedWorkOrder.startedAt).format('YYYY-MM-DD HH:mm:ss')
                : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="完成时间">
              {selectedWorkOrder.completedAt
                ? dayjs(selectedWorkOrder.completedAt).format('YYYY-MM-DD HH:mm:ss')
                : '-'}
            </Descriptions.Item>
            {selectedWorkOrder.partsUsed.length > 0 && (
              <Descriptions.Item label="使用备件" span={2}>
                {selectedWorkOrder.partsUsed.map((part, index) => {
                  const sparePart = spareParts.find(p => p.id === part.partId)
                  return (
                  <div key={index} style={{ marginBottom: 4 }}>
                  {sparePart?.name || '未知备件'} × {part.quantity}
                  </div>
                  )
                })}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      <Modal
        title="完成工单"
        open={completeModalVisible}
        onOk={handleCompleteWorkOrder}
        onCancel={() => {
          setCompleteModalVisible(false)
          setUsedParts([])
          completeForm.resetFields()
        }}
        width={700}
        okText="确认完成"
        cancelText="取消"
      >
        {selectedWorkOrder && (
          <Form form={completeForm} layout="vertical">
            <Alert
              message={`正在完成工单：${selectedWorkOrder.equipmentName}`}
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />
            <Form.Item
              name="actualCost"
              label="实际费用"
              rules={[{ required: true, message: '请输入实际费用' }]}
            >
              <InputNumber
                min={0}
                style={{ width: '100%' }}
                placeholder="请输入实际费用"
                prefix="¥"
              />
            </Form.Item>
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 'bold' }}>使用备件（扣减库存）</div>
              {usedParts.length > 0 && (
                <div style={{ marginBottom: 12, padding: 12, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                  {usedParts.map(used => {
                    const part = spareParts.find(p => p.id === used.partId)
                    return (
                      <div key={used.partId} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span>{part?.name} × {used.quantity}</span>
                      <Button
                        type="link"
                        size="small"
                        danger
                        onClick={() => removeUsedPart(used.partId)}
                      >
                        移除
                      </Button>
                    </div>
                    )
                  })}
                </div>
              )}
              <Row gutter={8}>
                <Col span={12}>
                  <Select
                    placeholder="选择备件"
                    style={{ width: '100%' }}
                    onChange={(value) => {
                      const part = spareParts.find(p => p.id === value)
                      if (part && part.quantity > 0) {
                        addUsedPart(value, 1)
                      }
                    }}
                  >
                    {spareParts.filter(p => p.quantity > 0).map(part => (
                      <Option key={part.id} value={part.id}>
                      {part.name} (库存: {part.quantity})
                    </Option>
                    ))}
                  </Select>
                </Col>
              </Row>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title="设备详情"
        open={equipmentDetailVisible}
        onCancel={() => setEquipmentDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setEquipmentDetailVisible(false)}>
            关闭
          </Button>
        ]}
        width={700}
      >
        {selectedEquipment && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="设备名称">
              {selectedEquipment.name}
            </Descriptions.Item>
            <Descriptions.Item label="类型">
              {selectedEquipment.type}
            </Descriptions.Item>
            <Descriptions.Item label="位置">
              {selectedEquipment.location}
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              <Tag color={equipmentStatusColors[selectedEquipment.status]}>
              {equipmentStatusLabels[selectedEquipment.status]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="采购日期">
              {selectedEquipment.purchaseDate}
            </Descriptions.Item>
            <Descriptions.Item label="运行时长">
              {selectedEquipment.totalUsageHours} 小时
            </Descriptions.Item>
            <Descriptions.Item label="维保周期">
              {selectedEquipment.maintenanceInterval} 小时
            </Descriptions.Item>
            <Descriptions.Item label="上次维保日期">
              {selectedEquipment.lastMaintenanceDate
                ? dayjs(selectedEquipment.lastMaintenanceDate).format('YYYY-MM-DD')
                : '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      <Modal
        title="备件补货"
        open={reorderModalVisible}
        onOk={handleReorderPart}
        onCancel={() => {
          setReorderModalVisible(false)
          reorderForm.resetFields()
        }}
        width={500}
        okText="确认补货"
        cancelText="取消"
      >
        {selectedPartForReorder && (
          <Form form={reorderForm} layout="vertical">
            <div style={{ marginBottom: 16, padding: 16, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
              <div style={{ fontWeight: 'bold', marginBottom: 8 }}>{selectedPartForReorder.name}</div>
              <div style={{ color: '#666' }}>
                当前库存：{selectedPartForReorder.quantity} / 警戒线：{selectedPartForReorder.reorderLevel}
              </div>
            </div>
            <Form.Item
              name="quantity"
              label="补货数量"
              rules={[{ required: true, message: '请输入补货数量' }]}
            >
              <InputNumber
                min={1}
                style={{ width: '100%' }}
                placeholder="请输入补货数量"
              />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title="补货记录"
        open={reorderHistoryVisible}
        onCancel={() => setReorderHistoryVisible(false)}
        footer={[
          <Button key="close" onClick={() => setReorderHistoryVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedPart && (
          <div>
            <div style={{ marginBottom: 16, fontWeight: 'bold' }}>
              {selectedPart.name} 补货记录
            </div>
            {reorderRecords.filter(r => r.partName === selectedPart.name).length > 0 ? (
              <Table
                dataSource={reorderRecords.filter(r => r.partName === selectedPart.name)}
                rowKey="id"
                pagination={false}
                size="small"
                columns={[
                  {
                    title: '补货数量',
                    dataIndex: 'quantity',
                    key: 'quantity',
                    render: (q: number) => `+${q}`
                  },
                  {
                    title: '日期',
                    dataIndex: 'date',
                    key: 'date',
                    render: (d: string) => dayjs(d).format('YYYY-MM-DD HH:mm')
                  }
                ]}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: 24, color: '#999' }}>
              暂无补货记录
            </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title="新建采购申请"
        open={purchaseRequestModalVisible}
        onOk={handleCreatePurchaseRequest}
        onCancel={() => {
          setPurchaseRequestModalVisible(false)
          purchaseRequestForm.resetFields()
          setSelectedPartForPurchase(null)
        }}
        width={500}
        okText="提交申请"
        cancelText="取消"
      >
        {selectedPartForPurchase && (
          <Form form={purchaseRequestForm} layout="vertical">
            <div style={{ marginBottom: 16, padding: 16, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
              <div style={{ fontWeight: 'bold', marginBottom: 8 }}>{selectedPartForPurchase.name}</div>
              <div style={{ color: '#666', fontSize: 13 }}>
                当前库存：{selectedPartForPurchase.quantity} / 警戒线：{selectedPartForPurchase.reorderLevel}
              </div>
              <div style={{ color: '#666', fontSize: 13 }}>
                单价：¥{selectedPartForPurchase.unitPrice.toLocaleString()}
              </div>
            </div>
            <Form.Item
              name="quantity"
              label="采购数量"
              rules={[{ required: true, message: '请输入采购数量' }]}
            >
              <InputNumber
                min={1}
                style={{ width: '100%' }}
                placeholder="请输入采购数量"
              />
            </Form.Item>
            <Form.Item
              name="reason"
              label="申请原因"
              rules={[{ required: true, message: '请输入申请原因' }]}
            >
              <Input.TextArea rows={3} placeholder="请输入申请原因" />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title="采购申请详情"
        open={purchaseDetailModalVisible}
        onCancel={() => setPurchaseDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setPurchaseDetailModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedPurchaseRequest && (
          <Descriptions column={2} bordered size="small">
            <Descriptions.Item label="备件名称" span={2}>
              {selectedPurchaseRequest.partName}
            </Descriptions.Item>
            <Descriptions.Item label="采购数量">
              {selectedPurchaseRequest.quantity}
            </Descriptions.Item>
            <Descriptions.Item label="单价">
              ¥{selectedPurchaseRequest.unitPrice.toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label="总费用" span={2}>
              ¥{selectedPurchaseRequest.totalCost.toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label="申请原因" span={2}>
              {selectedPurchaseRequest.reason}
            </Descriptions.Item>
            <Descriptions.Item label="状态" span={2}>
              <Tag color={purchaseStatusColors[selectedPurchaseRequest.status]}>
                {purchaseStatusLabels[selectedPurchaseRequest.status]}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="申请时间">
              {dayjs(selectedPurchaseRequest.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            <Descriptions.Item label="审批时间">
              {selectedPurchaseRequest.approvedAt
                ? dayjs(selectedPurchaseRequest.approvedAt).format('YYYY-MM-DD HH:mm:ss')
                : '-'}
            </Descriptions.Item>
            {selectedPurchaseRequest.comments && (
              <Descriptions.Item label="审批意见" span={2}>
                {selectedPurchaseRequest.comments}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      <Modal
        title={approvalType === 'approve' ? '批准采购申请' : '拒绝采购申请'}
        open={approvalModalVisible}
        onOk={approvalType === 'approve' ? handleApprovePurchase : handleRejectPurchase}
        onCancel={() => {
          setApprovalModalVisible(false)
          approvalForm.resetFields()
        }}
        width={500}
        okText={approvalType === 'approve' ? '确认批准' : '确认拒绝'}
        cancelText="取消"
        okButtonProps={{ danger: approvalType === 'reject' }}
      >
        {selectedPurchaseRequest && (
          <Form form={approvalForm} layout="vertical">
            <Alert
              message={`${approvalType === 'approve' ? '批准' : '拒绝'}采购申请：${selectedPurchaseRequest.partName}`}
              description={`数量：${selectedPurchaseRequest.quantity}，总费用：¥${selectedPurchaseRequest.totalCost.toLocaleString()}`}
              type={approvalType === 'approve' ? 'info' : 'warning'}
              showIcon
              style={{ marginBottom: 16 }}
            />
            <Form.Item
              name="comments"
              label="审批意见"
            >
              <Input.TextArea rows={3} placeholder="请输入审批意见（可选）" />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title="申请工单调整"
        open={adjustmentModalVisible}
        onOk={handleRequestAdjustment}
        onCancel={() => {
          setAdjustmentModalVisible(false)
          adjustmentForm.resetFields()
        }}
        width={600}
        okText="提交申请"
        cancelText="取消"
      >
        {selectedWorkOrder && (
          <Form form={adjustmentForm} layout="vertical">
            <Alert
              message={`调整工单：${selectedWorkOrder.equipmentName}`}
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />
            <Form.Item
              name="description"
              label="调整描述"
            >
              <Input.TextArea rows={3} placeholder="请输入调整后的描述（不修改请留空）" />
            </Form.Item>
            <Form.Item
              name="priority"
              label="调整优先级"
            >
              <Select placeholder="请选择调整后的优先级（不修改请留空）" allowClear>
                <Option value="low">低</Option>
                <Option value="medium">中</Option>
                <Option value="high">高</Option>
                <Option value="critical">紧急</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="reason"
              label="调整原因"
              rules={[{ required: true, message: '请输入调整原因' }]}
            >
              <Input.TextArea rows={3} placeholder="请详细说明调整原因" />
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  )
}

export default Maintenance
