import { useState, useEffect, useMemo } from 'react'
import {
  Table,
  Form,
  Input,
  DatePicker,
  Select,
  Button,
  Modal,
  Card,
  Tag,
  Space,
  Row,
  Col,
  Statistic,
  message,
  InputNumber,
  Descriptions,
  Tabs,
  Badge,
  Typography,
  Divider
} from 'antd'
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  CalendarOutlined,
  UserOutlined,
  TeamOutlined,
  MoneyCollectOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SettingOutlined,
  ApartmentOutlined,
  CloseCircleOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import { schedulingEngine } from '@/services/schedulingEngine'
import type { BanquetBooking, BanquetHall, BanquetStatus, Employee, BanquetServiceAssignment } from '@/types'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState } from '@/store'
import { triggerRefresh } from '@/store'

const { Title, Text } = Typography
const { RangePicker } = DatePicker

interface BanquetWithDetails extends BanquetBooking {
  hallName: string
  hallCapacity: number
}

interface BanquetFormData {
  hallId: string
  customerName: string
  contactPhone: string
  eventType: 'wedding' | 'conference' | 'banquet' | 'meeting' | 'other'
  guestCount: number
  startTime: Dayjs
  endTime: Dayjs
  menuType?: string
  totalAmount: number
  deposit: number
  specialRequirements?: string
}

const statusMap: Record<BanquetStatus, { text: string; color: string; icon: any }> = {
  preparing: { text: '准备中', color: 'blue', icon: ClockCircleOutlined },
  in_progress: { text: '进行中', color: 'green', icon: PlayCircleOutlined },
  teardown: { text: '撤场', color: 'orange', icon: PauseCircleOutlined },
  completed: { text: '已完成', color: 'default', icon: CheckCircleOutlined },
  cancelled: { text: '已取消', color: 'red', icon: CloseCircleOutlined }
}

const eventTypeMap: Record<string, string> = {
  wedding: '婚礼',
  conference: '会议',
  banquet: '宴会',
  meeting: '小型会议',
  other: '其他'
}

const statusFlow: Record<BanquetStatus, BanquetStatus | null> = {
  preparing: 'in_progress',
  in_progress: 'teardown',
  teardown: 'completed',
  completed: null,
  cancelled: null
}

function Banquets() {
  const { refreshTrigger } = useSelector((state: RootState) => state.app)
  const dispatch = useDispatch()
  
  const [banquets, setBanquets] = useState<BanquetWithDetails[]>([])
  const [filteredBanquets, setFilteredBanquets] = useState<BanquetWithDetails[]>([])
  const [halls, setHalls] = useState<BanquetHall[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [assignments, setAssignments] = useState<BanquetServiceAssignment[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [statusModalVisible, setStatusModalVisible] = useState(false)
  const [staffModalVisible, setStaffModalVisible] = useState(false)
  const [selectedBanquet, setSelectedBanquet] = useState<BanquetWithDetails | null>(null)
  const [form] = Form.useForm<BanquetFormData>()
  const [staffForm] = Form.useForm()
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState<BanquetStatus | 'all'>('all')
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)
  const [activeTab, setActiveTab] = useState('bookings')

  const [stats, setStats] = useState({
    todayBanquets: 0,
    monthlyRevenue: 0,
    inProgressCount: 0,
    totalBanquets: 0
  })

  const loadData = () => {
    setLoading(true)
    try {
      const allBanquets = db.getAll('banquetBookings')
      const allHalls = db.getAll('banquetHalls')
      const allEmployees = db.getAll('employees')
      const allAssignments = db.getAll('banquetServiceAssignments')

      setHalls(allHalls)
      setEmployees(allEmployees)
      setAssignments(allAssignments)

      const banquetsWithDetails: BanquetWithDetails[] = allBanquets.map(banquet => {
        const hall = allHalls.find(h => h.id === banquet.hallId)
        return {
          ...banquet,
          hallName: hall?.name || '未知宴会厅',
          hallCapacity: hall?.capacity || 0
        }
      })

      setBanquets(banquetsWithDetails)
      setFilteredBanquets(banquetsWithDetails)

      const today = dayjs().format('YYYY-MM-DD')
      const todayBanquets = banquetsWithDetails.filter(b => 
        dayjs(b.startTime).format('YYYY-MM-DD') === today && b.status !== 'cancelled'
      ).length

      const currentMonth = dayjs().format('YYYY-MM')
      const monthlyRevenue = banquetsWithDetails
        .filter(b => dayjs(b.startTime).format('YYYY-MM') === currentMonth && b.status !== 'cancelled')
        .reduce((sum, b) => sum + b.totalAmount, 0)

      const inProgressCount = banquetsWithDetails.filter(b => b.status === 'in_progress').length
      const totalBanquets = banquetsWithDetails.length

      setStats({
        todayBanquets,
        monthlyRevenue,
        inProgressCount,
        totalBanquets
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
    let result = [...banquets]

    if (searchText) {
      const lowerSearch = searchText.toLowerCase()
      result = result.filter(b =>
        b.customerName.toLowerCase().includes(lowerSearch) ||
        b.hallName.toLowerCase().includes(lowerSearch) ||
        b.id.toLowerCase().includes(lowerSearch)
      )
    }

    if (statusFilter !== 'all') {
      result = result.filter(b => b.status === statusFilter)
    }

    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].startOf('day')
      const end = dateRange[1].endOf('day')
      result = result.filter(b => {
        const banquetStart = dayjs(b.startTime)
        const banquetEnd = dayjs(b.endTime)
        return banquetStart.isBefore(end) && banquetEnd.isAfter(start)
      })
    }

    setFilteredBanquets(result)
  }, [searchText, statusFilter, dateRange, banquets])

  const hallStatusOverview = useMemo(() => {
    const now = dayjs()
    return halls.map(hall => {
      const currentBanquet = banquets.find(b => {
        if (b.hallId !== hall.id || b.status === 'cancelled' || b.status === 'completed') return false
        const start = dayjs(b.startTime)
        const end = dayjs(b.endTime)
        return now.isAfter(start) && now.isBefore(end)
      })

      const upcomingBanquet = banquets
        .filter(b => b.hallId === hall.id && b.status !== 'cancelled' && b.status !== 'completed')
        .filter(b => dayjs(b.startTime).isAfter(now))
        .sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf())[0]

      let status: BanquetStatus | 'available' = 'available'
      if (currentBanquet) {
        status = currentBanquet.status
      }

      return {
        ...hall,
        currentStatus: status,
        currentBanquet,
        upcomingBanquet
      }
    })
  }, [halls, banquets])

  const handleCreateBanquet = async () => {
    try {
      const values = await form.validateFields()

      if (values.startTime.isAfter(values.endTime)) {
        message.error('开始时间不能晚于结束时间')
        return
      }

      const duration = values.endTime.diff(values.startTime, 'hour')
      if (duration < 1) {
        message.error('宴会时长至少为1小时')
        return
      }

      const hall = halls.find(h => h.id === values.hallId)
      if (!hall) {
        message.error('请选择有效的宴会厅')
        return
      }

      if (values.guestCount > hall.capacity) {
        message.error(`人数超过宴会厅最大容量(${hall.capacity}人)`)
        return
      }

      const conflictCheck = schedulingEngine.validateBanquetTimeConflict({
        hallId: values.hallId,
        startTime: values.startTime.toISOString(),
        endTime: values.endTime.toISOString()
      })

      if (!conflictCheck) {
        message.error('该宴会厅在所选时间段存在时间冲突（含1小时清场时间），请重新选择时间')
        return
      }

      const now = dayjs().toISOString()
      const newBanquet: Omit<BanquetBooking, 'id'> = {
        hallId: values.hallId,
        customerName: values.customerName,
        contactPhone: values.contactPhone,
        eventType: values.eventType,
        guestCount: values.guestCount,
        startTime: values.startTime.toISOString(),
        endTime: values.endTime.toISOString(),
        menuType: values.menuType,
        totalAmount: values.totalAmount,
        deposit: values.deposit,
        status: 'preparing',
        specialRequirements: values.specialRequirements,
        createdAt: now
      }

      db.add('banquetBookings', newBanquet)
      dispatch(triggerRefresh())
      message.success('宴会预订创建成功')
      setModalVisible(false)
      form.resetFields()
      loadData()
    } catch (error) {
      console.error('Failed to create banquet:', error)
    }
  }

  const handleUpdateStatus = (banquet: BanquetWithDetails) => {
    const nextStatus = statusFlow[banquet.status]
    if (!nextStatus) {
      message.error('该状态无法继续更新')
      return
    }

    setSelectedBanquet(banquet)
    setStatusModalVisible(true)
  }

  const confirmUpdateStatus = () => {
    if (!selectedBanquet) return

    const nextStatus = statusFlow[selectedBanquet.status]
    if (!nextStatus) return

    db.update('banquetBookings', selectedBanquet.id, {
      status: nextStatus
    })

    dispatch(triggerRefresh())
    message.success(`状态已更新为「${statusMap[nextStatus].text}」`)
    setStatusModalVisible(false)
    setSelectedBanquet(null)
    loadData()
  }

  const handleViewDetail = (banquet: BanquetWithDetails) => {
    setSelectedBanquet(banquet)
    setDetailVisible(true)
  }

  const handleArrangeStaff = (banquet: BanquetWithDetails) => {
    setSelectedBanquet(banquet)
    const existingAssignment = assignments.find(a => a.banquetId === banquet.id)
    if (existingAssignment) {
      staffForm.setFieldsValue({
        employeeIds: existingAssignment.employeeIds,
        role: existingAssignment.role
      })
    }
    setStaffModalVisible(true)
  }

  const confirmArrangeStaff = async () => {
    try {
      const values = await staffForm.validateFields()
      if (!selectedBanquet) return

      const existingAssignment = assignments.find(a => a.banquetId === selectedBanquet.id)
      
      const assignmentData = {
        banquetId: selectedBanquet.id,
        employeeIds: values.employeeIds,
        role: values.role,
        startTime: dayjs(selectedBanquet.startTime).subtract(2, 'hour').toISOString(),
        endTime: dayjs(selectedBanquet.endTime).add(1, 'hour').toISOString(),
        status: 'pending' as const,
        approvalStatus: 'pending' as const
      }

      if (existingAssignment) {
        db.update('banquetServiceAssignments', existingAssignment.id, assignmentData)
      } else {
        db.add('banquetServiceAssignments', assignmentData)
      }

      dispatch(triggerRefresh())
      message.success('服务人员安排成功')
      setStaffModalVisible(false)
      staffForm.resetFields()
      setSelectedBanquet(null)
      loadData()
    } catch (error) {
      console.error('Failed to arrange staff:', error)
    }
  }

  const getAssignmentForBanquet = (banquetId: string) => {
    return assignments.find(a => a.banquetId === banquetId)
  }

  const getEmployeeNames = (employeeIds: string[]) => {
    return employeeIds
      .map(id => employees.find(e => e.id === id)?.name)
      .filter(Boolean)
      .join('、')
  }

  const columns: ColumnsType<BanquetWithDetails> = [
    {
      title: '客户名称',
      dataIndex: 'customerName',
      key: 'customerName',
      width: 120,
      render: (text: string, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{text}</div>
          <div style={{ fontSize: 12, color: '#999' }}>{record.contactPhone}</div>
        </div>
      )
    },
    {
      title: '活动类型',
      dataIndex: 'eventType',
      key: 'eventType',
      width: 100,
      render: (type: string) => eventTypeMap[type] || type
    },
    {
      title: '宴会厅',
      dataIndex: 'hallName',
      key: 'hallName',
      width: 120
    },
    {
      title: '开始时间',
      dataIndex: 'startTime',
      key: 'startTime',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '结束时间',
      dataIndex: 'endTime',
      key: 'endTime',
      width: 160,
      render: (time: string) => dayjs(time).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '预计人数',
      dataIndex: 'guestCount',
      key: 'guestCount',
      width: 90,
      align: 'center',
      render: (count: number, record) => (
        <div>
          <div>{count}人</div>
          <div style={{ fontSize: 11, color: '#999' }}>容量:{record.hallCapacity}</div>
        </div>
      )
    },
    {
      title: '总金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 110,
      render: (price: number) => <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{price.toLocaleString()}</span>
    },
    {
      title: '定金',
      dataIndex: 'deposit',
      key: 'deposit',
      width: 100,
      render: (price: number) => <span>¥{price.toLocaleString()}</span>
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: BanquetStatus) => {
        const info = statusMap[status]
        const Icon = info.icon
        return (
          <Tag color={info.color} icon={<Icon style={{ fontSize: 12 }} />}>
            {info.text}
          </Tag>
        )
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => {
        const nextStatus = statusFlow[record.status]
        const assignment = getAssignmentForBanquet(record.id)
        
        return (
          <Space size="small">
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewDetail(record)}
            >
              查看详情
            </Button>
            {nextStatus && record.status !== 'cancelled' && (
              <Button
                type="link"
                size="small"
                icon={<SettingOutlined />}
                onClick={() => handleUpdateStatus(record)}
              >
                更新状态
              </Button>
            )}
            {record.status !== 'cancelled' && record.status !== 'completed' && (
              <Button
                type="link"
                size="small"
                icon={<TeamOutlined />}
                onClick={() => handleArrangeStaff(record)}
              >
                {assignment ? '调整人员' : '安排服务'}
              </Button>
            )}
          </Space>
        )
      }
    }
  ]

  const renderBookingsTab = () => (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={8} md={6}>
            <RangePicker
              showTime
              style={{ width: '100%' }}
              value={dateRange}
              onChange={(dates) => setDateRange(dates as [Dayjs | null, Dayjs | null] | null)}
              placeholder={['开始日期', '结束日期']}
            />
          </Col>
          <Col xs={24} sm={8} md={4}>
            <Select
              style={{ width: '100%' }}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="状态筛选"
            >
              <Select.Option value="all">全部状态</Select.Option>
              <Select.Option value="preparing">准备中</Select.Option>
              <Select.Option value="in_progress">进行中</Select.Option>
              <Select.Option value="teardown">撤场</Select.Option>
              <Select.Option value="completed">已完成</Select.Option>
              <Select.Option value="cancelled">已取消</Select.Option>
            </Select>
          </Col>
          <Col xs={24} sm={8} md={6}>
            <Input
              placeholder="搜索客户/宴会厅/预订号"
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} md={8} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setModalVisible(true)}
            >
              新建宴会
            </Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={columns}
          dataSource={filteredBanquets}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1400 }}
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

  const renderHallsTab = () => (
    <Row gutter={[16, 16]}>
      {hallStatusOverview.map(hall => {
        const statusInfo = hall.currentStatus === 'available' 
          ? { text: '空闲', color: 'green', icon: CheckCircleOutlined }
          : statusMap[hall.currentStatus as BanquetStatus]
        const Icon = statusInfo.icon

        return (
          <Col xs={24} sm={12} lg={8} key={hall.id}>
            <Card
              hoverable
              style={{
                borderTop: `4px solid ${statusInfo.color === 'green' && hall.currentStatus === 'available' ? '#52c41a' : statusInfo.color}`
              }}
              bodyStyle={{ padding: 20 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <Title level={4} style={{ margin: 0, marginBottom: 4 }}>{hall.name}</Title>
                  <Text type="secondary">{hall.floor}层</Text>
                </div>
                <Badge
                  status={statusInfo.color === 'default' ? 'default' : statusInfo.color as any}
                  text={
                    <Tag color={statusInfo.color} icon={<Icon style={{ fontSize: 12 }} />}>
                      {statusInfo.text}
                    </Tag>
                  }
                />
              </div>

              <Divider style={{ margin: '12px 0' }} />

              <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
                <Col span={12}>
                  <div style={{ textAlign: 'center', padding: '8px 0', backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                    <div style={{ fontSize: 20, fontWeight: 'bold', color: '#1890ff' }}>{hall.capacity}</div>
                    <div style={{ fontSize: 12, color: '#888' }}>容纳人数</div>
                  </div>
                </Col>
                <Col span={12}>
                  <div style={{ textAlign: 'center', padding: '8px 0', backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                    <div style={{ fontSize: 20, fontWeight: 'bold', color: '#722ed1' }}>{hall.area}㎡</div>
                    <div style={{ fontSize: 12, color: '#888' }}>面积</div>
                  </div>
                </Col>
              </Row>

              <div style={{ marginBottom: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>设施设备：</Text>
                <div style={{ marginTop: 4 }}>
                  {hall.facilities.map((facility, idx) => (
                    <Tag key={idx} style={{ marginBottom: 4 }}>{facility}</Tag>
                  ))}
                </div>
              </div>

              {hall.currentBanquet && (
                <div style={{ padding: 12, backgroundColor: '#e6f7ff', borderRadius: 4, marginBottom: 8 }}>
                  <Text strong style={{ color: '#1890ff' }}>当前活动：</Text>
                  <div style={{ marginTop: 4, fontSize: 13 }}>
                    <div>{hall.currentBanquet.customerName} - {eventTypeMap[hall.currentBanquet.eventType]}</div>
                    <div style={{ color: '#666' }}>
                      {dayjs(hall.currentBanquet.startTime).format('HH:mm')} - {dayjs(hall.currentBanquet.endTime).format('HH:mm')}
                    </div>
                  </div>
                </div>
              )}

              {hall.upcomingBanquet && !hall.currentBanquet && (
                <div style={{ padding: 12, backgroundColor: '#fff7e6', borderRadius: 4 }}>
                  <Text strong style={{ color: '#fa8c16' }}>即将开始：</Text>
                  <div style={{ marginTop: 4, fontSize: 13 }}>
                    <div>{hall.upcomingBanquet.customerName} - {eventTypeMap[hall.upcomingBanquet.eventType]}</div>
                    <div style={{ color: '#666' }}>
                      {dayjs(hall.upcomingBanquet.startTime).format('MM-DD HH:mm')} - {dayjs(hall.upcomingBanquet.endTime).format('HH:mm')}
                    </div>
                  </div>
                </div>
              )}

              {hall.currentStatus === 'available' && !hall.upcomingBanquet && (
                <div style={{ padding: 12, backgroundColor: '#f6ffed', borderRadius: 4, textAlign: 'center' }}>
                  <Text type="secondary">今日暂无预订</Text>
                </div>
              )}
            </Card>
          </Col>
        )
      })}
    </Row>
  )

  const tabItems = [
    {
      key: 'bookings',
      label: (
        <span>
          <CalendarOutlined />
          宴会预订
        </span>
      ),
      children: renderBookingsTab()
    },
    {
      key: 'halls',
      label: (
        <span>
          <ApartmentOutlined />
          宴会厅管理
        </span>
      ),
      children: renderHallsTab()
    }
  ]

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="今日宴会"
              value={stats.todayBanquets}
              prefix={<CalendarOutlined style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="本月收入"
              value={stats.monthlyRevenue}
              prefix={<MoneyCollectOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
              formatter={(value) => `¥${Number(value).toLocaleString()}`}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="进行中"
              value={stats.inProgressCount}
              prefix={<PlayCircleOutlined style={{ color: '#fa8c16' }} />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="总预订"
              value={stats.totalBanquets}
              prefix={<TeamOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {(['preparing', 'in_progress', 'teardown', 'completed'] as BanquetStatus[]).map(status => {
          const count = banquets.filter(b => b.status === status).length
          const info = statusMap[status]
          const Icon = info.icon
          return (
            <Col xs={12} sm={6} key={status}>
              <Card
                style={{
                  backgroundColor: `${info.color === 'default' ? '#f5f5f5' : info.color}10`,
                  borderLeft: `4px solid ${info.color === 'default' ? '#d9d9d9' : info.color}`
                }}
                bodyStyle={{ padding: 16 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 'bold', color: info.color === 'default' ? '#595959' : info.color }}>
                      {count}
                    </div>
                    <div style={{ color: '#666', fontSize: 13 }}>{info.text}</div>
                  </div>
                  <Icon style={{ fontSize: 32, color: `${info.color === 'default' ? '#d9d9d9' : info.color}40` }} />
                </div>
              </Card>
            </Col>
          )
        })}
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
        title="新建宴会预订"
        open={modalVisible}
        onOk={handleCreateBanquet}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
        }}
        width={700}
        okText="确认创建"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            eventType: 'banquet',
            guestCount: 100,
            deposit: 0
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="hallId"
                label="选择宴会厅"
                rules={[{ required: true, message: '请选择宴会厅' }]}
              >
                <Select
                  placeholder="请选择宴会厅"
                  showSearch
                  optionFilterProp="children"
                >
                  {halls.map(hall => (
                    <Select.Option key={hall.id} value={hall.id}>
                      {hall.name} (容量:{hall.capacity}人, {hall.area}㎡)
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="eventType"
                label="活动类型"
                rules={[{ required: true, message: '请选择活动类型' }]}
              >
                <Select placeholder="请选择活动类型">
                  <Select.Option value="wedding">婚礼</Select.Option>
                  <Select.Option value="conference">大型会议</Select.Option>
                  <Select.Option value="banquet">宴会</Select.Option>
                  <Select.Option value="meeting">小型会议</Select.Option>
                  <Select.Option value="other">其他</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customerName"
                label="客户名称"
                rules={[{ required: true, message: '请输入客户名称' }]}
              >
                <Input placeholder="请输入客户名称" prefix={<UserOutlined />} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="contactPhone"
                label="联系电话"
                rules={[
                  { required: true, message: '请输入联系电话' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' }
                ]}
              >
                <Input placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="startTime"
                label="开始时间"
                rules={[{ required: true, message: '请选择开始时间' }]}
              >
                <DatePicker
                  showTime
                  style={{ width: '100%' }}
                  placeholder="选择开始时间"
                  disabledDate={(current) => current && current < dayjs().startOf('day')}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="endTime"
                label="结束时间"
                rules={[{ required: true, message: '请选择结束时间' }]}
              >
                <DatePicker
                  showTime
                  style={{ width: '100%' }}
                  placeholder="选择结束时间"
                  disabledDate={(current) => current && current < dayjs().startOf('day')}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="guestCount"
                label="预计人数"
                rules={[{ required: true, message: '请输入预计人数' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={1}
                  placeholder="预计人数"
                  addonAfter="人"
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="totalAmount"
                label="总金额"
                rules={[{ required: true, message: '请输入总金额' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  step={1000}
                  placeholder="总金额"
                  prefix="¥"
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="deposit"
                label="定金"
                rules={[{ required: true, message: '请输入定金' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  step={1000}
                  placeholder="定金"
                  prefix="¥"
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="menuType"
            label="菜单类型"
          >
            <Input placeholder="请输入菜单类型（如：豪华婚宴套餐）" />
          </Form.Item>
          <Form.Item
            name="specialRequirements"
            label="特殊要求"
          >
            <Input.TextArea
              rows={3}
              placeholder="请输入特殊要求（如：舞台布置、音响设备、饮食禁忌等）"
            />
          </Form.Item>
          <div style={{ padding: 12, backgroundColor: '#fffbe6', borderRadius: 4, fontSize: 12, color: '#d48806' }}>
            <Text type="warning">⚠️ 提示：系统会自动检测时间冲突，两场宴会之间需预留至少1小时清场时间</Text>
          </div>
        </Form>
      </Modal>

      <Modal
        title="宴会详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>
        ]}
        width={700}
      >
        {selectedBanquet && (
          <div style={{ padding: '16px 0' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="预订编号">{selectedBanquet.id.slice(0, 8)}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusMap[selectedBanquet.status].color}>
                  {statusMap[selectedBanquet.status].text}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="客户名称">{selectedBanquet.customerName}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{selectedBanquet.contactPhone}</Descriptions.Item>
              <Descriptions.Item label="宴会厅">{selectedBanquet.hallName}</Descriptions.Item>
              <Descriptions.Item label="活动类型">{eventTypeMap[selectedBanquet.eventType]}</Descriptions.Item>
              <Descriptions.Item label="开始时间">{dayjs(selectedBanquet.startTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              <Descriptions.Item label="结束时间">{dayjs(selectedBanquet.endTime).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              <Descriptions.Item label="预计人数">{selectedBanquet.guestCount} 人</Descriptions.Item>
              <Descriptions.Item label="宴会厅容量">{selectedBanquet.hallCapacity} 人</Descriptions.Item>
              <Descriptions.Item label="总金额" span={2}>
                <span style={{ color: '#f5222d', fontSize: 18, fontWeight: 600 }}>¥{selectedBanquet.totalAmount.toLocaleString()}</span>
              </Descriptions.Item>
              <Descriptions.Item label="定金">¥{selectedBanquet.deposit.toLocaleString()}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{dayjs(selectedBanquet.createdAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              {selectedBanquet.menuType && (
                <Descriptions.Item label="菜单类型" span={2}>{selectedBanquet.menuType}</Descriptions.Item>
              )}
              {selectedBanquet.specialRequirements && (
                <Descriptions.Item label="特殊要求" span={2}>
                  {selectedBanquet.specialRequirements}
                </Descriptions.Item>
              )}
            </Descriptions>

            {(() => {
              const assignment = getAssignmentForBanquet(selectedBanquet.id)
              if (assignment) {
                return (
                  <>
                    <Divider style={{ margin: '24px 0 16px' }} />
                    <Title level={5} style={{ marginBottom: 12 }}>服务人员安排</Title>
                    <Descriptions column={2} bordered size="small">
                      <Descriptions.Item label="服务人员">
                        {getEmployeeNames(assignment.employeeIds) || '未安排'}
                      </Descriptions.Item>
                      <Descriptions.Item label="角色">
                        {assignment.role === 'service' ? '服务人员' : assignment.role === 'catering' ? '餐饮服务' : '技术支持'}
                      </Descriptions.Item>
                      <Descriptions.Item label="服务时间">
                        {dayjs(assignment.startTime).format('MM-DD HH:mm')} - {dayjs(assignment.endTime).format('HH:mm')}
                      </Descriptions.Item>
                      <Descriptions.Item label="审批状态">
                        <Tag color={assignment.approvalStatus === 'approved' ? 'green' : assignment.approvalStatus === 'rejected' ? 'red' : 'orange'}>
                          {assignment.approvalStatus === 'approved' ? '已通过' : assignment.approvalStatus === 'rejected' ? '已拒绝' : '待审批'}
                        </Tag>
                      </Descriptions.Item>
                    </Descriptions>
                  </>
                )
              }
              return null
            })()}
          </div>
        )}
      </Modal>

      <Modal
        title="更新宴会状态"
        open={statusModalVisible}
        onOk={confirmUpdateStatus}
        onCancel={() => {
          setStatusModalVisible(false)
          setSelectedBanquet(null)
        }}
        okText="确认更新"
        cancelText="取消"
      >
        {selectedBanquet && (
          <div style={{ padding: '16px 0' }}>
            <p>
              当前宴会：<strong>{selectedBanquet.customerName}</strong> - <strong>{selectedBanquet.hallName}</strong>
            </p>
            <p>
              当前状态：
              <Tag color={statusMap[selectedBanquet.status].color}>
                {statusMap[selectedBanquet.status].text}
              </Tag>
            </p>
            <p>
              将更新为：
              {statusFlow[selectedBanquet.status] && (
                <Tag color={statusMap[statusFlow[selectedBanquet.status]!].color}>
                  {statusMap[statusFlow[selectedBanquet.status]!].text}
                </Tag>
              )}
            </p>
            <div style={{ padding: 12, backgroundColor: '#e6f7ff', borderRadius: 4, marginTop: 16 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                状态流转：准备中 → 进行中 → 撤场 → 已完成
              </Text>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="安排服务人员"
        open={staffModalVisible}
        onOk={confirmArrangeStaff}
        onCancel={() => {
          setStaffModalVisible(false)
          staffForm.resetFields()
          setSelectedBanquet(null)
        }}
        okText="确认安排"
        cancelText="取消"
        width={500}
      >
        <Form
          form={staffForm}
          layout="vertical"
          initialValues={{
            role: 'service'
          }}
        >
          <Form.Item
            name="employeeIds"
            label="选择服务人员"
            rules={[{ required: true, message: '请选择服务人员' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择服务人员"
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
              }
            >
              {employees
                .filter(e => e.role === 'waiter' && e.status === 'active')
                .map(emp => (
                  <Select.Option key={emp.id} value={emp.id} label={emp.name}>
                    {emp.name} - {emp.department}
                    <div style={{ fontSize: 11, color: '#999' }}>
                      技能：{emp.skills.join('、')}
                    </div>
                  </Select.Option>
                ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="role"
            label="服务角色"
            rules={[{ required: true, message: '请选择服务角色' }]}
          >
            <Select placeholder="请选择服务角色">
              <Select.Option value="service">服务人员</Select.Option>
              <Select.Option value="catering">餐饮服务</Select.Option>
              <Select.Option value="technical">技术支持</Select.Option>
            </Select>
          </Form.Item>
          {selectedBanquet && (
            <div style={{ padding: 12, backgroundColor: '#f5f5f5', borderRadius: 4 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                宴会时间：{dayjs(selectedBanquet.startTime).format('MM-DD HH:mm')} - {dayjs(selectedBanquet.endTime).format('HH:mm')}
                <br />
                服务时长：含2小时准备 + 1小时清场
              </Text>
            </div>
          )}
        </Form>
      </Modal>
    </div>
  )
}

export default Banquets
