import { useState, useEffect, useMemo } from 'react'
import { Card, Tag, Button, Select, Modal, Table, Space, Row, Col, Typography, Divider, message } from 'antd'
import { EyeOutlined, CheckCircleOutlined, CalendarOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { db } from '@/store/database'
import type { Room, Booking, CleaningSchedule, RoomStatus, RoomType, Guest, Employee } from '@/types'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { Option } = Select

const statusColors: Record<RoomStatus, string> = {
  dirty: '#ff4d4f',
  cleaning: '#faad14',
  clean: '#52c41a',
  occupied: '#1890ff'
}

const statusLabels: Record<RoomStatus, string> = {
  dirty: '脏房',
  cleaning: '清洁中',
  clean: '干净',
  occupied: '占用'
}

const typeLabels: Record<RoomType, string> = {
  standard: '标准间',
  deluxe: '豪华间',
  suite: '套房',
  presidential: '总统套房'
}

const statusBgColors: Record<RoomStatus, string> = {
  dirty: 'rgba(255, 77, 79, 0.1)',
  cleaning: 'rgba(250, 173, 20, 0.1)',
  clean: 'rgba(82, 196, 26, 0.1)',
  occupied: 'rgba(24, 144, 255, 0.1)'
}

function Rooms() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [cleaningSchedules, setCleaningSchedules] = useState<CleaningSchedule[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [guests, setGuests] = useState<Guest[]>([])

  const [selectedFloor, setSelectedFloor] = useState<number | null>(null)
  const [selectedType, setSelectedType] = useState<RoomType | null>(null)
  const [selectedStatus, setSelectedStatus] = useState<RoomStatus | null>(null)

  const [detailModalVisible, setDetailModalVisible] = useState(false)
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    setRooms(db.getAll('rooms'))
    setBookings(db.getAll('bookings'))
    setCleaningSchedules(db.getAll('cleaningSchedules'))
    setEmployees(db.getAll('employees'))
    setGuests(db.getAll('guests'))
  }

  const floors = useMemo(() => {
    const floorSet = new Set(rooms.map(r => r.floor))
    return Array.from(floorSet).sort((a, b) => a - b)
  }, [rooms])

  const statistics = useMemo(() => {
    const counts: Record<RoomStatus, number> = {
      dirty: 0,
      cleaning: 0,
      clean: 0,
      occupied: 0
    }
    rooms.forEach(room => {
      counts[room.status]++
    })
    return counts
  }, [rooms])

  const filteredRooms = useMemo(() => {
    return rooms.filter(room => {
      if (selectedFloor !== null && room.floor !== selectedFloor) return false
      if (selectedType !== null && room.type !== selectedType) return false
      if (selectedStatus !== null && room.status !== selectedStatus) return false
      return true
    })
  }, [rooms, selectedFloor, selectedType, selectedStatus])

  const roomsByFloor = useMemo(() => {
    const grouped: Record<number, Room[]> = {}
    filteredRooms.forEach(room => {
      if (!grouped[room.floor]) {
        grouped[room.floor] = []
      }
      grouped[room.floor].push(room)
    })
    Object.keys(grouped).forEach(floor => {
      grouped[Number(floor)].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
    })
    return grouped
  }, [filteredRooms])

  const getRoomBookings = (roomId: string) => {
    return bookings.filter(b => b.roomId === roomId)
  }

  const getRoomCleaningHistory = (roomId: string) => {
    return cleaningSchedules.filter(s => s.roomId === roomId)
  }

  const getEmployeeName = (employeeId: string) => {
    const emp = employees.find(e => e.id === employeeId)
    return emp?.name || '-'
  }

  const getGuestName = (guestId: string) => {
    const guest = guests.find(g => g.id === guestId)
    return guest?.name || '-'
  }

  const handleViewDetail = (room: Room) => {
    setSelectedRoom(room)
    setDetailModalVisible(true)
  }

  const handleMarkClean = (roomId: string) => {
    const success = db.update('rooms', roomId, {
      status: 'clean',
      lastCleanedAt: new Date().toISOString()
    })
    if (success) {
      message.success('房间已标记为干净')
      loadData()
    } else {
      message.error('操作失败')
    }
  }

  const handleScheduleCleaning = (roomId: string) => {
    const room = rooms.find(r => r.id === roomId)
    if (!room) return

    const housekeepers = employees.filter(e => e.role === 'housekeeper' && e.status === 'active')
    if (housekeepers.length === 0) {
      message.error('没有可用的保洁人员')
      return
    }

    const newSchedule: Omit<CleaningSchedule, 'id'> = {
      roomId,
      employeeId: housekeepers[0].id,
      scheduledDate: dayjs().format('YYYY-MM-DD'),
      startTime: dayjs().toISOString(),
      estimatedDuration: room.cleaningDuration,
      priority: room.status === 'dirty' ? 'high' : 'medium',
      status: 'pending'
    }

    db.add('cleaningSchedules', newSchedule)
    db.update('rooms', roomId, { status: 'cleaning' })
    message.success('清洁任务已安排')
    loadData()
  }

  const bookingColumns: ColumnsType<Booking> = [
    { title: '客人姓名', dataIndex: 'guestId', key: 'guestName', render: (id) => getGuestName(id) },
    { title: '入住日期', dataIndex: 'checkInDate', key: 'checkInDate' },
    { title: '离店日期', dataIndex: 'checkOutDate', key: 'checkOutDate' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (status) => (
      <Tag color={status === 'checked_in' ? 'blue' : status === 'confirmed' ? 'green' : 'default'}>
        {status}
      </Tag>
    )},
    { title: '总价', dataIndex: 'totalPrice', key: 'totalPrice', render: (price) => `¥${price}` }
  ]

  const cleaningColumns: ColumnsType<CleaningSchedule> = [
    { title: '保洁人员', dataIndex: 'employeeId', key: 'employeeName', render: (id) => getEmployeeName(id) },
    { title: '计划日期', dataIndex: 'scheduledDate', key: 'scheduledDate' },
    { title: '预计时长', dataIndex: 'estimatedDuration', key: 'duration', render: (d) => `${d}分钟` },
    { title: '优先级', dataIndex: 'priority', key: 'priority', render: (p) => (
      <Tag color={p === 'high' ? 'red' : p === 'medium' ? 'orange' : 'green'}>
        {p === 'high' ? '高' : p === 'medium' ? '中' : '低'}
      </Tag>
    )},
    { title: '状态', dataIndex: 'status', key: 'status', render: (status) => (
      <Tag color={status === 'completed' ? 'green' : status === 'in_progress' ? 'blue' : 'orange'}>
        {status}
      </Tag>
    )}
  ]

  return (
    <div style={{ padding: 24 }}>
      <Title level={3} style={{ marginBottom: 24 }}>客房管理</Title>

      <Card style={{ marginBottom: 24 }}>
        <Space wrap size="large">
          <div>
            <Text strong style={{ marginRight: 8 }}>楼层：</Text>
            <Select
              style={{ width: 120 }}
              placeholder="全部楼层"
              allowClear
              value={selectedFloor}
              onChange={(value) => setSelectedFloor(value)}
            >
              {floors.map(floor => (
                <Option key={floor} value={floor}>{floor}楼</Option>
              ))}
            </Select>
          </div>
          <div>
            <Text strong style={{ marginRight: 8 }}>房间类型：</Text>
            <Select
              style={{ width: 150 }}
              placeholder="全部类型"
              allowClear
              value={selectedType}
              onChange={(value) => setSelectedType(value)}
            >
              <Option value="standard">标准间</Option>
              <Option value="deluxe">豪华间</Option>
              <Option value="suite">套房</Option>
              <Option value="presidential">总统套房</Option>
            </Select>
          </div>
          <div>
            <Text strong style={{ marginRight: 8 }}>状态：</Text>
            <Select
              style={{ width: 120 }}
              placeholder="全部状态"
              allowClear
              value={selectedStatus}
              onChange={(value) => setSelectedStatus(value)}
            >
              <Option value="dirty">脏房</Option>
              <Option value="cleaning">清洁中</Option>
              <Option value="clean">干净</Option>
              <Option value="occupied">占用</Option>
            </Select>
          </div>
          <Button onClick={() => {
            setSelectedFloor(null)
            setSelectedType(null)
            setSelectedStatus(null)
          }}>
            重置筛选
          </Button>
        </Space>
      </Card>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.dirty, borderLeft: `4px solid ${statusColors.dirty}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.dirty }}>{statistics.dirty}</div>
            <div style={{ color: '#666', marginTop: 4 }}>脏房</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.cleaning, borderLeft: `4px solid ${statusColors.cleaning}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.cleaning }}>{statistics.cleaning}</div>
            <div style={{ color: '#666', marginTop: 4 }}>清洁中</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.clean, borderLeft: `4px solid ${statusColors.clean}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.clean }}>{statistics.clean}</div>
            <div style={{ color: '#666', marginTop: 4 }}>干净</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.occupied, borderLeft: `4px solid ${statusColors.occupied}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.occupied }}>{statistics.occupied}</div>
            <div style={{ color: '#666', marginTop: 4 }}>占用</div>
          </Card>
        </Col>
      </Row>

      {Object.keys(roomsByFloor).sort((a, b) => Number(a) - Number(b)).map(floor => (
        <div key={floor} style={{ marginBottom: 24 }}>
          <Title level={4} style={{ marginBottom: 16 }}>
            {floor}楼 <Text type="secondary" style={{ fontSize: 14, fontWeight: 'normal' }}>（共{roomsByFloor[Number(floor)].length}间）</Text>
          </Title>
          <Row gutter={[16, 16]}>
            {roomsByFloor[Number(floor)].map(room => (
              <Col xs={24} sm={12} md={8} lg={6} xl={4} key={room.id}>
                <Card
                  hoverable
                  style={{
                    backgroundColor: statusBgColors[room.status],
                    borderTop: `3px solid ${statusColors[room.status]}`
                  }}
                  bodyStyle={{ padding: 16 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 'bold' }}>{room.roomNumber}</div>
                      <div style={{ color: '#888', fontSize: 12 }}>{room.floor}楼 · {typeLabels[room.type]}</div>
                    </div>
                    <Tag color={statusColors[room.status]} style={{ margin: 0 }}>
                      {statusLabels[room.status]}
                    </Tag>
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text type="secondary">价格</Text>
                      <Text strong style={{ color: '#f5222d' }}>¥{room.price}/晚</Text>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Text type="secondary">清洁时长</Text>
                      <Text>{room.cleaningDuration}分钟</Text>
                    </div>
                  </div>
                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    <Button
                      type="primary"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => handleViewDetail(room)}
                      style={{ width: '100%' }}
                    >
                      查看详情
                    </Button>
                    <Row gutter={8}>
                      <Col span={12}>
                        <Button
                          size="small"
                          icon={<CheckCircleOutlined />}
                          onClick={() => handleMarkClean(room.id)}
                          disabled={room.status === 'clean'}
                          style={{ width: '100%' }}
                        >
                          标记清洁
                        </Button>
                      </Col>
                      <Col span={12}>
                        <Button
                          size="small"
                          icon={<CalendarOutlined />}
                          onClick={() => handleScheduleCleaning(room.id)}
                          disabled={room.status === 'cleaning' || room.status === 'clean'}
                          style={{ width: '100%' }}
                        >
                          安排清洁
                        </Button>
                      </Col>
                    </Row>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      ))}

      <Modal
        title={selectedRoom ? `${selectedRoom.roomNumber} - 房间详情` : ''}
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={900}
      >
        {selectedRoom && (
          <div>
            <Row gutter={24}>
              <Col span={8}>
                <Card title="基本信息" size="small">
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">房间号：</Text>
                    <Text strong>{selectedRoom.roomNumber}</Text>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">楼层：</Text>
                    <Text strong>{selectedRoom.floor}楼</Text>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">类型：</Text>
                    <Text strong>{typeLabels[selectedRoom.type]}</Text>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">状态：</Text>
                    <Tag color={statusColors[selectedRoom.status]}>
                      {statusLabels[selectedRoom.status]}
                    </Tag>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">价格：</Text>
                    <Text strong style={{ color: '#f5222d' }}>¥{selectedRoom.price}/晚</Text>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <Text type="secondary">清洁时长：</Text>
                    <Text strong>{selectedRoom.cleaningDuration}分钟</Text>
                  </div>
                  {selectedRoom.lastCleanedAt && (
                    <div>
                      <Text type="secondary">上次清洁：</Text>
                      <Text>{dayjs(selectedRoom.lastCleanedAt).format('YYYY-MM-DD HH:mm')}</Text>
                    </div>
                  )}
                </Card>
              </Col>
              <Col span={16}>
                <Card title="预订信息" size="small" style={{ marginBottom: 16 }}>
                  <Table
                    columns={bookingColumns}
                    dataSource={getRoomBookings(selectedRoom.id)}
                    rowKey="id"
                    size="small"
                    pagination={false}
                  />
                </Card>
                <Card title="清洁历史" size="small">
                  <Table
                    columns={cleaningColumns}
                    dataSource={getRoomCleaningHistory(selectedRoom.id)}
                    rowKey="id"
                    size="small"
                    pagination={false}
                  />
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Rooms
