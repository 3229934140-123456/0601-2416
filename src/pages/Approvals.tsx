import { useState, useEffect, useMemo } from 'react'
import {
  Table,
  Tabs,
  Card,
  Button,
  Modal,
  Form,
  Input,
  Tag,
  Space,
  Avatar,
  Row,
  Col,
  Statistic,
  Typography,
  Descriptions,
  Select,
  Divider,
  message,
  Empty
} from 'antd'
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  UserOutlined,
  SwapOutlined,
  HistoryOutlined,
  DiffOutlined,
  TeamOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { approvalService } from '@/services/approvalService'
import { db } from '@/store/database'
import type { ApprovalRequest, AdjustmentRequest, Employee, ApprovalStatus } from '@/types'

const { Title, Text } = Typography
const { TextArea } = Input
const { TabPane } = Tabs
const { Option } = Select

const CURRENT_USER_ID = 'emp7'

const typeMap: Record<string, { label: string; color: string }> = {
  cleaning: { label: '清洁排程', color: 'blue' },
  banquet_service: { label: '宴会服务', color: 'orange' },
  chef: { label: '厨师排班', color: 'green' },
  adjustment: { label: '调整申请', color: 'purple' }
}

const statusMap: Record<ApprovalStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: '待审批', color: 'gold', icon: <ClockCircleOutlined /> },
  approved: { label: '已通过', color: 'green', icon: <CheckCircleOutlined /> },
  rejected: { label: '已拒绝', color: 'red', icon: <CloseCircleOutlined /> }
}

const scheduleTypeMap: Record<string, string> = {
  cleaning: '清洁排程',
  banquet: '宴会服务',
  chef: '厨师排班',
  maintenance: '维修工单'
}

const departmentMap: Record<string, string> = {
  front_office: '前厅部',
  food_beverage: '餐饮部',
  engineering: '工程部'
}

const scheduleTypeToDepartment: Record<string, string> = {
  cleaning: 'front_office',
  banquet: 'food_beverage',
  chef: 'food_beverage',
  maintenance: 'engineering'
}

const fieldLabelMap: Record<string, string> = {
  roomId: '房间',
  employeeId: '员工',
  scheduledDate: '计划日期',
  startTime: '开始时间',
  endTime: '结束时间',
  estimatedDuration: '预计时长',
  priority: '优先级',
  station: '岗位',
  date: '日期',
  role: '角色',
  banquetId: '宴会',
  employeeIds: '服务人员',
  status: '状态',
  notes: '备注',
  description: '描述',
  assignedBanquetId: '关联宴会',
  assignedRestaurantId: '关联餐厅'
}

const Approvals = () => {
  const [pendingApprovals, setPendingApprovals] = useState<ApprovalRequest[]>([])
  const [myRequests, setMyRequests] = useState<ApprovalRequest[]>([])
  const [allApprovals, setAllApprovals] = useState<ApprovalRequest[]>([])
  const [adjustmentList, setAdjustmentList] = useState<AdjustmentRequest[]>([])
  const [stats, setStats] = useState({ pending: 0, initiated: 0, approved: 0, rejected: 0 })
  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [compareModalVisible, setCompareModalVisible] = useState(false)
  const [actionModalVisible, setActionModalVisible] = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequest | null>(null)
  const [selectedAdjustment, setSelectedAdjustment] = useState<AdjustmentRequest | null>(null)
  const [actionType, setActionType] = useState<'approve' | 'reject'>('approve')
  const [actionTarget, setActionTarget] = useState<'approval' | 'adjustment'>('approval')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [adjustmentTab, setAdjustmentTab] = useState<string>('pending')
  const [form] = Form.useForm()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const pending = approvalService.getPendingApprovals()
    const myReqs = approvalService.getMyRequests(CURRENT_USER_ID)
    const all = db.getAll('approvalRequests')
    const adjustments = db.getAll('adjustmentRequests') as AdjustmentRequest[]

    setPendingApprovals(pending)
    setMyRequests(myReqs)
    setAllApprovals(all)
    setAdjustmentList(adjustments)
    setStats({
      pending: pending.length,
      initiated: myReqs.length,
      approved: all.filter((r: ApprovalRequest) => r.status === 'approved').length,
      rejected: all.filter((r: ApprovalRequest) => r.status === 'rejected').length
    })
  }

  const getEmployeeName = (employeeId: string): string => {
    const employee = db.getById('employees', employeeId) as Employee | undefined
    return employee?.name || '-'
  }

  const getEmployeeDepartment = (employeeId: string): string => {
    const employee = db.getById('employees', employeeId) as Employee | undefined
    return employee?.department || '-'
  }

  const getDepartmentByAdjustment = (adjustment: AdjustmentRequest): string => {
    const deptKey = scheduleTypeToDepartment[adjustment.scheduleType] || 'front_office'
    return departmentMap[deptKey] || '-'
  }

  const formatFieldValue = (key: string, value: any): string => {
    if (value === undefined || value === null) return '-'
    if (key === 'scheduledDate' || key === 'date') {
      return dayjs(value).format('YYYY-MM-DD')
    }
    if (key === 'startTime' && typeof value === 'string' && value.includes('T')) {
      return dayjs(value).format('YYYY-MM-DD HH:mm')
    }
    if (key === 'endTime' && typeof value === 'string' && value.includes('T')) {
      return dayjs(value).format('YYYY-MM-DD HH:mm')
    }
    if (key === 'employeeIds' && Array.isArray(value)) {
      return value.map((id: string) => getEmployeeName(id)).join('、')
    }
    if (key === 'employeeId') {
      return getEmployeeName(value)
    }
    if (key === 'roomId') {
      const room = db.getById('rooms', value)
      return room ? `${room.roomNumber}号房` : value
    }
    if (key === 'banquetId') {
      const banquet = db.getById('banquetBookings', value)
      return banquet ? banquet.customerName : value
    }
    if (key === 'assignedBanquetId') {
      const banquet = db.getById('banquetBookings', value)
      return banquet ? banquet.customerName : value
    }
    if (typeof value === 'object') {
      return JSON.stringify(value)
    }
    return String(value)
  }

  const getRequestSummary = (request: ApprovalRequest): string => {
    switch (request.type) {
      case 'cleaning': {
        const schedule = db.getById('cleaningSchedules', request.referenceId)
        if (schedule) {
          const room = db.getById('rooms', schedule.roomId)
          return `${room?.roomNumber || ''}号房清洁任务`
        }
        return '清洁排程审批'
      }
      case 'banquet_service': {
        const assignment = db.getById('banquetServiceAssignments', request.referenceId)
        if (assignment) {
          const banquet = db.getById('banquetBookings', assignment.banquetId)
          return `${banquet?.customerName || ''}宴会服务安排`
        }
        return '宴会服务审批'
      }
      case 'chef': {
        const schedule = db.getById('chefSchedules', request.referenceId)
        if (schedule) {
          const chef = db.getById('employees', schedule.employeeId)
          return `${chef?.name || ''} - ${schedule.station}`
        }
        return '厨师排班审批'
      }
      case 'adjustment': {
        const adjustment = db.getById('adjustmentRequests', request.referenceId) as AdjustmentRequest | undefined
        return `${scheduleTypeMap[adjustment?.scheduleType || '']}调整申请`
      }
      default:
        return '审批请求'
    }
  }

  const getScheduleDetail = (request: ApprovalRequest) => {
    switch (request.type) {
      case 'cleaning': {
        const schedule = db.getById('cleaningSchedules', request.referenceId)
        if (schedule) {
          const room = db.getById('rooms', schedule.roomId)
          const employee = db.getById('employees', schedule.employeeId)
          return (
            <Descriptions column={2} size="small">
              <Descriptions.Item label="房间号">{room?.roomNumber}</Descriptions.Item>
              <Descriptions.Item label="房间类型">{room?.type}</Descriptions.Item>
              <Descriptions.Item label="清洁人员">{employee?.name}</Descriptions.Item>
              <Descriptions.Item label="优先级">{schedule.priority}</Descriptions.Item>
              <Descriptions.Item label="计划日期">{dayjs(schedule.scheduledDate).format('YYYY-MM-DD')}</Descriptions.Item>
              <Descriptions.Item label="预计时长">{schedule.estimatedDuration}分钟</Descriptions.Item>
            </Descriptions>
          )
        }
        return null
      }
      case 'banquet_service': {
        const assignment = db.getById('banquetServiceAssignments', request.referenceId)
        if (assignment) {
          const banquet = db.getById('banquetBookings', assignment.banquetId)
          const employees = assignment.employeeIds.map(id => getEmployeeName(id)).join('、')
          return (
            <Descriptions column={2} size="small">
              <Descriptions.Item label="宴会名称">{banquet?.customerName}</Descriptions.Item>
              <Descriptions.Item label="宴会类型">{banquet?.eventType}</Descriptions.Item>
              <Descriptions.Item label="服务角色">{assignment.role}</Descriptions.Item>
              <Descriptions.Item label="服务人员">{employees}</Descriptions.Item>
              <Descriptions.Item label="开始时间">{dayjs(assignment.startTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              <Descriptions.Item label="结束时间">{dayjs(assignment.endTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
            </Descriptions>
          )
        }
        return null
      }
      case 'chef': {
        const schedule = db.getById('chefSchedules', request.referenceId)
        if (schedule) {
          const chef = db.getById('employees', schedule.employeeId)
          return (
            <Descriptions column={2} size="small">
              <Descriptions.Item label="厨师">{chef?.name}</Descriptions.Item>
              <Descriptions.Item label="岗位">{schedule.station}</Descriptions.Item>
              <Descriptions.Item label="日期">{dayjs(schedule.date).format('YYYY-MM-DD')}</Descriptions.Item>
              <Descriptions.Item label="时间">{schedule.startTime} - {schedule.endTime}</Descriptions.Item>
              {schedule.assignedBanquetId && (
                <Descriptions.Item label="关联宴会" span={2}>
                  {db.getById('banquetBookings', schedule.assignedBanquetId)?.customerName}
                </Descriptions.Item>
              )}
            </Descriptions>
          )
        }
        return null
      }
      case 'adjustment': {
        const adjustment = db.getById('adjustmentRequests', request.referenceId) as AdjustmentRequest | undefined
        if (adjustment) {
          const employee = db.getById('employees', adjustment.employeeId)
          return (
            <div>
              <Title level={5} style={{ marginTop: 0 }}>调整信息</Title>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="调整类型">{scheduleTypeMap[adjustment.scheduleType]}</Descriptions.Item>
                <Descriptions.Item label="申请人">{employee?.name}</Descriptions.Item>
                <Descriptions.Item label="调整原因" span={2}>{adjustment.reason}</Descriptions.Item>
              </Descriptions>
              <Title level={5} style={{ marginTop: 16, marginBottom: 8 }}>请求变更</Title>
              <Descriptions column={1} size="small">
                {Object.entries(adjustment.requestedChanges).map(([key, value]) => (
                  <Descriptions.Item key={key} label={fieldLabelMap[key] || key}>
                    {formatFieldValue(key, value)}
                  </Descriptions.Item>
                ))}
              </Descriptions>
            </div>
          )
        }
        return null
      }
      default:
        return null
    }
  }

  const handleViewDetail = (request: ApprovalRequest) => {
    setSelectedRequest(request)
    setDetailModalVisible(true)
  }

  const handleViewCompare = (adjustment: AdjustmentRequest) => {
    setSelectedAdjustment(adjustment)
    setCompareModalVisible(true)
  }

  const handleAction = (request: ApprovalRequest, type: 'approve' | 'reject') => {
    setSelectedRequest(request)
    setActionType(type)
    setActionTarget('approval')
    setActionModalVisible(true)
    form.resetFields()
  }

  const handleAdjustmentAction = (adjustment: AdjustmentRequest, type: 'approve' | 'reject') => {
    setSelectedAdjustment(adjustment)
    setActionType(type)
    setActionTarget('adjustment')
    setActionModalVisible(true)
    form.resetFields()
  }

  const handleConfirmAction = async () => {
    try {
      const values = await form.validateFields()
      const comments = values.comments

      if (actionTarget === 'approval' && selectedRequest) {
        if (actionType === 'approve') {
          const success = approvalService.approveRequest(selectedRequest.id, CURRENT_USER_ID, comments)
          if (success) {
            message.success('审批通过')
          } else {
            message.error('审批失败')
          }
        } else {
          const success = approvalService.rejectRequest(selectedRequest.id, comments)
          if (success) {
            message.success('已拒绝')
          } else {
            message.error('操作失败')
          }
        }
      } else if (actionTarget === 'adjustment' && selectedAdjustment) {
        if (actionType === 'approve') {
          const success = approvalService.approveAdjustment(selectedAdjustment.id, CURRENT_USER_ID, comments)
          if (success) {
            message.success('调整申请已批准，排程已更新')
          } else {
            message.error('审批失败')
          }
        } else {
          const success = approvalService.rejectAdjustment(selectedAdjustment.id, CURRENT_USER_ID, comments)
          if (success) {
            message.success('已拒绝调整申请')
          } else {
            message.error('操作失败')
          }
        }
      }

      setActionModalVisible(false)
      loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const filteredAdjustments = useMemo(() => {
    let result = [...adjustmentList]
    
    if (departmentFilter !== 'all') {
      result = result.filter(adj => {
        const deptKey = scheduleTypeToDepartment[adj.scheduleType]
        if (departmentFilter === 'front_office') return deptKey === 'front_office'
        if (departmentFilter === 'food_beverage') return deptKey === 'food_beverage'
        if (departmentFilter === 'engineering') return deptKey === 'engineering'
        return true
      })
    }

    if (adjustmentTab === 'pending') {
      result = result.filter(adj => adj.status === 'pending')
    } else if (adjustmentTab === 'history') {
      result = result.filter(adj => adj.status !== 'pending')
    }

    return result.sort((a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())
  }, [adjustmentList, departmentFilter, adjustmentTab])

  const pendingAdjustmentCount = adjustmentList.filter(a => a.status === 'pending').length
  const historyAdjustmentCount = adjustmentList.filter(a => a.status !== 'pending').length

  const columns = [
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => {
        const config = typeMap[type] || { label: type, color: 'default' }
        return <Tag color={config.color}>{config.label}</Tag>
      }
    },
    {
      title: '申请内容',
      dataIndex: 'referenceId',
      key: 'summary',
      render: (_: string, record: ApprovalRequest) => (
        <a onClick={() => handleViewDetail(record)}>{getRequestSummary(record)}</a>
      )
    },
    {
      title: '申请人',
      dataIndex: 'requesterId',
      key: 'requester',
      width: 100,
      render: (id: string) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <span>{getEmployeeName(id)}</span>
        </Space>
      )
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: ApprovalStatus) => {
        const config = statusMap[status]
        return (
          <Tag icon={config.icon} color={config.color}>
            {config.label}
          </Tag>
        )
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_: any, record: ApprovalRequest) => (
        <Space size="small">
          <Button
            type="primary"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => handleAction(record, 'approve')}
            disabled={record.status !== 'pending'}
          >
            批准
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseCircleOutlined />}
            onClick={() => handleAction(record, 'reject')}
            disabled={record.status !== 'pending'}
          >
            拒绝
          </Button>
        </Space>
      )
    }
  ]

  const adjustmentColumns = [
    {
      title: '调整类型',
      dataIndex: 'scheduleType',
      key: 'adjustType',
      width: 120,
      render: (type: string) => <Tag color="purple">{scheduleTypeMap[type] || type}</Tag>
    },
    {
      title: '所属部门',
      dataIndex: 'scheduleType',
      key: 'department',
      width: 100,
      render: (type: string) => {
        const deptKey = scheduleTypeToDepartment[type]
        return departmentMap[deptKey] || '-'
      }
    },
    {
      title: '申请人',
      dataIndex: 'employeeId',
      key: 'employee',
      width: 100,
      render: (id: string) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <span>{getEmployeeName(id)}</span>
        </Space>
      )
    },
    {
      title: '调整原因',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const config = statusMap[status as ApprovalStatus] || statusMap.pending
        return (
          <Tag icon={config.icon} color={config.color}>
            {config.label}
          </Tag>
        )
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: AdjustmentRequest) => (
        <Space size="small">
          <Button
            size="small"
            icon={<DiffOutlined />}
            onClick={() => handleViewCompare(record)}
          >
            对比
          </Button>
          {record.status === 'pending' && (
            <>
              <Button
                type="primary"
                size="small"
                icon={<CheckCircleOutlined />}
                onClick={() => handleAdjustmentAction(record, 'approve')}
              >
                批准
              </Button>
              <Button
                danger
                size="small"
                icon={<CloseCircleOutlined />}
                onClick={() => handleAdjustmentAction(record, 'reject')}
              >
                拒绝
              </Button>
            </>
          )}
        </Space>
      )
    }
  ]

  const historyColumns = [
    ...adjustmentColumns.filter(col => (col as any).key !== 'action'),
    {
      title: '审批时间',
      dataIndex: 'reviewedAt',
      key: 'reviewedAt',
      width: 160,
      render: (date: string) => date ? dayjs(date).format('YYYY-MM-DD HH:mm') : '-'
    },
    {
      title: '审批意见',
      dataIndex: 'supervisorComments',
      key: 'comments',
      ellipsis: true,
      render: (comments: string) => comments || '-'
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_: any, record: AdjustmentRequest) => (
        <Button
          size="small"
          icon={<DiffOutlined />}
          onClick={() => handleViewCompare(record)}
        >
          查看
        </Button>
      )
    }
  ]

  const processedApprovals = allApprovals.filter(r => r.status !== 'pending')

  const renderCompareContent = () => {
    if (!selectedAdjustment) return null

    const { originalData, requestedChanges } = selectedAdjustment
    const allKeys = new Set([...Object.keys(originalData || {}), ...Object.keys(requestedChanges || {})])
    const changedKeys = Object.keys(requestedChanges || {})

    return (
      <div>
        <Card size="small" style={{ marginBottom: 16 }}>
          <Descriptions column={2} size="small">
            <Descriptions.Item label="调整类型">
              {scheduleTypeMap[selectedAdjustment.scheduleType]}
            </Descriptions.Item>
            <Descriptions.Item label="申请人">
              {getEmployeeName(selectedAdjustment.employeeId)}
            </Descriptions.Item>
            <Descriptions.Item label="所属部门">
              {getDepartmentByAdjustment(selectedAdjustment)}
            </Descriptions.Item>
            <Descriptions.Item label="申请时间">
              {dayjs(selectedAdjustment.createdAt).format('YYYY-MM-DD HH:mm')}
            </Descriptions.Item>
            <Descriptions.Item label="调整原因" span={2}>
              {selectedAdjustment.reason}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        <Title level={5} style={{ marginBottom: 12 }}>
          <DiffOutlined style={{ marginRight: 8 }} />
          改前改后对比
        </Title>

        <Row gutter={16}>
          <Col span={12}>
            <Card 
              size="small" 
              title={<Text type="secondary">原始数据</Text>}
              style={{ background: '#fafafa' }}
            >
              <Descriptions column={1} size="small">
                {Array.from(allKeys).map(key => (
                  <Descriptions.Item key={key} label={fieldLabelMap[key] || key}>
                    <Text delete={changedKeys.includes(key)} style={{
                      color: changedKeys.includes(key) ? '#ff4d4f' : undefined
                    }}>
                      {formatFieldValue(key, originalData?.[key])}
                    </Text>
                  </Descriptions.Item>
                ))}
              </Descriptions>
            </Card>
          </Col>
          <Col span={12}>
            <Card 
              size="small" 
              title={<Text type="success">申请修改</Text>}
              style={{ background: '#f6ffed' }}
            >
              <Descriptions column={1} size="small">
                {Array.from(allKeys).map(key => {
                  const isChanged = changedKeys.includes(key)
                  const value = isChanged ? requestedChanges[key] : originalData?.[key]
                  return (
                    <Descriptions.Item key={key} label={fieldLabelMap[key] || key}>
                      <Text strong={isChanged} style={{
                        color: isChanged ? '#52c41a' : undefined
                      }}>
                        {formatFieldValue(key, value)}
                      </Text>
                      {isChanged && <Tag color="green" style={{ marginLeft: 8 }}>变更</Tag>}
                    </Descriptions.Item>
                  )
                })}
              </Descriptions>
            </Card>
          </Col>
        </Row>

        {selectedAdjustment.supervisorComments && (
          <div style={{ marginTop: 16 }}>
            <Divider style={{ margin: '16px 0' }} />
            <Title level={5} style={{ marginBottom: 8 }}>
              <HistoryOutlined style={{ marginRight: 8 }} />
              审批意见
            </Title>
            <Card size="small" type="inner">
              <Space direction="vertical" style={{ width: '100%' }}>
                <Space>
                  <Tag color={selectedAdjustment.status === 'approved' ? 'green' : 'red'}>
                    {statusMap[selectedAdjustment.status as ApprovalStatus]?.label || selectedAdjustment.status}
                  </Tag>
                  <Text type="secondary">
                    {selectedAdjustment.reviewedAt && dayjs(selectedAdjustment.reviewedAt).format('YYYY-MM-DD HH:mm')}
                  </Text>
                </Space>
                <Text>{selectedAdjustment.supervisorComments}</Text>
              </Space>
            </Card>
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ padding: 24 }}>
      <Title level={3} style={{ marginBottom: 24 }}>
        <FileTextOutlined style={{ marginRight: 8 }} />
        审批中心
        <Text type="secondary" style={{ fontSize: 14, marginLeft: 16 }}>
          {dayjs().format('YYYY年MM月DD日')}
        </Text>
      </Title>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="待我审批"
              value={stats.pending}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="我发起的"
              value={stats.initiated}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="已通过"
              value={stats.approved}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="已拒绝"
              value={stats.rejected}
              prefix={<CloseCircleOutlined />}
              valueStyle={{ color: '#f5222d' }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs defaultActiveKey="adjustment">
          <TabPane
            tab={
              <span>
                <SwapOutlined />
                调整申请审批
                <Tag color="purple" style={{ marginLeft: 8 }}>{pendingAdjustmentCount}</Tag>
              </span>
            }
            key="adjustment"
          >
            <Space style={{ marginBottom: 16 }}>
              <TeamOutlined style={{ color: '#888' }} />
              <Text>部门筛选：</Text>
              <Select
                defaultValue="all"
                style={{ width: 150 }}
                value={departmentFilter}
                onChange={setDepartmentFilter}
              >
                <Option value="all">全部部门</Option>
                <Option value="front_office">前厅部</Option>
                <Option value="food_beverage">餐饮部</Option>
                <Option value="engineering">工程部</Option>
              </Select>
            </Space>

            <Tabs activeKey={adjustmentTab} onChange={setAdjustmentTab} type="card">
              <TabPane
                tab={
                  <span>
                    <ClockCircleOutlined />
                    待处理
                    <Tag color="gold" style={{ marginLeft: 8 }}>
                      {filteredAdjustments.filter(a => a.status === 'pending').length}
                    </Tag>
                  </span>
                }
                key="pending"
              >
                <Table
                  columns={adjustmentColumns}
                  dataSource={filteredAdjustments}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 1000 }}
                  locale={{
                    emptyText: <Empty description="暂无待处理的调整申请" />
                  }}
                />
              </TabPane>
              <TabPane
                tab={
                  <span>
                    <HistoryOutlined />
                    审批历史
                    <Tag color="default" style={{ marginLeft: 8 }}>
                      {filteredAdjustments.filter(a => a.status !== 'pending').length}
                    </Tag>
                  </span>
                }
                key="history"
              >
                <Table
                  columns={historyColumns}
                  dataSource={filteredAdjustments}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                  scroll={{ x: 1100 }}
                  locale={{
                    emptyText: <Empty description="暂无审批历史记录" />
                  }}
                />
              </TabPane>
            </Tabs>
          </TabPane>

          <TabPane
            tab={
              <span>
                <ClockCircleOutlined />
                待审批
                <Tag color="gold" style={{ marginLeft: 8 }}>{pendingApprovals.length}</Tag>
              </span>
            }
            key="pending"
          >
            <Table
              columns={columns}
              dataSource={pendingApprovals}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
              locale={{
                emptyText: <Empty description="暂无待审批事项" />
              }}
            />
          </TabPane>

          <TabPane
            tab={
              <span>
                <CheckCircleOutlined />
                已处理
                <Tag color="default" style={{ marginLeft: 8 }}>{processedApprovals.length}</Tag>
              </span>
            }
            key="processed"
          >
            <Table
              columns={columns}
              dataSource={processedApprovals}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
              locale={{
                emptyText: <Empty description="暂无已处理事项" />
              }}
            />
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title="审批详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
          selectedRequest?.status === 'pending' && (
            <Space key="actions">
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={() => {
                  setDetailModalVisible(false)
                  handleAction(selectedRequest, 'reject')
                }}
              >
                拒绝
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => {
                  setDetailModalVisible(false)
                  handleAction(selectedRequest, 'approve')
                }}
              >
                批准
              </Button>
            </Space>
          )
        ]}
        width={700}
      >
        {selectedRequest && (
          <div>
            <Space style={{ marginBottom: 16 }}>
              <Tag color={typeMap[selectedRequest.type]?.color}>
                {typeMap[selectedRequest.type]?.label}
              </Tag>
              <Tag icon={statusMap[selectedRequest.status].icon} color={statusMap[selectedRequest.status].color}>
                {statusMap[selectedRequest.status].label}
              </Tag>
            </Space>

            <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>申请信息</Title>
            <Descriptions column={2} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="申请人">{getEmployeeName(selectedRequest.requesterId)}</Descriptions.Item>
              <Descriptions.Item label="审批人">{getEmployeeName(selectedRequest.approverId)}</Descriptions.Item>
              <Descriptions.Item label="申请时间">{dayjs(selectedRequest.createdAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              {selectedRequest.reviewedAt && (
                <Descriptions.Item label="审批时间">{dayjs(selectedRequest.reviewedAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              )}
            </Descriptions>

            <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>申请内容</Title>
            <div style={{ marginBottom: 16 }}>{getRequestSummary(selectedRequest)}</div>

            <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>关联排程详情</Title>
            {getScheduleDetail(selectedRequest)}

            {selectedRequest.comments && (
              <div style={{ marginTop: 16 }}>
                <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>审批意见</Title>
                <Card size="small" type="inner">
                  {selectedRequest.comments}
                </Card>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title={
          <Space>
            <DiffOutlined />
            改前改后对比
          </Space>
        }
        open={compareModalVisible}
        onCancel={() => setCompareModalVisible(false)}
        width={900}
        footer={[
          <Button key="close" onClick={() => setCompareModalVisible(false)}>
            关闭
          </Button>,
          selectedAdjustment?.status === 'pending' && (
            <Space key="actions">
              <Button
                danger
                icon={<CloseCircleOutlined />}
                onClick={() => {
                  setCompareModalVisible(false)
                  handleAdjustmentAction(selectedAdjustment, 'reject')
                }}
              >
                拒绝
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => {
                  setCompareModalVisible(false)
                  handleAdjustmentAction(selectedAdjustment, 'approve')
                }}
              >
                批准
              </Button>
            </Space>
          )
        ]}
      >
        {renderCompareContent()}
      </Modal>

      <Modal
        title={actionType === 'approve' ? '批准申请' : '拒绝申请'}
        open={actionModalVisible}
        onCancel={() => setActionModalVisible(false)}
        onOk={handleConfirmAction}
        okText={actionType === 'approve' ? '确认批准' : '确认拒绝'}
        okButtonProps={{ danger: actionType === 'reject' }}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="comments"
            label="审批意见"
            rules={[{ required: actionType === 'reject', message: '请输入拒绝原因' }]}
          >
            <TextArea
              rows={4}
              placeholder={actionType === 'approve' ? '请输入审批意见（可选）' : '请输入拒绝原因（必填）'}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Approvals
