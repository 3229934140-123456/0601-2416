import { useState, useEffect } from 'react'
import {
  Tabs,
  Table,
  DatePicker,
  Button,
  Select,
  Tag,
  Modal,
  Form,
  Input,
  Card,
  Space,
  Row,
  Col,
  Statistic,
  message,
  Typography
} from 'antd'
import {
  CalendarOutlined,
  UserOutlined,
  TeamOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EditOutlined,
  AppstoreAddOutlined,
  CheckSquareOutlined,
  InfoCircleOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import { schedulingEngine } from '@/services/schedulingEngine'
import { approvalService } from '@/services/approvalService'
import type {
  CleaningSchedule,
  BanquetServiceAssignment,
  ChefSchedule,
  Room,
  Employee,
  BanquetBooking,
  ScheduleStatus,
  ApprovalStatus,
  BanquetStatus
} from '@/types'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState } from '@/store'
import { triggerRefresh } from '@/store'

const { Title, Text } = Typography
const { Option } = Select
const { TextArea } = Input

interface CleaningScheduleWithDetails extends CleaningSchedule {
  roomNumber: string
  employeeName: string
}

interface BanquetAssignmentWithDetails extends BanquetServiceAssignment {
  banquetName: string
  employeeNames: string[]
}

interface ChefScheduleWithDetails extends ChefSchedule {
  employeeName: string
  banquetName?: string
}

const scheduleStatusMap: Record<ScheduleStatus | 'adjusting', { text: string; color: string }> = {
  pending: { text: '待审批', color: 'orange' },
  approved: { text: '已批准', color: 'green' },
  rejected: { text: '已拒绝', color: 'red' },
  adjusted: { text: '调整中', color: 'blue' },
  completed: { text: '已完成', color: 'default' },
  in_progress: { text: '进行中', color: 'blue' },
  adjusting: { text: '调整中', color: 'blue' }
}

const approvalStatusMap: Record<ApprovalStatus, { text: string; color: string }> = {
  pending: { text: '待审批', color: 'orange' },
  approved: { text: '已批准', color: 'green' },
  rejected: { text: '已拒绝', color: 'red' }
}

const priorityMap: Record<string, { text: string; color: string }> = {
  high: { text: '高', color: 'red' },
  medium: { text: '中', color: 'orange' },
  low: { text: '低', color: 'blue' }
}

const banquetStatusMap: Record<BanquetStatus, { text: string; color: string }> = {
  preparing: { text: '准备中', color: 'blue' },
  in_progress: { text: '进行中', color: 'green' },
  teardown: { text: '撤场', color: 'orange' },
  completed: { text: '已完成', color: 'default' },
  cancelled: { text: '已取消', color: 'red' }
}

function Scheduling() {
  const { refreshTrigger } = useSelector((state: RootState) => state.app)
  const dispatch = useDispatch()

  const [activeTab, setActiveTab] = useState('cleaning')
  const [loading, setLoading] = useState(false)

  const [cleaningDate, setCleaningDate] = useState<Dayjs>(dayjs())
  const [chefDate, setChefDate] = useState<Dayjs>(dayjs())

  const [cleaningSchedules, setCleaningSchedules] = useState<CleaningScheduleWithDetails[]>([])
  const [filteredCleaningSchedules, setFilteredCleaningSchedules] = useState<CleaningScheduleWithDetails[]>([])
  const [banquetAssignments, setBanquetAssignments] = useState<BanquetAssignmentWithDetails[]>([])
  const [filteredBanquetAssignments, setFilteredBanquetAssignments] = useState<BanquetAssignmentWithDetails[]>([])
  const [chefSchedules, setChefSchedules] = useState<ChefScheduleWithDetails[]>([])
  const [filteredChefSchedules, setFilteredChefSchedules] = useState<ChefScheduleWithDetails[]>([])

  const [rooms, setRooms] = useState<Room[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [banquets, setBanquets] = useState<BanquetBooking[]>([])

  const [cleaningStatusFilter, setCleaningStatusFilter] = useState<string>('all')
  const [banquetStatusFilter, setBanquetStatusFilter] = useState<string>('all')
  const [chefStatusFilter, setChefStatusFilter] = useState<string>('all')

  const [approvalModalVisible, setApprovalModalVisible] = useState(false)
  const [adjustmentModalVisible, setAdjustmentModalVisible] = useState(false)
  const [selectedSchedule, setSelectedSchedule] = useState<any>(null)
  const [scheduleType, setScheduleType] = useState<'cleaning' | 'banquet' | 'chef'>('cleaning')
  const [adjustmentForm] = Form.useForm()

  const [stats, setStats] = useState({
    totalSchedules: 0,
    pendingApproval: 0,
    inProgress: 0,
    completedToday: 0
  })

  const loadData = () => {
    setLoading(true)
    try {
      const allRooms = db.getAll('rooms')
      const allEmployees = db.getAll('employees')
      const allBanquets = db.getAll('banquetBookings')
      const allCleaningSchedules = db.getAll('cleaningSchedules')
      const allBanquetAssignments = db.getAll('banquetServiceAssignments')
      const allChefSchedules = db.getAll('chefSchedules')

      setRooms(allRooms)
      setEmployees(allEmployees)
      setBanquets(allBanquets)

      const cleaningWithDetails: CleaningScheduleWithDetails[] = allCleaningSchedules.map(schedule => {
        const room = allRooms.find(r => r.id === schedule.roomId)
        const employee = allEmployees.find(e => e.id === schedule.employeeId)
        return {
          ...schedule,
          roomNumber: room?.roomNumber || '未知',
          employeeName: employee?.name || '未分配'
        }
      })
      setCleaningSchedules(cleaningWithDetails)
      setFilteredCleaningSchedules(cleaningWithDetails)

      const banquetWithDetails: BanquetAssignmentWithDetails[] = allBanquetAssignments.map(assignment => {
        const banquet = allBanquets.find(b => b.id === assignment.banquetId)
        const names = assignment.employeeIds
          .map(id => allEmployees.find(e => e.id === id))
          .filter(Boolean)
          .map(e => e!.name)
        return {
          ...assignment,
          banquetName: banquet?.customerName || '未知宴会',
          employeeNames: names
        }
      })
      setBanquetAssignments(banquetWithDetails)
      setFilteredBanquetAssignments(banquetWithDetails)

      const chefWithDetails: ChefScheduleWithDetails[] = allChefSchedules.map(schedule => {
        const chef = allEmployees.find(e => e.id === schedule.employeeId)
        const banquet = schedule.assignedBanquetId ? allBanquets.find(b => b.id === schedule.assignedBanquetId) : undefined
        return {
          ...schedule,
          employeeName: chef?.name || '未知',
          banquetName: banquet?.customerName
        }
      })
      setChefSchedules(chefWithDetails)
      setFilteredChefSchedules(chefWithDetails)

      const today = dayjs().format('YYYY-MM-DD')
      const todayCleaning = allCleaningSchedules.filter(s => s.scheduledDate === today)
      const todayBanquet = allBanquetAssignments.filter(a => dayjs(a.startTime).format('YYYY-MM-DD') === today)
      const todayChef = allChefSchedules.filter(s => s.date === today)

      const allTodaySchedules = [...todayCleaning, ...todayBanquet, ...todayChef]

      setStats({
        totalSchedules: allTodaySchedules.length,
        pendingApproval: allTodaySchedules.filter(s => s.status === 'pending').length,
        inProgress: allTodaySchedules.filter(s => s.status === 'approved' || s.status === 'adjusted').length,
        completedToday: allTodaySchedules.filter(s => s.status === 'completed').length
      })
    } catch (error) {
      console.error('Failed to load data:', error)
      message.error('加载数据失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [refreshTrigger])

  useEffect(() => {
    let result = [...cleaningSchedules]
    if (cleaningStatusFilter !== 'all') {
      result = result.filter(s => s.status === cleaningStatusFilter)
    }
    setFilteredCleaningSchedules(result)
  }, [cleaningStatusFilter, cleaningSchedules])

  useEffect(() => {
    let result = [...banquetAssignments]
    if (banquetStatusFilter !== 'all') {
      result = result.filter(s => s.status === banquetStatusFilter)
    }
    setFilteredBanquetAssignments(result)
  }, [banquetStatusFilter, banquetAssignments])

  useEffect(() => {
    let result = [...chefSchedules]
    if (chefStatusFilter !== 'all') {
      result = result.filter(s => s.status === chefStatusFilter)
    }
    setFilteredChefSchedules(result)
  }, [chefStatusFilter, chefSchedules])

  const handleGenerateCleaningSchedule = () => {
    setLoading(true)
    try {
      const dateStr = cleaningDate.format('YYYY-MM-DD')
      const schedules = schedulingEngine.generateCleaningSchedule(dateStr)
      dispatch(triggerRefresh())
      message.success(`成功生成 ${schedules.length} 条清洁排程`)
      loadData()
    } catch (error) {
      console.error('Failed to generate cleaning schedule:', error)
      message.error('生成排程失败')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateBanquetAssignment = (banquetId: string) => {
    setLoading(true)
    try {
      const assignment = schedulingEngine.generateBanquetServiceAssignments(banquetId)
      if (assignment) {
        dispatch(triggerRefresh())
        message.success('服务人员安排成功')
        loadData()
      } else {
        message.warning('未找到可用的服务人员')
      }
    } catch (error) {
      console.error('Failed to generate banquet assignment:', error)
      message.error('生成安排失败')
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateChefSchedule = () => {
    setLoading(true)
    try {
      const dateStr = chefDate.format('YYYY-MM-DD')
      const schedules = schedulingEngine.generateChefSchedule(dateStr)
      dispatch(triggerRefresh())
      message.success(`成功生成 ${schedules.length} 条厨师排班`)
      loadData()
    } catch (error) {
      console.error('Failed to generate chef schedule:', error)
      message.error('生成排班失败')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitForApproval = (schedule: any, type: 'cleaning' | 'banquet' | 'chef') => {
    setSelectedSchedule(schedule)
    setScheduleType(type)
    setApprovalModalVisible(true)
  }

  const confirmSubmitForApproval = () => {
    if (!selectedSchedule) return
    try {
      const currentUser = db.getAll('employees')[0]
      const department = scheduleType === 'cleaning' ? 'front_office' : 'food_beverage'
      const approvalType = scheduleType === 'cleaning' ? 'cleaning' : scheduleType === 'banquet' ? 'banquet_service' : 'chef'

      approvalService.submitForApproval(
        approvalType,
        selectedSchedule.id,
        currentUser?.id || 'system',
        department
      )

      dispatch(triggerRefresh())
      message.success('已提交审批')
      setApprovalModalVisible(false)
      setSelectedSchedule(null)
      loadData()
    } catch (error) {
      console.error('Failed to submit for approval:', error)
      message.error('提交审批失败')
    }
  }

  const handleRequestAdjustment = (schedule: any, type: 'cleaning' | 'banquet' | 'chef') => {
    setSelectedSchedule(schedule)
    setScheduleType(type)
    adjustmentForm.resetFields()
    setAdjustmentModalVisible(true)
  }

  const confirmRequestAdjustment = async () => {
    try {
      const values = await adjustmentForm.validateFields()
      if (!selectedSchedule) return

      const currentUser = db.getAll('employees')[0]

      approvalService.requestAdjustment(
        scheduleType,
        selectedSchedule.id,
        currentUser?.id || 'system',
        values.requestedChanges || {},
        values.reason
      )

      dispatch(triggerRefresh())
      message.success('已提交调整申请')
      setAdjustmentModalVisible(false)
      setSelectedSchedule(null)
      adjustmentForm.resetFields()
      loadData()
    } catch (error) {
      console.error('Failed to request adjustment:', error)
    }
  }

  const handleStartSchedule = (schedule: CleaningSchedule) => {
    try {
      db.update('cleaningSchedules', schedule.id, {
        status: 'adjusted' as ScheduleStatus,
        startedAt: dayjs().toISOString()
      })
      dispatch(triggerRefresh())
      message.success('已开始清洁工作')
      loadData()
    } catch (error) {
      console.error('Failed to start schedule:', error)
      message.error('操作失败')
    }
  }

  const handleCompleteSchedule = (schedule: CleaningSchedule) => {
    try {
      db.update('cleaningSchedules', schedule.id, {
        status: 'completed' as ScheduleStatus,
        completedAt: dayjs().toISOString()
      })
      dispatch(triggerRefresh())
      message.success('已完成清洁工作')
      loadData()
    } catch (error) {
      console.error('Failed to complete schedule:', error)
      message.error('操作失败')
    }
  }

  const getDisplayStatus = (status: ScheduleStatus, startedAt?: string, completedAt?: string) => {
    if (completedAt) return 'completed'
    if (startedAt) return 'adjusted'
    return status
  }

  const cleaningColumns: ColumnsType<CleaningScheduleWithDetails> = [
    {
      title: '房间号',
      dataIndex: 'roomNumber',
      key: 'roomNumber',
      width: 100
    },
    {
      title: '保洁员',
      dataIndex: 'employeeName',
      key: 'employeeName',
      width: 100
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 80,
      render: (priority: string) => {
        const info = priorityMap[priority]
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '计划时间',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '预计时长',
      dataIndex: 'estimatedDuration',
      key: 'estimatedDuration',
      width: 100,
      render: (duration: number) => `${duration} 分钟`
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_, record) => {
        const displayStatus = getDisplayStatus(record.status, record.startedAt, record.completedAt)
        const info = scheduleStatusMap[displayStatus] || scheduleStatusMap.pending
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      fixed: 'right',
      render: (_, record) => {
        const displayStatus = getDisplayStatus(record.status, record.startedAt, record.completedAt)
        return (
          <Space size="small">
            {displayStatus === 'pending' && (
              <Button
                type="link"
                size="small"
                icon={<CheckSquareOutlined />}
                onClick={() => handleSubmitForApproval(record, 'cleaning')}
              >
                提交审批
              </Button>
            )}
            {(displayStatus === 'pending' || displayStatus === 'approved' || displayStatus === 'adjusted') && (
              <Button
                type="link"
                size="small"
                icon={<EditOutlined />}
                onClick={() => handleRequestAdjustment(record, 'cleaning')}
              >
                申请调整
              </Button>
            )}
            {displayStatus === 'approved' && !record.startedAt && (
              <Button
                type="link"
                size="small"
                icon={<PlayCircleOutlined />}
                onClick={() => handleStartSchedule(record)}
              >
                开始
              </Button>
            )}
            {displayStatus === 'adjusted' && record.startedAt && !record.completedAt && (
              <Button
                type="link"
                size="small"
                icon={<CheckCircleOutlined />}
                onClick={() => handleCompleteSchedule(record)}
              >
                完成
              </Button>
            )}
          </Space>
        )
      }
    }
  ]

  const banquetColumns: ColumnsType<BanquetAssignmentWithDetails> = [
    {
      title: '宴会名称',
      dataIndex: 'banquetName',
      key: 'banquetName',
      width: 150
    },
    {
      title: '服务人员',
      dataIndex: 'employeeNames',
      key: 'employeeNames',
      width: 200,
      render: (names: string[]) => names.join('、')
    },
    {
      title: '服务角色',
      dataIndex: 'role',
      key: 'role',
      width: 100,
      render: (role: string) => role === 'service' ? '服务人员' : role === 'catering' ? '餐饮服务' : '技术支持'
    },
    {
      title: '时间',
      key: 'time',
      width: 300,
      render: (_, record) => (
        <div>
          <div>{dayjs(record.startTime).format('YYYY-MM-DD HH:mm')}</div>
          <div style={{ color: '#999', fontSize: 12 }}>至 {dayjs(record.endTime).format('HH:mm')}</div>
        </div>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: ScheduleStatus) => {
        const info = scheduleStatusMap[status] || scheduleStatusMap.pending
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '审批状态',
      dataIndex: 'approvalStatus',
      key: 'approvalStatus',
      width: 100,
      render: (status: ApprovalStatus) => {
        const info = approvalStatusMap[status] || approvalStatusMap.pending
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {record.status === 'pending' && record.approvalStatus === 'pending' && (
            <Button
              type="link"
              size="small"
              icon={<CheckSquareOutlined />}
              onClick={() => handleSubmitForApproval(record, 'banquet')}
            >
              提交审批
            </Button>
          )}
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleRequestAdjustment(record, 'banquet')}
          >
            申请调整
          </Button>
        </Space>
      )
    }
  ]

  const chefColumns: ColumnsType<ChefScheduleWithDetails> = [
    {
      title: '厨师姓名',
      dataIndex: 'employeeName',
      key: 'employeeName',
      width: 120
    },
    {
      title: '岗位',
      dataIndex: 'station',
      key: 'station',
      width: 150
    },
    {
      title: '工作时间',
      key: 'workTime',
      width: 180,
      render: (_, record) => `${record.startTime} - ${record.endTime}`
    },
    {
      title: '关联宴会',
      dataIndex: 'banquetName',
      key: 'banquetName',
      width: 150,
      render: (name?: string) => name || '餐厅日常'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: ScheduleStatus) => {
        const info = scheduleStatusMap[status] || scheduleStatusMap.pending
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '审批状态',
      dataIndex: 'approvalStatus',
      key: 'approvalStatus',
      width: 100,
      render: (status: ApprovalStatus) => {
        const info = approvalStatusMap[status] || approvalStatusMap.pending
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {record.status === 'pending' && record.approvalStatus === 'pending' && (
            <Button
              type="link"
              size="small"
              icon={<CheckSquareOutlined />}
              onClick={() => handleSubmitForApproval(record, 'chef')}
            >
              提交审批
            </Button>
          )}
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleRequestAdjustment(record, 'chef')}
          >
            申请调整
          </Button>
        </Space>
      )
    }
  ]

  const renderCleaningTab = () => (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <DatePicker
              style={{ width: '100%' }}
              value={cleaningDate}
              onChange={(date) => date && setCleaningDate(date)}
              placeholder="选择排程日期"
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              value={cleaningStatusFilter}
              onChange={setCleaningStatusFilter}
              placeholder="状态筛选"
            >
              <Option value="all">全部状态</Option>
              <Option value="pending">待审批</Option>
              <Option value="approved">已批准</Option>
              <Option value="rejected">已拒绝</Option>
              <Option value="adjusted">调整中/进行中</Option>
              <Option value="completed">已完成</Option>
            </Select>
          </Col>
          <Col xs={24} md={14} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<AppstoreAddOutlined />}
              onClick={handleGenerateCleaningSchedule}
              loading={loading}
            >
              一键生成排程
            </Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={cleaningColumns}
          dataSource={filteredCleaningSchedules}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>
    </>
  )

  const renderBanquetTab = () => (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Select
              style={{ width: '100%' }}
              value={banquetStatusFilter}
              onChange={setBanquetStatusFilter}
              placeholder="状态筛选"
            >
              <Option value="all">全部状态</Option>
              <Option value="pending">待审批</Option>
              <Option value="approved">已批准</Option>
              <Option value="rejected">已拒绝</Option>
              <Option value="adjusted">调整中</Option>
              <Option value="completed">已完成</Option>
            </Select>
          </Col>
          <Col xs={24} md={18} style={{ textAlign: 'right' }}>
            <Title level={5} style={{ margin: 0, display: 'inline-block', marginRight: 16 }}>
              待安排宴会列表
            </Title>
          </Col>
        </Row>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]}>
          {banquets
            .filter(b => b.status !== 'cancelled' && b.status !== 'completed')
            .map(banquet => {
              const hasAssignment = banquetAssignments.some(a => a.banquetId === banquet.id)
              const statusInfo = banquetStatusMap[banquet.status]
              return (
                <Col xs={24} sm={12} lg={8} key={banquet.id}>
                  <Card
                    hoverable
                    style={{
                      borderLeft: `4px solid ${statusInfo.color}`
                    }}
                  >
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <Text strong>{banquet.customerName}</Text>
                        <Tag color={statusInfo.color}>{statusInfo.text}</Tag>
                      </div>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>
                        <CalendarOutlined /> {dayjs(banquet.startTime).format('YYYY-MM-DD HH:mm')} - {dayjs(banquet.endTime).format('HH:mm')}
                      </div>
                      <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                        <UserOutlined /> {banquet.guestCount} 人
                      </div>
                      {banquet.menuType && (
                        <div style={{ fontSize: 12, color: '#666', marginBottom: 12 }}>
                          菜单：{banquet.menuType}
                        </div>
                      )}
                      <Button
                        type={hasAssignment ? 'default' : 'primary'}
                        size="small"
                        icon={<TeamOutlined />}
                        onClick={() => handleGenerateBanquetAssignment(banquet.id)}
                        disabled={hasAssignment}
                        style={{ width: '100%' }}
                      >
                        {hasAssignment ? '已安排' : '生成服务安排'}
                      </Button>
                    </div>
                  </Card>
                </Col>
              )
            })}
        </Row>
      </Card>

      <Card title="服务排程列表">
        <Table
          columns={banquetColumns}
          dataSource={filteredBanquetAssignments}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1100 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>
    </>
  )

  const renderChefTab = () => (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <DatePicker
              style={{ width: '100%' }}
              value={chefDate}
              onChange={(date) => date && setChefDate(date)}
              placeholder="选择排班日期"
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              value={chefStatusFilter}
              onChange={setChefStatusFilter}
              placeholder="状态筛选"
            >
              <Option value="all">全部状态</Option>
              <Option value="pending">待审批</Option>
              <Option value="approved">已批准</Option>
              <Option value="rejected">已拒绝</Option>
              <Option value="adjusted">调整中</Option>
              <Option value="completed">已完成</Option>
            </Select>
          </Col>
          <Col xs={24} md={14} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<AppstoreAddOutlined />}
              onClick={handleGenerateChefSchedule}
              loading={loading}
            >
              一键生成排班
            </Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={chefColumns}
          dataSource={filteredChefSchedules}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1000 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>
    </>
  )

  const tabItems = [
    {
      key: 'cleaning',
      label: (
        <span>
          <CalendarOutlined />
          客房清洁排程
        </span>
      ),
      children: renderCleaningTab()
    },
    {
      key: 'banquet',
      label: (
        <span>
          <TeamOutlined />
          宴会服务排程
        </span>
      ),
      children: renderBanquetTab()
    },
    {
      key: 'chef',
      label: (
        <span>
          <UserOutlined />
          厨师排班
        </span>
      ),
      children: renderChefTab()
    }
  ]

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="今日排程总数"
              value={stats.totalSchedules}
              prefix={<CalendarOutlined style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="待审批"
              value={stats.pendingApproval}
              prefix={<ClockCircleOutlined style={{ color: '#fa8c16' }} />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="进行中"
              value={stats.inProgress}
              prefix={<PlayCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="今日完成"
              value={stats.completedToday}
              prefix={<CheckCircleOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Card bodyStyle={{ padding: 0 }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          style={{ padding: '0 24px' }}
        />
      </Card>

      <Modal
        title="提交审批"
        open={approvalModalVisible}
        onOk={confirmSubmitForApproval}
        onCancel={() => {
          setApprovalModalVisible(false)
          setSelectedSchedule(null)
        }}
        okText="确认提交"
        cancelText="取消"
      >
        {selectedSchedule && (
          <div style={{ padding: '16px 0' }}>
            <p>
              <InfoCircleOutlined style={{ color: '#1890ff', marginRight: 8 }} />
              确认提交以下排程进行审批：
            </p>
            <div style={{ padding: 16, backgroundColor: '#f5f5f5', borderRadius: 4, marginTop: 16 }}>
              {scheduleType === 'cleaning' && (
                <>
                  <p>房间号：{selectedSchedule.roomNumber}</p>
                  <p>保洁员：{selectedSchedule.employeeName}</p>
                  <p>计划时间：{dayjs(selectedSchedule.startTime).format('YYYY-MM-DD HH:mm')}</p>
                </>
              )}
              {scheduleType === 'banquet' && (
                <>
                  <p>宴会名称：{selectedSchedule.banquetName}</p>
                  <p>服务人员：{selectedSchedule.employeeNames?.join('、')}</p>
                </>
              )}
              {scheduleType === 'chef' && (
                <>
                  <p>厨师：{selectedSchedule.employeeName}</p>
                  <p>岗位：{selectedSchedule.station}</p>
                  <p>工作时间：{selectedSchedule.startTime} - {selectedSchedule.endTime}</p>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="申请调整"
        open={adjustmentModalVisible}
        onOk={confirmRequestAdjustment}
        onCancel={() => {
          setAdjustmentModalVisible(false)
          setSelectedSchedule(null)
          adjustmentForm.resetFields()
        }}
        okText="提交申请"
        cancelText="取消"
        width={500}
      >
        <Form
          form={adjustmentForm}
          layout="vertical"
        >
          <Form.Item
            name="requestedChanges"
            label="调整内容"
            rules={[{ required: true, message: '请输入调整内容' }]}
          >
            <TextArea
              rows={3}
              placeholder="请描述需要调整的内容（如：调整时间、更换人员等）"
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="调整原因"
            rules={[{ required: true, message: '请输入调整原因' }]}
          >
            <TextArea
              rows={3}
              placeholder="请说明调整的原因"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Scheduling
