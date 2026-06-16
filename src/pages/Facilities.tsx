import { useState, useEffect, useMemo } from 'react'
import {
  Card,
  Progress,
  Tag,
  Table,
  Form,
  DatePicker,
  Select,
  Button,
  Modal,
  Row,
  Col,
  Typography,
  Space,
  Input,
  InputNumber,
  message,
  Divider,
  Popconfirm
} from 'antd'
import {
  EyeOutlined,
  UserOutlined,
  PlusOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  EditOutlined,
  LikeFilled,
  ThunderboltOutlined,
  HeatMapOutlined,
  FieldTimeOutlined,
  RiseOutlined,
  CoffeeOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { FitnessFacility, FacilityReservation, FacilityStatus } from '@/types'

const { Title, Text } = Typography
const { RangePicker } = DatePicker
const { Option } = Select

const facilityTypeLabels: Record<FitnessFacility['type'], string> = {
  gym: '健身房',
  pool: '游泳池',
  spa: 'SPA水疗',
  tennis: '网球场',
  golf: '高尔夫',
  yoga: '瑜伽室'
}

const facilityTypeIcons: Record<FitnessFacility['type'], React.ReactNode> = {
  gym: <LikeFilled style={{ fontSize: 24 }} />,
  pool: <ThunderboltOutlined style={{ fontSize: 24 }} />,
  spa: <HeatMapOutlined style={{ fontSize: 24 }} />,
  tennis: <FieldTimeOutlined style={{ fontSize: 24 }} />,
  golf: <RiseOutlined style={{ fontSize: 24 }} />,
  yoga: <CoffeeOutlined style={{ fontSize: 24 }} />
}

const statusColors: Record<FacilityStatus, string> = {
  available: '#52c41a',
  occupied: '#1890ff',
  maintenance: '#faad14'
}

const statusLabels: Record<FacilityStatus, string> = {
  available: '可用',
  occupied: '占用',
  maintenance: '维护中'
}

const statusBgColors: Record<FacilityStatus, string> = {
  available: 'rgba(82, 196, 26, 0.1)',
  occupied: 'rgba(24, 144, 255, 0.1)',
  maintenance: 'rgba(250, 173, 20, 0.1)'
}

const reservationStatusColors: Record<FacilityReservation['status'], string> = {
  confirmed: 'blue',
  completed: 'green',
  cancelled: 'red',
  no_show: 'orange'
}

const reservationStatusLabels: Record<FacilityReservation['status'], string> = {
  confirmed: '已确认',
  completed: '已完成',
  cancelled: '已取消',
  no_show: '未到场'
}

interface FacilityWithReservations extends FitnessFacility {
  reservations: FacilityReservation[]
}

interface ReservationWithFacility extends FacilityReservation {
  facilityName: string
}

interface ReservationFormData {
  facilityId: string
  timeRange: [Dayjs, Dayjs]
  guestName: string
  guestPhone?: string
  numberOfPeople: number
}

function Facilities() {
  const [facilities, setFacilities] = useState<FacilityWithReservations[]>([])
  const [reservations, setReservations] = useState<ReservationWithFacility[]>([])
  const [modalVisible, setModalVisible] = useState(false)
  const [occupancyModalVisible, setOccupancyModalVisible] = useState(false)
  const [selectedFacility, setSelectedFacility] = useState<FitnessFacility | null>(null)
  const [newOccupancy, setNewOccupancy] = useState(0)
  const [form] = Form.useForm<ReservationFormData>()

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const allFacilities = db.getAll('fitnessFacilities')
    const allReservations = db.getAll('facilityReservations')

    const facilitiesWithReservations: FacilityWithReservations[] = allFacilities.map(facility => ({
      ...facility,
      reservations: allReservations.filter(r => r.facilityId === facility.id)
    }))

    const reservationsWithFacility: ReservationWithFacility[] = allReservations.map(reservation => {
      const facility = allFacilities.find(f => f.id === reservation.facilityId)
      return {
        ...reservation,
        facilityName: facility?.name || '未知设施'
      }
    })

    setFacilities(facilitiesWithReservations)
    setReservations(reservationsWithFacility)
  }

  const statistics = useMemo(() => {
    const counts: Record<FacilityStatus, number> = {
      available: 0,
      occupied: 0,
      maintenance: 0
    }
    let totalCapacity = 0
    let totalOccupancy = 0

    facilities.forEach(facility => {
      counts[facility.status]++
      totalCapacity += facility.capacity
      totalOccupancy += facility.currentOccupancy
    })

    return {
      counts,
      totalCapacity,
      totalOccupancy,
      occupancyRate: totalCapacity > 0 ? Math.round((totalOccupancy / totalCapacity) * 100) : 0
    }
  }, [facilities])

  const getProgressColor = (percentage: number) => {
    if (percentage >= 90) return '#ff4d4f'
    if (percentage >= 70) return '#faad14'
    return '#52c41a'
  }

  const handleViewReservations = (facility: FitnessFacility) => {
    setSelectedFacility(facility)
  }

  const handleUpdateOccupancy = (facility: FitnessFacility) => {
    setSelectedFacility(facility)
    setNewOccupancy(facility.currentOccupancy)
    setOccupancyModalVisible(true)
  }

  const handleConfirmOccupancy = () => {
    if (!selectedFacility) return

    if (newOccupancy < 0 || newOccupancy > selectedFacility.capacity) {
      message.error(`人数必须在 0 到 ${selectedFacility.capacity} 之间`)
      return
    }

    const success = db.update('fitnessFacilities', selectedFacility.id, {
      currentOccupancy: newOccupancy
    })

    if (success) {
      message.success('人数更新成功')
      setOccupancyModalVisible(false)
      loadData()
    } else {
      message.error('更新失败')
    }
  }

  const handleCreateReservation = async () => {
    try {
      const values = await form.validateFields()
      const startTime = values.timeRange[0].toISOString()
      const endTime = values.timeRange[1].toISOString()

      if (values.timeRange[0].isAfter(values.timeRange[1])) {
        message.error('开始时间不能晚于结束时间')
        return
      }

      const facility = facilities.find(f => f.id === values.facilityId)
      if (!facility) {
        message.error('请选择有效的设施')
        return
      }

      if (facility.status === 'maintenance') {
        message.error('该设施正在维护中，无法预约')
        return
      }

      const conflictingReservations = db.find('facilityReservations', r =>
        r.facilityId === values.facilityId &&
        r.status === 'confirmed' &&
        !(endTime <= r.startTime || startTime >= r.endTime)
      )

      if (conflictingReservations.length > 0) {
        message.error('该时段已被预约，请选择其他时间')
        return
      }

      const newReservation: Omit<FacilityReservation, 'id'> = {
        facilityId: values.facilityId,
        guestName: values.guestName,
        startTime,
        endTime,
        status: 'confirmed',
        numberOfPeople: values.numberOfPeople,
        createdAt: dayjs().toISOString()
      }

      db.add('facilityReservations', newReservation)
      message.success('预约创建成功')
      setModalVisible(false)
      form.resetFields()
      loadData()
    } catch (error) {
      console.error('Failed to create reservation:', error)
    }
  }

  const handleConfirmReservation = (id: string) => {
    const success = db.update('facilityReservations', id, { status: 'confirmed' })
    if (success) {
      message.success('预约已确认')
      loadData()
    } else {
      message.error('操作失败')
    }
  }

  const handleCompleteReservation = (id: string) => {
    const success = db.update('facilityReservations', id, { status: 'completed' })
    if (success) {
      message.success('预约已完成')
      loadData()
    } else {
      message.error('操作失败')
    }
  }

  const handleCancelReservation = (id: string) => {
    const success = db.update('facilityReservations', id, { status: 'cancelled' })
    if (success) {
      message.success('预约已取消')
      loadData()
    } else {
      message.error('操作失败')
    }
  }

  const reservationColumns: ColumnsType<ReservationWithFacility> = [
    {
      title: '设施名称',
      dataIndex: 'facilityName',
      key: 'facilityName',
      width: 150
    },
    {
      title: '客人姓名',
      dataIndex: 'guestName',
      key: 'guestName',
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
      title: '人数',
      dataIndex: 'numberOfPeople',
      key: 'numberOfPeople',
      width: 80,
      align: 'center'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: FacilityReservation['status']) => (
        <Tag color={reservationStatusColors[status]}>
          {reservationStatusLabels[status]}
        </Tag>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          {record.status === 'confirmed' && (
            <>
              <Button
                type="link"
                size="small"
                icon={<CheckCircleOutlined />}
                onClick={() => handleCompleteReservation(record.id)}
              >
                完成
              </Button>
              <Popconfirm
                title="确定要取消此预约吗？"
                onConfirm={() => handleCancelReservation(record.id)}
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
            </>
          )}
          {record.status !== 'completed' && record.status !== 'cancelled' && (
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleConfirmReservation(record.id)}
            >
              确认
            </Button>
          )}
        </Space>
      )
    }
  ]

  const availableFacilities = facilities.filter(f => f.status !== 'maintenance')

  return (
    <div style={{ padding: 24 }}>
      <Title level={3} style={{ marginBottom: 24 }}>康体设施管理</Title>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.available, borderLeft: `4px solid ${statusColors.available}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.available }}>{statistics.counts.available}</div>
            <div style={{ color: '#666', marginTop: 4 }}>可用设施</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.occupied, borderLeft: `4px solid ${statusColors.occupied}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.occupied }}>{statistics.counts.occupied}</div>
            <div style={{ color: '#666', marginTop: 4 }}>使用中</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center', backgroundColor: statusBgColors.maintenance, borderLeft: `4px solid ${statusColors.maintenance}` }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: statusColors.maintenance }}>{statistics.counts.maintenance}</div>
            <div style={{ color: '#666', marginTop: 4 }}>维护中</div>
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 'bold', color: '#1890ff' }}>{statistics.occupancyRate}%</div>
            <div style={{ color: '#666', marginTop: 4 }}>整体使用率</div>
          </Card>
        </Col>
      </Row>

      <Card
        title="设施概览"
        style={{ marginBottom: 24 }}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalVisible(true)}>
            新建预约
          </Button>
        }
      >
        <Row gutter={[16, 16]}>
          {facilities.map(facility => {
            const occupancyPercentage = facility.capacity > 0
              ? Math.round((facility.currentOccupancy / facility.capacity) * 100)
              : 0
            return (
              <Col xs={24} sm={12} md={8} lg={6} xl={4} key={facility.id}>
                <Card
                  hoverable
                  style={{
                    backgroundColor: statusBgColors[facility.status],
                    borderTop: `3px solid ${statusColors[facility.status]}`
                  }}
                  bodyStyle={{ padding: 16 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ color: statusColors[facility.status] }}>
                        {facilityTypeIcons[facility.type]}
                      </div>
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 'bold' }}>{facility.name}</div>
                        <div style={{ color: '#888', fontSize: 12 }}>
                          {facilityTypeLabels[facility.type]} · {facility.location}
                        </div>
                      </div>
                    </div>
                    <Tag color={statusColors[facility.status]} style={{ margin: 0 }}>
                      {statusLabels[facility.status]}
                    </Tag>
                  </div>

                  <Divider style={{ margin: '8px 0' }} />

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text type="secondary">当前人数/容量</Text>
                      <Text strong>
                        {facility.currentOccupancy}/{facility.capacity}
                      </Text>
                    </div>
                    <Progress
                      percent={occupancyPercentage}
                      showInfo={false}
                      strokeColor={getProgressColor(occupancyPercentage)}
                      size="small"
                    />
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Text type="secondary">营业时间</Text>
                      <Text>
                        {facility.operatingHours.open} - {facility.operatingHours.close}
                      </Text>
                    </div>
                  </div>

                  <Space direction="vertical" style={{ width: '100%' }} size={8}>
                    <Button
                      type="primary"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => handleViewReservations(facility)}
                      style={{ width: '100%' }}
                    >
                      查看预约 ({facility.reservations.filter(r => r.status === 'confirmed').length})
                    </Button>
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => handleUpdateOccupancy(facility)}
                      disabled={facility.status === 'maintenance'}
                      style={{ width: '100%' }}
                    >
                      更新人数
                    </Button>
                  </Space>
                </Card>
              </Col>
            )
          })}
        </Row>
      </Card>

      <Card title="预约记录">
        <Table
          columns={reservationColumns}
          dataSource={reservations}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>

      <Modal
        title="新建预约"
        open={modalVisible}
        onOk={handleCreateReservation}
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
            numberOfPeople: 1
          }}
        >
          <Form.Item
            name="facilityId"
            label="选择设施"
            rules={[{ required: true, message: '请选择设施' }]}
          >
            <Select placeholder="请选择设施">
              {availableFacilities.map(facility => (
                <Option key={facility.id} value={facility.id}>
                  {facility.name} ({facilityTypeLabels[facility.type]}) - 容量: {facility.capacity}人
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="timeRange"
            label="选择时间"
            rules={[{ required: true, message: '请选择时间' }]}
          >
            <RangePicker
              showTime={{ format: 'HH:mm' }}
              format="YYYY-MM-DD HH:mm"
              style={{ width: '100%' }}
              placeholder={['开始时间', '结束时间']}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="guestName"
                label="客人姓名"
                rules={[{ required: true, message: '请输入客人姓名' }]}
              >
                <Input prefix={<UserOutlined />} placeholder="请输入客人姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="guestPhone"
                label="联系电话"
              >
                <Input placeholder="请输入联系电话（选填）" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="numberOfPeople"
            label="人数"
            rules={[{ required: true, message: '请输入人数' }]}
          >
            <InputNumber
              min={1}
              max={50}
              style={{ width: '100%' }}
              placeholder="请输入人数"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={selectedFacility ? `更新人数 - ${selectedFacility.name}` : ''}
        open={occupancyModalVisible}
        onOk={handleConfirmOccupancy}
        onCancel={() => setOccupancyModalVisible(false)}
        okText="确认更新"
        cancelText="取消"
      >
        {selectedFacility && (
          <div style={{ padding: '16px 0' }}>
            <div style={{ marginBottom: 16 }}>
              <Text type="secondary">设施容量：</Text>
              <Text strong>{selectedFacility.capacity} 人</Text>
            </div>
            <div style={{ marginBottom: 16 }}>
              <Text type="secondary">当前人数：</Text>
              <Text strong>{selectedFacility.currentOccupancy} 人</Text>
            </div>
            <div>
              <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>新人数：</Text>
              <InputNumber
                min={0}
                max={selectedFacility.capacity}
                value={newOccupancy}
                onChange={(value) => setNewOccupancy(value as number)}
                style={{ width: '100%' }}
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title={selectedFacility ? `${selectedFacility.name} - 预约记录` : ''}
        open={!!selectedFacility && !occupancyModalVisible && !modalVisible}
        onCancel={() => setSelectedFacility(null)}
        footer={[
          <Button key="close" onClick={() => setSelectedFacility(null)}>
            关闭
          </Button>
        ]}
        width={800}
      >
        {selectedFacility && (
          <Table
            columns={reservationColumns}
            dataSource={reservations.filter(r => r.facilityId === selectedFacility.id)}
            rowKey="id"
            pagination={{ pageSize: 5 }}
            size="small"
          />
        )}
      </Modal>
    </div>
  )
}

export default Facilities
