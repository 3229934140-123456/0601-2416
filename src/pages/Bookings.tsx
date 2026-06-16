import { useEffect, useState } from 'react'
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
  Popconfirm,
  InputNumber,
  Descriptions
} from 'antd'
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  LoginOutlined,
  LogoutOutlined,
  CloseOutlined,
  CalendarOutlined,
  UserOutlined,
  HomeOutlined,
  TeamOutlined,
  BookOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { Booking, Guest, Room, BookingStatus } from '@/types'
import { useSelector } from 'react-redux'
import type { RootState } from '@/store'

interface BookingWithDetails extends Booking {
  guestName: string
  guestPhone: string
  roomNumber: string
  roomType: string
  roomPrice: number
}

interface BookingFormData {
  guestId: string
  roomId: string
  checkInDate: Dayjs
  checkOutDate: Dayjs
  numberOfGuests: number
  deposit: number
  specialRequests?: string
}

const statusMap: Record<BookingStatus, { text: string; color: string }> = {
  confirmed: { text: '已确认', color: 'blue' },
  checked_in: { text: '已入住', color: 'green' },
  checked_out: { text: '已离店', color: 'default' },
  cancelled: { text: '已取消', color: 'red' }
}

const roomTypeMap: Record<string, string> = {
  standard: '标准间',
  deluxe: '豪华间',
  suite: '套房',
  presidential: '总统套房'
}

function Bookings() {
  const { refreshTrigger } = useSelector((state: RootState) => state.app)
  const [bookings, setBookings] = useState<BookingWithDetails[]>([])
  const [filteredBookings, setFilteredBookings] = useState<BookingWithDetails[]>([])
  const [guests, setGuests] = useState<Guest[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [selectedBooking, setSelectedBooking] = useState<BookingWithDetails | null>(null)
  const [form] = Form.useForm<BookingFormData>()
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all')
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)

  const [stats, setStats] = useState({
    todayCheckIn: 0,
    todayCheckOut: 0,
    occupiedGuests: 0,
    totalBookings: 0
  })

  const loadData = () => {
    setLoading(true)
    try {
      const allBookings = db.getAll('bookings')
      const allGuests = db.getAll('guests')
      const allRooms = db.getAll('rooms')

      setGuests(allGuests)
      setRooms(allRooms)

      const bookingsWithDetails: BookingWithDetails[] = allBookings.map(booking => {
        const guest = allGuests.find(g => g.id === booking.guestId)
        const room = allRooms.find(r => r.id === booking.roomId)
        return {
          ...booking,
          guestName: guest?.name || '未知客人',
          guestPhone: guest?.phone || '',
          roomNumber: room?.roomNumber || '未分配',
          roomType: room?.type || 'standard',
          roomPrice: room?.price || 0
        }
      })

      setBookings(bookingsWithDetails)
      setFilteredBookings(bookingsWithDetails)

      const today = dayjs().format('YYYY-MM-DD')
      const todayCheckIn = bookingsWithDetails.filter(b => b.checkInDate === today && b.status !== 'cancelled').length
      const todayCheckOut = bookingsWithDetails.filter(b => b.checkOutDate === today && b.status === 'checked_in').length
      const occupiedGuests = bookingsWithDetails.filter(b => b.status === 'checked_in').reduce((sum, b) => sum + b.numberOfGuests, 0)
      const totalBookings = bookingsWithDetails.length

      setStats({
        todayCheckIn,
        todayCheckOut,
        occupiedGuests,
        totalBookings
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
    let result = [...bookings]

    if (searchText) {
      const lowerSearch = searchText.toLowerCase()
      result = result.filter(b =>
        b.guestName.toLowerCase().includes(lowerSearch) ||
        b.roomNumber.toLowerCase().includes(lowerSearch) ||
        b.id.toLowerCase().includes(lowerSearch)
      )
    }

    if (statusFilter !== 'all') {
      result = result.filter(b => b.status === statusFilter)
    }

    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].format('YYYY-MM-DD')
      const end = dateRange[1].format('YYYY-MM-DD')
      result = result.filter(b =>
        (b.checkInDate >= start && b.checkInDate <= end) ||
        (b.checkOutDate >= start && b.checkOutDate <= end)
      )
    }

    setFilteredBookings(result)
  }, [searchText, statusFilter, dateRange, bookings])

  const handleCreateBooking = async () => {
    try {
      const values = await form.validateFields()
      const checkInDate = values.checkInDate.format('YYYY-MM-DD')
      const checkOutDate = values.checkOutDate.format('YYYY-MM-DD')

      if (values.checkInDate.isAfter(values.checkOutDate)) {
        message.error('入住日期不能晚于离店日期')
        return
      }

      const room = rooms.find(r => r.id === values.roomId)
      if (!room) {
        message.error('请选择有效的房间')
        return
      }

      const days = values.checkOutDate.diff(values.checkInDate, 'day')
      const totalPrice = room.price * days

      const conflictingBookings = db.find('bookings', b =>
        b.roomId === values.roomId &&
        b.status !== 'cancelled' &&
        b.status !== 'checked_out' &&
        !(checkOutDate <= b.checkInDate || checkInDate >= b.checkOutDate)
      )

      if (conflictingBookings.length > 0) {
        message.error('该房间在所选日期已被预订')
        return
      }

      const now = dayjs().toISOString()
      const newBooking: Omit<Booking, 'id'> = {
        guestId: values.guestId,
        roomId: values.roomId,
        checkInDate,
        checkOutDate,
        status: 'confirmed',
        numberOfGuests: values.numberOfGuests,
        totalPrice,
        deposit: values.deposit,
        specialRequests: values.specialRequests,
        createdAt: now,
        updatedAt: now
      }

      db.add('bookings', newBooking)
      message.success('预订创建成功')
      setModalVisible(false)
      form.resetFields()
      loadData()
    } catch (error) {
      console.error('Failed to create booking:', error)
    }
  }

  const handleCheckIn = (booking: BookingWithDetails) => {
    if (booking.status !== 'confirmed') {
      message.error('只有已确认的预订才能办理入住')
      return
    }

    const today = dayjs().format('YYYY-MM-DD')
    if (booking.checkInDate > today) {
      message.error('还未到入住日期')
      return
    }

    db.update('bookings', booking.id, {
      status: 'checked_in',
      updatedAt: dayjs().toISOString()
    })

    db.update('rooms', booking.roomId, {
      status: 'occupied'
    })

    message.success('办理入住成功')
    loadData()
  }

  const handleCheckOut = (booking: BookingWithDetails) => {
    if (booking.status !== 'checked_in') {
      message.error('只有已入住的预订才能办理离店')
      return
    }

    db.update('bookings', booking.id, {
      status: 'checked_out',
      updatedAt: dayjs().toISOString()
    })

    db.update('rooms', booking.roomId, {
      status: 'dirty'
    })

    message.success('办理离店成功')
    loadData()
  }

  const handleCancel = (booking: BookingWithDetails) => {
    if (booking.status === 'checked_out' || booking.status === 'cancelled') {
      message.error('该状态的预订无法取消')
      return
    }

    db.update('bookings', booking.id, {
      status: 'cancelled',
      updatedAt: dayjs().toISOString()
    })

    const room = rooms.find(r => r.id === booking.roomId)
    if (room && room.status === 'occupied') {
      db.update('rooms', booking.roomId, {
        status: 'dirty'
      })
    }

    message.success('预订已取消')
    loadData()
  }

  const handleViewDetail = (booking: BookingWithDetails) => {
    setSelectedBooking(booking)
    setDetailVisible(true)
  }

  const availableRooms = rooms.filter(r => r.status === 'clean')

  const columns: ColumnsType<BookingWithDetails> = [
    {
      title: '预订编号',
      dataIndex: 'id',
      key: 'id',
      width: 120,
      render: (id: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{id.slice(0, 8)}</span>
    },
    {
      title: '客人姓名',
      dataIndex: 'guestName',
      key: 'guestName',
      width: 100,
      render: (text: string, record) => (
        <div>
          <div>{text}</div>
          <div style={{ fontSize: 12, color: '#999' }}>{record.guestPhone}</div>
        </div>
      )
    },
    {
      title: '房号',
      dataIndex: 'roomNumber',
      key: 'roomNumber',
      width: 80,
      render: (text: string, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{text}</div>
          <div style={{ fontSize: 12, color: '#999' }}>{roomTypeMap[record.roomType]}</div>
        </div>
      )
    },
    {
      title: '入住日期',
      dataIndex: 'checkInDate',
      key: 'checkInDate',
      width: 120
    },
    {
      title: '离店日期',
      dataIndex: 'checkOutDate',
      key: 'checkOutDate',
      width: 120
    },
    {
      title: '人数',
      dataIndex: 'numberOfGuests',
      key: 'numberOfGuests',
      width: 70,
      align: 'center'
    },
    {
      title: '总价',
      dataIndex: 'totalPrice',
      key: 'totalPrice',
      width: 100,
      render: (price: number) => <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{price}</span>
    },
    {
      title: '押金',
      dataIndex: 'deposit',
      key: 'deposit',
      width: 100,
      render: (price: number) => <span>¥{price}</span>
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: BookingStatus) => {
        const info = statusMap[status]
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
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            查看
          </Button>
          {record.status === 'confirmed' && (
            <Button
              type="link"
              size="small"
              icon={<LoginOutlined />}
              onClick={() => handleCheckIn(record)}
            >
              办理入住
            </Button>
          )}
          {record.status === 'checked_in' && (
            <Button
              type="link"
              size="small"
              icon={<LogoutOutlined />}
              onClick={() => handleCheckOut(record)}
            >
              办理离店
            </Button>
          )}
          {(record.status === 'confirmed' || record.status === 'checked_in') && (
            <Popconfirm
              title="确定要取消此预订吗？"
              onConfirm={() => handleCancel(record)}
              okText="确定"
              cancelText="取消"
            >
              <Button
                type="link"
                size="small"
                danger
                icon={<CloseOutlined />}
              >
                取消
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ]

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="今日入住"
              value={stats.todayCheckIn}
              prefix={<CalendarOutlined style={{ color: '#1890ff' }} />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="今日离店"
              value={stats.todayCheckOut}
              prefix={<LogoutOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="在住客人"
              value={stats.occupiedGuests}
              prefix={<TeamOutlined style={{ color: '#fa8c16' }} />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="总预订"
              value={stats.totalBookings}
              prefix={<BookOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={8} md={6}>
            <DatePicker.RangePicker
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
              <Select.Option value="confirmed">已确认</Select.Option>
              <Select.Option value="checked_in">已入住</Select.Option>
              <Select.Option value="checked_out">已离店</Select.Option>
              <Select.Option value="cancelled">已取消</Select.Option>
            </Select>
          </Col>
          <Col xs={24} sm={8} md={6}>
            <Input
              placeholder="搜索姓名/房号/预订号"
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
              新建预订
            </Button>
          </Col>
        </Row>
      </Card>

      <Card>
        <Table
          columns={columns}
          dataSource={filteredBookings}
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

      <Modal
        title="新建预订"
        open={modalVisible}
        onOk={handleCreateBooking}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
        }}
        width={600}
        okText="确认创建"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            numberOfGuests: 1,
            deposit: 300
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="guestId"
                label="选择客人"
                rules={[{ required: true, message: '请选择客人' }]}
              >
                <Select
                  placeholder="请选择客人"
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option) =>
                    (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                  options={guests.map(guest => ({
                    value: guest.id,
                    label: `${guest.name} - ${guest.phone}`,
                    key: guest.id
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="roomId"
                label="选择房间"
                rules={[{ required: true, message: '请选择房间' }]}
              >
                <Select
                  placeholder="请选择可用房间"
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option) =>
                    (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                  options={availableRooms.map(room => ({
                    value: room.id,
                    label: `${room.roomNumber} - ${roomTypeMap[room.type]} - ¥${room.price}/晚`,
                    key: room.id
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="checkInDate"
                label="入住日期"
                rules={[{ required: true, message: '请选择入住日期' }]}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  placeholder="选择入住日期"
                  disabledDate={(current) => current && current < dayjs().startOf('day')}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="checkOutDate"
                label="离店日期"
                rules={[{ required: true, message: '请选择离店日期' }]}
              >
                <DatePicker
                  style={{ width: '100%' }}
                  placeholder="选择离店日期"
                  disabledDate={(current) => current && current < dayjs().startOf('day')}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="numberOfGuests"
                label="入住人数"
                rules={[{ required: true, message: '请输入入住人数' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={1}
                  max={10}
                  placeholder="入住人数"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="deposit"
                label="押金"
                rules={[{ required: true, message: '请输入押金金额' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  step={100}
                  placeholder="押金金额"
                  prefix="¥"
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="specialRequests"
            label="特殊要求"
          >
            <Input.TextArea
              rows={3}
              placeholder="请输入客人的特殊要求（如无烟楼层、高层景观等）"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="预订详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedBooking && (
          <div style={{ padding: '16px 0' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="预订编号">{selectedBooking.id.slice(0, 8)}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusMap[selectedBooking.status].color}>
                  {statusMap[selectedBooking.status].text}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="客人姓名">{selectedBooking.guestName}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{selectedBooking.guestPhone}</Descriptions.Item>
              <Descriptions.Item label="房间号">{selectedBooking.roomNumber}</Descriptions.Item>
              <Descriptions.Item label="房间类型">{roomTypeMap[selectedBooking.roomType]}</Descriptions.Item>
              <Descriptions.Item label="入住日期">{selectedBooking.checkInDate}</Descriptions.Item>
              <Descriptions.Item label="离店日期">{selectedBooking.checkOutDate}</Descriptions.Item>
              <Descriptions.Item label="入住人数">{selectedBooking.numberOfGuests} 人</Descriptions.Item>
              <Descriptions.Item label="房价">¥{selectedBooking.roomPrice}/晚</Descriptions.Item>
              <Descriptions.Item label="总价" span={2}>
                <span style={{ color: '#f5222d', fontSize: 18, fontWeight: 600 }}>¥{selectedBooking.totalPrice}</span>
              </Descriptions.Item>
              <Descriptions.Item label="押金">¥{selectedBooking.deposit}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{dayjs(selectedBooking.createdAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              {selectedBooking.specialRequests && (
                <Descriptions.Item label="特殊要求" span={2}>
                  {selectedBooking.specialRequests}
                </Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Bookings
