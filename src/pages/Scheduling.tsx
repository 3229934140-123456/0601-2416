import { useState, useEffect, useMemo } from 'react'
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
  Typography,
  Switch,
  Descriptions,
  Divider,
  List,
  Avatar,
  Tooltip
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
  InfoCircleOutlined,
  HistoryOutlined,
  EyeOutlined,
  ApartmentOutlined,
  UserSwitchOutlined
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
  BanquetStatus,
  AdjustmentRequest
} from '@/types'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState } from '@/store'
import { triggerRefresh } from '@/store'

const { Title, Text } = Typography
const { Option } = Select
const { TextArea } = Input

type DepartmentFilter = 'all' | 'housekeeping' | 'food_beverage' | 'engineering'

interface CleaningScheduleWithDetails extends CleaningSchedule {
  roomNumber: string
  employeeName: string
  adjustments: AdjustmentRequest[]
}

interface BanquetAssignmentWithDetails extends BanquetServiceAssignment {
  banquetName: string
  employeeNames: string[]
  adjustments: AdjustmentRequest[]
}

interface ChefScheduleWithDetails extends ChefSchedule {
  employeeName: string
  banquetName?: string
  adjustments: AdjustmentRequest[]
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

const adjustmentStatusMap: Record<string, { text: string; color: string }> = {
  pending: { text: '待审批', color: 'orange' },
  approved: { text: '已批准', color: 'green' },
  rejected: { text: '已拒绝', color: 'red' }
}

function Scheduling() {
  const { refreshTrigger } = useSelector((state: RootState) => state.app)
  const dispatch = useDispatch()

  const currentUser = useMemo(() => db.getAll('employees')[0], [refreshTrigger])

  const [activeTab, setActiveTab] = useState('cleaning')
  const [loading, setLoading] = useState(false)

  const [cleaningDate, setCleaningDate] = useState<Dayjs>(dayjs())
  const [chefDate, setChefDate] = useState<Dayjs>(dayjs())

  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>('all')
  const [onlyMine, setOnlyMine] = useState(false)

  const [cleaningSchedules, setCleaningSchedules] = useState<CleaningScheduleWithDetails[]>([])
  const [filteredCleaningSchedules, setFilteredCleaningSchedules] = useState<CleaningScheduleWithDetails[]>([])
  const [banquetAssignments, setBanquetAssignments] = useState<BanquetAssignmentWithDetails[]>([])
  const [filteredBanquetAssignments, setFilteredBanquetAssignments] = useState<BanquetAssignmentWithDetails[]>([])
  const [chefSchedules, setChefSchedules] = useState<ChefScheduleWithDetails[]>([])
  const [filteredChefSchedules, setFilteredChefSchedules] = useState<ChefScheduleWithDetails[]>([])

  const [rooms, setRooms] = useState<Room[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [banquets, setBanquets] = useState<BanquetBooking[]>([])
  const [adjustmentRequests, setAdjustmentRequests] = useState<AdjustmentRequest[]>([])

  const [cleaningStatusFilter, setCleaningStatusFilter] = useState<string>('all')
  const [banquetStatusFilter, setBanquetStatusFilter] = useState<string>('all')
  const [chefStatusFilter, setChefStatusFilter] = useState<string>('all')

  const [approvalModalVisible, setApprovalModalVisible] = useState(false)
  const [adjustmentModalVisible, setAdjustmentModalVisible] = useState(false)
  const [historyModalVisible, setHistoryModalVisible] = useState(false)
  const [selectedSchedule, setSelectedSchedule] = useState<any>(null)
  const [selectedHistorySchedule, setSelectedHistorySchedule] = useState<any>(null)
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
      const allAdjustmentRequests = db.getAll('adjustmentRequests')

      setRooms(allRooms)
      setEmployees(allEmployees)
      setBanquets(allBanquets)
      setAdjustmentRequests(allAdjustmentRequests)

      const getAdjustments = (scheduleId: string, type: string) => 
        allAdjustmentRequests.filter(a => a.scheduleId === scheduleId && a.scheduleType === type)

      const cleaningWithDetails: CleaningScheduleWithDetails[] = allCleaningSchedules.map(schedule => {
        const room = allRooms.find(r => r.id === schedule.roomId)
        const employee = allEmployees.find(e => e.id === schedule.employeeId)
        return {
          ...schedule,
          roomNumber: room?.roomNumber || '未知',
          employeeName: employee?.name || '未分配',
          adjustments: getAdjustments(schedule.id, 'cleaning')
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
          employeeNames: names,
          adjustments: getAdjustments(assignment.id, 'banquet')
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
          banquetName: banquet?.customerName,
          adjustments: getAdjustments(schedule.id, 'chef')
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
    
    if (onlyMine && currentUser) {
      result = result.filter(s => s.employeeId === currentUser.id)
    }
    
    setFilteredCleaningSchedules(result)
  }, [cleaningStatusFilter, cleaningSchedules, onlyMine, currentUser])

  useEffect(() => {
    let result = [...banquetAssignments]
    
    if (banquetStatusFilter !== 'all') {
      result = result.filter(s => s.status === banquetStatusFilter)
    }
    
    if (onlyMine && currentUser) {
      result = result.filter(s => s.employeeIds.includes(currentUser.id))
    }
    
    setFilteredBanquetAssignments(result)
  }, [banquetStatusFilter, banquetAssignments, onlyMine, currentUser])

  useEffect(() => {
    let result = [...chefSchedules]
    
    if (chefStatusFilter !== 'all') {
      result = result.filter(s => s.status === chefStatusFilter)
    }
    
    if (onlyMine && currentUser) {
      result = result.filter(s => s.employeeId === currentUser.id)
    }
    
    setFilteredChefSchedules(result)
  }, [chefStatusFilter, chefSchedules, onlyMine, currentUser])

  const visibleTabs = useMemo(() => {
    const tabs = []
    if (departmentFilter === 'all' || departmentFilter === 'housekeeping') {
      tabs.push({
        key: 'cleaning',
        label: (
          <span>
            <CalendarOutlined />
            客房清洁排程
          </span>
        )
      })
    }
    if (departmentFilter === 'all' || departmentFilter === 'food_beverage') {
      tabs.push({
        key: 'banquet',
        label: (
          <span>
            <TeamOutlined />
            宴会服务排程
          </span>
        )
      }, {
        key: 'chef',
        label: (
          <span>
            <UserOutlined />
            厨师排班
          </span>
        )
      })
    }
    return tabs
  }, [departmentFilter])

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.find(t => t.key === activeTab)) {
      setActiveTab(visibleTabs[0].key)
    }
  }, [departmentFilter, visibleTabs, activeTab])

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
    
    if (type === 'cleaning') {
      adjustmentForm.setFieldsValue({
        startTime: dayjs(schedule.startTime),
        employeeId: schedule.employeeId,
        notes: schedule.notes || '',
        reason: ''
      })
    } else if (type === 'banquet') {
      adjustmentForm.setFieldsValue({
        startTime: dayjs(schedule.startTime),
        endTime: dayjs(schedule.endTime),
        employeeIds: schedule.employeeIds,
        reason: ''
      })
    } else if (type === 'chef') {
      adjustmentForm.setFieldsValue({
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        employeeId: schedule.employeeId,
        station: schedule.station,
        reason: ''
      })
    }
    
    setAdjustmentModalVisible(true)
  }

  const confirmRequestAdjustment = async () => {
    try {
      const values = await adjustmentForm.validateFields()
      if (!selectedSchedule) return

      const requestedChanges: Record<string, any> = {}
      
      if (scheduleType === 'cleaning') {
        if (values.startTime && !dayjs(selectedSchedule.startTime).isSame(dayjs(values.startTime))) {
          requestedChanges.startTime = dayjs(values.startTime).toISOString()
        }
        if (values.employeeId && values.employeeId !== selectedSchedule.employeeId) {
          requestedChanges.employeeId = values.employeeId
        }
        if (values.notes !== (selectedSchedule.notes || '')) {
          requestedChanges.notes = values.notes
        }
      } else if (scheduleType === 'banquet') {
        if (values.startTime && !dayjs(selectedSchedule.startTime).isSame(dayjs(values.startTime))) {
          requestedChanges.startTime = dayjs(values.startTime).toISOString()
        }
        if (values.endTime && !dayjs(selectedSchedule.endTime).isSame(dayjs(values.endTime))) {
          requestedChanges.endTime = dayjs(values.endTime).toISOString()
        }
        if (values.employeeIds && JSON.stringify(values.employeeIds.sort()) !== JSON.stringify(selectedSchedule.employeeIds.sort())) {
          requestedChanges.employeeIds = values.employeeIds
        }
      } else if (scheduleType === 'chef') {
        if (values.startTime && values.startTime !== selectedSchedule.startTime) {
          requestedChanges.startTime = values.startTime
        }
        if (values.endTime && values.endTime !== selectedSchedule.endTime) {
          requestedChanges.endTime = values.endTime
        }
        if (values.employeeId && values.employeeId !== selectedSchedule.employeeId) {
          requestedChanges.employeeId = values.employeeId
        }
        if (values.station && values.station !== selectedSchedule.station) {
          requestedChanges.station = values.station
        }
      }

      if (Object.keys(requestedChanges).length === 0) {
        message.warning('请至少修改一项内容')
        return
      }

      approvalService.requestAdjustment(
        scheduleType,
        selectedSchedule.id,
        currentUser?.id || 'system',
        requestedChanges,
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

  const handleConfirmReceive = (schedule: any, type: 'cleaning' | 'banquet' | 'chef') => {
    try {
      const success = approvalService.confirmSchedule(type, schedule.id, currentUser?.id || '')
      if (success) {
        dispatch(triggerRefresh())
        message.success('已确认接收任务')
        loadData()
      } else {
        message.error('确认接收失败')
      }
    } catch (error) {
      console.error('Failed to confirm schedule:', error)
      message.error('操作失败')
    }
  }

  const handleViewHistory = (schedule: any, type: 'cleaning' | 'banquet' | 'chef') => {
    setSelectedHistorySchedule(schedule)
    setScheduleType(type)
    setHistoryModalVisible(true)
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

  const getEmployeeName = (employeeId: string) => {
    const emp = employees.find(e => e.id === employeeId)
    return emp?.name || '未知'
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
      title: '调整记录',
      key: 'adjustments',
      width: 100,
      render: (_, record) => (
        <Tooltip title="查看调整历史">
          <Button
            type="link"
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewHistory(record, 'cleaning')}
          >
            {record.adjustments.length} 条
          </Button>
        </Tooltip>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 320,
      fixed: 'right',
      render: (_, record) => {
        const displayStatus = getDisplayStatus(record.status, record.startedAt, record.completedAt)
        const isMine = currentUser && record.employeeId === currentUser.id
        return (
          <Space size="small" wrap>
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
            {displayStatus === 'approved' && isMine && !record.startedAt && (
              <Button
                type="link"
                size="small"
                icon={<UserSwitchOutlined />}
                onClick={() => handleConfirmReceive(record, 'cleaning')}
              >
                确认接收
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
      title: '调整记录',
      key: 'adjustments',
      width: 100,
      render: (_, record) => (
        <Tooltip title="查看调整历史">
          <Button
            type="link"
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewHistory(record, 'banquet')}
          >
            {record.adjustments.length} 条
          </Button>
        </Tooltip>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => {
        const isMine = currentUser && record.employeeIds.includes(currentUser.id)
        return (
          <Space size="small" wrap>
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
            {record.status === 'approved' && record.approvalStatus === 'approved' && isMine && (
              <Button
                type="link"
                size="small"
                icon={<UserSwitchOutlined />}
                onClick={() => handleConfirmReceive(record, 'banquet')}
              >
                确认接收
              </Button>
            )}
          </Space>
        )
      }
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
      title: '调整记录',
      key: 'adjustments',
      width: 100,
      render: (_, record) => (
        <Tooltip title="查看调整历史">
          <Button
            type="link"
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => handleViewHistory(record, 'chef')}
          >
            {record.adjustments.length} 条
          </Button>
        </Tooltip>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => {
        const isMine = currentUser && record.employeeId === currentUser.id
        return (
          <Space size="small" wrap>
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
            {record.status === 'approved' && record.approvalStatus === 'approved' && isMine && (
              <Button
                type="link"
                size="small"
                icon={<UserSwitchOutlined />}
                onClick={() => handleConfirmReceive(record, 'chef')}
              >
                确认接收
              </Button>
            )}
          </Space>
        )
      }
    }
  ]

  const renderAdjustmentFields = () => {
    if (!selectedSchedule) return null

    if (scheduleType === 'cleaning') {
      const housekeepers = employees.filter(e => e.role === 'housekeeper' || e.department === '客房部')
      return (
        <>
          <Form.Item
            name="startTime"
            label="开始时间"
          >
            <DatePicker
              showTime
              style={{ width: '100%' }}
              format="YYYY-MM-DD HH:mm"
            />
          </Form.Item>
          <Form.Item
            name="employeeId"
            label="保洁人员"
          >
            <Select placeholder="选择保洁人员">
              {housekeepers.map(emp => (
                <Option key={emp.id} value={emp.id}>{emp.name}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="notes"
            label="备注"
          >
            <TextArea rows={2} placeholder="备注信息" />
          </Form.Item>
        </>
      )
    }

    if (scheduleType === 'banquet') {
      const waiters = employees.filter(e => e.role === 'waiter' || e.department === '餐饮部')
      return (
        <>
          <Form.Item
            name="startTime"
            label="开始时间"
          >
            <DatePicker
              showTime
              style={{ width: '100%' }}
              format="YYYY-MM-DD HH:mm"
            />
          </Form.Item>
          <Form.Item
            name="endTime"
            label="结束时间"
          >
            <DatePicker
              showTime
              style={{ width: '100%' }}
              format="YYYY-MM-DD HH:mm"
            />
          </Form.Item>
          <Form.Item
            name="employeeIds"
            label="服务人员"
          >
            <Select
              mode="multiple"
              placeholder="选择服务人员"
              style={{ width: '100%' }}
            >
              {waiters.map(emp => (
                <Option key={emp.id} value={emp.id}>{emp.name}</Option>
              ))}
            </Select>
          </Form.Item>
        </>
      )
    }

    if (scheduleType === 'chef') {
      const chefs = employees.filter(e => e.role === 'chef' || e.department === '餐饮部')
      return (
        <>
          <Form.Item
            name="startTime"
            label="开始时间"
          >
            <Input placeholder="如：08:00" />
          </Form.Item>
          <Form.Item
            name="endTime"
            label="结束时间"
          >
            <Input placeholder="如：17:00" />
          </Form.Item>
          <Form.Item
            name="employeeId"
            label="厨师"
          >
            <Select placeholder="选择厨师">
              {chefs.map(emp => (
                <Option key={emp.id} value={emp.id}>{emp.name}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="station"
            label="岗位"
          >
            <Input placeholder="岗位名称" />
          </Form.Item>
        </>
      )
    }

    return null
  }

  const renderOriginalData = () => {
    if (!selectedSchedule) return null

    if (scheduleType === 'cleaning') {
      return (
        <Descriptions size="small" column={1}>
          <Descriptions.Item label="房间号">{selectedSchedule.roomNumber}</Descriptions.Item>
          <Descriptions.Item label="保洁员">{selectedSchedule.employeeName}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{dayjs(selectedSchedule.startTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
          <Descriptions.Item label="预计时长">{selectedSchedule.estimatedDuration} 分钟</Descriptions.Item>
          <Descriptions.Item label="备注">{selectedSchedule.notes || '无'}</Descriptions.Item>
        </Descriptions>
      )
    }

    if (scheduleType === 'banquet') {
      return (
        <Descriptions size="small" column={1}>
          <Descriptions.Item label="宴会名称">{selectedSchedule.banquetName}</Descriptions.Item>
          <Descriptions.Item label="服务人员">{selectedSchedule.employeeNames?.join('、') || '无'}</Descriptions.Item>
          <Descriptions.Item label="开始时间">{dayjs(selectedSchedule.startTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
          <Descriptions.Item label="结束时间">{dayjs(selectedSchedule.endTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
          <Descriptions.Item label="服务角色">{selectedSchedule.role === 'service' ? '服务人员' : selectedSchedule.role === 'catering' ? '餐饮服务' : '技术支持'}</Descriptions.Item>
        </Descriptions>
      )
    }

    if (scheduleType === 'chef') {
      return (
        <Descriptions size="small" column={1}>
          <Descriptions.Item label="厨师姓名">{selectedSchedule.employeeName}</Descriptions.Item>
          <Descriptions.Item label="岗位">{selectedSchedule.station}</Descriptions.Item>
          <Descriptions.Item label="工作时间">{selectedSchedule.startTime} - {selectedSchedule.endTime}</Descriptions.Item>
          <Descriptions.Item label="关联宴会">{selectedSchedule.banquetName || '餐厅日常'}</Descriptions.Item>
        </Descriptions>
      )
    }

    return null
  }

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
          scroll={{ x: 1200 }}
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
          scroll={{ x: 1300 }}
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
          scroll={{ x: 1200 }}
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

  const tabItems = visibleTabs.map(tab => ({
    ...tab,
    children: tab.key === 'cleaning' ? renderCleaningTab() : tab.key === 'banquet' ? renderBanquetTab() : renderChefTab()
  }))

  const renderHistoryList = () => {
    if (!selectedHistorySchedule || !selectedHistorySchedule.adjustments || selectedHistorySchedule.adjustments.length === 0) {
      return (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
          <InfoCircleOutlined style={{ fontSize: 48, marginBottom: 16 }} />
          <p>暂无调整记录</p>
        </div>
      )
    }

    return (
      <List
        itemLayout="vertical"
        dataSource={selectedHistorySchedule.adjustments}
        renderItem={(item: AdjustmentRequest) => {
          const statusInfo = adjustmentStatusMap[item.status] || adjustmentStatusMap.pending
          const applicant = employees.find(e => e.id === item.employeeId)
          const supervisor = item.supervisorId ? employees.find(e => e.id === item.supervisorId) : null
          
          return (
            <List.Item key={item.id}>
              <List.Item.Meta
                avatar={<Avatar icon={<UserOutlined />} />}
                title={
                  <Space>
                    <span>{applicant?.name || '未知申请人'}</span>
                    <Tag color={statusInfo.color}>{statusInfo.text}</Tag>
                  </Space>
                }
                description={dayjs(item.createdAt).format('YYYY-MM-DD HH:mm:ss')}
              />
              <div style={{ marginTop: 8 }}>
                <p><strong>调整原因：</strong>{item.reason}</p>
                <p><strong>调整内容：</strong></p>
                <div style={{ padding: 12, backgroundColor: '#f5f5f5', borderRadius: 4, marginBottom: 8 }}>
                  {Object.entries(item.requestedChanges).map(([key, value]) => (
                    <div key={key} style={{ marginBottom: 4 }}>
                      <span style={{ color: '#666' }}>{key}：</span>
                      <span>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</span>
                    </div>
                  ))}
                </div>
                {item.supervisorComments && (
                  <p><strong>审批意见：</strong>{item.supervisorComments}</p>
                )}
                {supervisor && item.reviewedAt && (
                  <p style={{ color: '#999', fontSize: 12 }}>
                    审批人：{supervisor.name} | 审批时间：{dayjs(item.reviewedAt).format('YYYY-MM-DD HH:mm:ss')}
                  </p>
                )}
              </div>
            </List.Item>
          )
        }}
      />
    )
  }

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

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ApartmentOutlined style={{ color: '#1890ff' }} />
              <Text strong>部门视角：</Text>
              <Select
                style={{ flex: 1 }}
                value={departmentFilter}
                onChange={(value: DepartmentFilter) => setDepartmentFilter(value)}
              >
                <Option value="all">全部部门</Option>
                <Option value="housekeeping">客房部</Option>
                <Option value="food_beverage">餐饮部</Option>
                <Option value="engineering">工程部</Option>
              </Select>
            </div>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <EyeOutlined style={{ color: '#1890ff' }} />
              <Text strong>只看我的：</Text>
              <Switch
                checked={onlyMine}
                onChange={setOnlyMine}
              />
              {currentUser && (
                <Tag color="blue" style={{ marginLeft: 8 }}>
                  <UserOutlined /> {currentUser.name}
                </Tag>
              )}
            </div>
          </Col>
        </Row>
      </Card>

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
              {renderOriginalData()}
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
        width={700}
      >
        {selectedSchedule && (
          <Row gutter={24}>
            <Col span={12}>
              <Title level={5} style={{ marginTop: 0 }}>
                <InfoCircleOutlined style={{ color: '#1890ff', marginRight: 8 }} />
                原数据
              </Title>
              <div style={{ padding: 12, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                {renderOriginalData()}
              </div>
            </Col>
            <Col span={12}>
              <Title level={5} style={{ marginTop: 0 }}>
                <EditOutlined style={{ color: '#52c41a', marginRight: 8 }} />
                修改内容
              </Title>
              <Form
                form={adjustmentForm}
                layout="vertical"
              >
                {renderAdjustmentFields()}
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
            </Col>
          </Row>
        )}
      </Modal>

      <Modal
        title="调整历史记录"
        open={historyModalVisible}
        onCancel={() => {
          setHistoryModalVisible(false)
          setSelectedHistorySchedule(null)
        }}
        footer={[
          <Button key="close" onClick={() => {
            setHistoryModalVisible(false)
            setSelectedHistorySchedule(null)
          }}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedHistorySchedule && (
          <div>
            <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #f0f0f0' }}>
              <Text strong>排程信息：</Text>
              {scheduleType === 'cleaning' && (
                <span>房间 {selectedHistorySchedule.roomNumber} - {selectedHistorySchedule.employeeName}</span>
              )}
              {scheduleType === 'banquet' && (
                <span>{selectedHistorySchedule.banquetName}</span>
              )}
              {scheduleType === 'chef' && (
                <span>{selectedHistorySchedule.employeeName} - {selectedHistorySchedule.station}</span>
              )}
            </div>
            {renderHistoryList()}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Scheduling
