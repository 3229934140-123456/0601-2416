import { useEffect, useState } from 'react'
import {
  Table,
  Form,
  Input,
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
  Descriptions,
  Tabs,
  List
} from 'antd'
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CoffeeOutlined,
  DollarOutlined,
  CloseOutlined,
  OrderedListOutlined,
  AppstoreOutlined
} from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { Dish, RestaurantOrder } from '@/types'
import { useSelector } from 'react-redux'
import type { RootState } from '@/store'

type OrderStatus = 'pending' | 'preparing' | 'served' | 'paid' | 'cancelled'

interface OrderWithDetails extends RestaurantOrder {
  dishDetails: { dish: Dish; quantity: number; price: number }[]
}

interface OrderFormData {
  tableNumber: string
  guestName?: string
  items: { dishId: string; quantity: number }[]
}

interface DishFormData {
  name: string
  price: number
  category: string
  preparationTime: number
}

const statusMap: Record<OrderStatus, { text: string; color: string }> = {
  pending: { text: '待处理', color: 'orange' },
  preparing: { text: '制作中', color: 'blue' },
  served: { text: '已上菜', color: 'cyan' },
  paid: { text: '已结账', color: 'green' },
  cancelled: { text: '已取消', color: 'red' }
}

const statusFlow: Record<OrderStatus, OrderStatus | null> = {
  pending: 'preparing',
  preparing: 'served',
  served: 'paid',
  paid: null,
  cancelled: null
}

const statusActionText: Record<OrderStatus, string> = {
  pending: '开始制作',
  preparing: '确认上菜',
  served: '确认结账',
  paid: '已完成',
  cancelled: '已取消'
}

const tableNumbers = ['A01', 'A02', 'A03', 'A04', 'A05', 'B01', 'B02', 'B03', 'B04', 'B05', 'C01', 'C02', 'C03', 'C04', 'C05']

function Restaurants() {
  const { refreshTrigger } = useSelector((state: RootState) => state.app)
  const [orders, setOrders] = useState<OrderWithDetails[]>([])
  const [filteredOrders, setFilteredOrders] = useState<OrderWithDetails[]>([])
  const [dishes, setDishes] = useState<Dish[]>([])
  const [loading, setLoading] = useState(false)
  const [orderModalVisible, setOrderModalVisible] = useState(false)
  const [dishModalVisible, setDishModalVisible] = useState(false)
  const [detailVisible, setDetailVisible] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<OrderWithDetails | null>(null)
  const [editingDish, setEditingDish] = useState<Dish | null>(null)
  const [orderForm] = Form.useForm<OrderFormData>()
  const [dishForm] = Form.useForm<DishFormData>()
  const [searchText, setSearchText] = useState('')
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [dishSearchText, setDishSearchText] = useState('')
  const [selectedDishes, setSelectedDishes] = useState<{ dishId: string; quantity: number; price: number }[]>([])

  const [stats, setStats] = useState({
    todayOrders: 0,
    todayRevenue: 0,
    avgOrderValue: 0,
    inProgress: 0
  })

  const [statusOverview, setStatusOverview] = useState({
    pending: 0,
    preparing: 0,
    served: 0,
    paid: 0,
    cancelled: 0
  })

  const loadData = () => {
    setLoading(true)
    try {
      const allOrders = db.getAll('restaurantOrders')
      const allDishes = db.getAll('dishes')

      setDishes(allDishes)

      const ordersWithDetails: OrderWithDetails[] = allOrders.map(order => ({
        ...order,
        dishDetails: order.items.map(item => ({
          dish: allDishes.find(d => d.id === item.dishId) || { id: item.dishId, name: '未知菜品', price: item.price, category: '未知', preparationTime: 0 },
          quantity: item.quantity,
          price: item.price
        }))
      }))

      setOrders(ordersWithDetails)
      setFilteredOrders(ordersWithDetails)

      const today = dayjs().format('YYYY-MM-DD')
      const todayOrders = ordersWithDetails.filter(o => dayjs(o.createdAt).format('YYYY-MM-DD') === today)
      const todayRevenue = todayOrders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + o.totalAmount, 0)
      const paidTodayCount = todayOrders.filter(o => o.status === 'paid').length
      const avgOrderValue = paidTodayCount > 0 ? Math.round(todayRevenue / paidTodayCount) : 0
      const inProgress = ordersWithDetails.filter(o => o.status === 'pending' || o.status === 'preparing' || o.status === 'served').length

      setStats({
        todayOrders: todayOrders.length,
        todayRevenue,
        avgOrderValue,
        inProgress
      })

      setStatusOverview({
        pending: ordersWithDetails.filter(o => o.status === 'pending').length,
        preparing: ordersWithDetails.filter(o => o.status === 'preparing').length,
        served: ordersWithDetails.filter(o => o.status === 'served').length,
        paid: ordersWithDetails.filter(o => o.status === 'paid').length,
        cancelled: ordersWithDetails.filter(o => o.status === 'cancelled').length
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
    let result = [...orders]

    if (searchText) {
      const lowerSearch = searchText.toLowerCase()
      result = result.filter(o =>
        o.id.toLowerCase().includes(lowerSearch) ||
        o.tableNumber.toLowerCase().includes(lowerSearch) ||
        (o.guestName && o.guestName.toLowerCase().includes(lowerSearch))
      )
    }

    if (statusFilter !== 'all') {
      result = result.filter(o => o.status === statusFilter)
    }

    setFilteredOrders(result)
  }, [searchText, statusFilter, orders])

  const handleCreateOrder = async () => {
    try {
      const values = await orderForm.validateFields()

      if (selectedDishes.length === 0) {
        message.error('请至少选择一道菜品')
        return
      }

      const items = selectedDishes.map(d => ({
        dishId: d.dishId,
        quantity: d.quantity,
        price: d.price * d.quantity
      }))

      const totalAmount = items.reduce((sum, item) => sum + item.price, 0)

      const newOrder: Omit<RestaurantOrder, 'id'> = {
        tableNumber: values.tableNumber,
        guestName: values.guestName,
        items,
        totalAmount,
        status: 'pending',
        createdAt: dayjs().toISOString()
      }

      db.add('restaurantOrders', newOrder)
      message.success('订单创建成功')
      setOrderModalVisible(false)
      orderForm.resetFields()
      setSelectedDishes([])
      loadData()
    } catch (error) {
      console.error('Failed to create order:', error)
    }
  }

  const handleUpdateStatus = (order: OrderWithDetails) => {
    const nextStatus = statusFlow[order.status]
    if (!nextStatus) {
      message.warning('该订单已完成或已取消')
      return
    }

    const updates: Partial<RestaurantOrder> = {
      status: nextStatus
    }

    if (nextStatus === 'served') {
      updates.servedAt = dayjs().toISOString()
    } else if (nextStatus === 'paid') {
      updates.paidAt = dayjs().toISOString()
    }

    db.update('restaurantOrders', order.id, updates)
    message.success(`订单状态已更新为"${statusMap[nextStatus].text}"`)
    loadData()
  }

  const handleCancelOrder = (order: OrderWithDetails) => {
    if (order.status === 'paid' || order.status === 'cancelled') {
      message.error('该状态的订单无法取消')
      return
    }

    db.update('restaurantOrders', order.id, {
      status: 'cancelled'
    })
    message.success('订单已取消')
    loadData()
  }

  const handleViewDetail = (order: OrderWithDetails) => {
    setSelectedOrder(order)
    setDetailVisible(true)
  }

  const handleAddDish = async () => {
    try {
      const values = await dishForm.validateFields()

      if (editingDish) {
        db.update('dishes', editingDish.id, values)
        message.success('菜品更新成功')
      } else {
        db.add('dishes', values)
        message.success('菜品添加成功')
      }

      setDishModalVisible(false)
      dishForm.resetFields()
      setEditingDish(null)
      loadData()
    } catch (error) {
      console.error('Failed to save dish:', error)
    }
  }

  const handleEditDish = (dish: Dish) => {
    setEditingDish(dish)
    dishForm.setFieldsValue({
      name: dish.name,
      price: dish.price,
      category: dish.category,
      preparationTime: dish.preparationTime
    })
    setDishModalVisible(true)
  }

  const handleDeleteDish = (dishId: string) => {
    db.delete('dishes', dishId)
    message.success('菜品删除成功')
    loadData()
  }

  const handleSelectDish = (dishId: string) => {
    const existing = selectedDishes.find(d => d.dishId === dishId)
    if (existing) {
      setSelectedDishes(selectedDishes.map(d =>
        d.dishId === dishId ? { ...d, quantity: d.quantity + 1 } : d
      ))
    } else {
      const dish = dishes.find(d => d.id === dishId)
      if (dish) {
        setSelectedDishes([...selectedDishes, { dishId, quantity: 1, price: dish.price }])
      }
    }
  }

  const handleUpdateDishQuantity = (dishId: string, quantity: number) => {
    if (quantity <= 0) {
      setSelectedDishes(selectedDishes.filter(d => d.dishId !== dishId))
    } else {
      setSelectedDishes(selectedDishes.map(d =>
        d.dishId === dishId ? { ...d, quantity } : d
      ))
    }
  }

  const getDishName = (dishId: string) => {
    return dishes.find(d => d.id === dishId)?.name || '未知菜品'
  }

  const categories = Array.from(new Set(dishes.map(d => d.category)))

  const filteredDishes = dishes.filter(d => {
    const matchCategory = categoryFilter === 'all' || d.category === categoryFilter
    const matchSearch = !dishSearchText || d.name.toLowerCase().includes(dishSearchText.toLowerCase())
    return matchCategory && matchSearch
  })

  const expandedRowRender = (record: OrderWithDetails) => (
    <List
      dataSource={record.dishDetails}
      renderItem={(item) => (
        <List.Item>
          <List.Item.Meta
            title={item.dish.name}
            description={`${item.dish.category} | 制作时间: ${item.dish.preparationTime}分钟`}
          />
          <div>
            <span style={{ marginRight: 16 }}>数量: {item.quantity}</span>
            <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{item.price}</span>
          </div>
        </List.Item>
      )}
    />
  )

  const orderColumns: ColumnsType<OrderWithDetails> = [
    {
      title: '订单号',
      dataIndex: 'id',
      key: 'id',
      width: 120,
      render: (id: string) => <span style={{ fontFamily: 'monospace', fontSize: 12 }}>{id.slice(0, 8)}</span>
    },
    {
      title: '台号',
      dataIndex: 'tableNumber',
      key: 'tableNumber',
      width: 80
    },
    {
      title: '客人姓名',
      dataIndex: 'guestName',
      key: 'guestName',
      width: 100,
      render: (text: string) => text || '散客'
    },
    {
      title: '菜品',
      key: 'dishes',
      width: 200,
      render: (_, record) => (
        <div>
          {record.dishDetails.slice(0, 2).map((item, index) => (
            <div key={index} style={{ fontSize: 12 }}>
              {item.dish.name} x{item.quantity}
            </div>
          ))}
          {record.dishDetails.length > 2 && (
            <div style={{ fontSize: 12, color: '#999' }}>
              等{record.dishDetails.length}道菜
            </div>
          )}
        </div>
      )
    },
    {
      title: '总金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      width: 100,
      render: (price: number) => <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{price}</span>
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: OrderStatus) => {
        const info = statusMap[status]
        return <Tag color={info.color}>{info.text}</Tag>
      }
    },
    {
      title: '下单时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (time: string) => dayjs(time).format('MM-DD HH:mm')
    },
    {
      title: '上菜时间',
      dataIndex: 'servedAt',
      key: 'servedAt',
      width: 150,
      render: (time: string) => time ? dayjs(time).format('MM-DD HH:mm') : '-'
    },
    {
      title: '结账时间',
      dataIndex: 'paidAt',
      key: 'paidAt',
      width: 150,
      render: (time: string) => time ? dayjs(time).format('MM-DD HH:mm') : '-'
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
            详情
          </Button>
          {record.status !== 'paid' && record.status !== 'cancelled' && (
            <Button
              type="link"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleUpdateStatus(record)}
            >
              {statusActionText[record.status]}
            </Button>
          )}
          {record.status !== 'paid' && record.status !== 'cancelled' && (
            <Popconfirm
              title="确定要取消此订单吗？"
              onConfirm={() => handleCancelOrder(record)}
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

  const dishColumns: ColumnsType<Dish> = [
    {
      title: '菜品名称',
      dataIndex: 'name',
      key: 'name',
      width: 150
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 100,
      render: (category: string) => <Tag color="blue">{category}</Tag>
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      width: 100,
      render: (price: number) => <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{price}</span>
    },
    {
      title: '制作时间',
      dataIndex: 'preparationTime',
      key: 'preparationTime',
      width: 100,
      render: (time: number) => `${time} 分钟`
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEditDish(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除此菜品吗？"
            onConfirm={() => handleDeleteDish(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  const orderTotal = selectedDishes.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const tabItems = [
    {
      key: 'orders',
      label: (
        <span>
          <OrderedListOutlined />
          订单管理
        </span>
      ),
      children: (
        <>
          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="今日订单数"
                  value={stats.todayOrders}
                  prefix={<OrderedListOutlined style={{ color: '#1890ff' }} />}
                  valueStyle={{ color: '#1890ff' }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="今日营业额"
                  value={stats.todayRevenue}
                  prefix={<DollarOutlined style={{ color: '#52c41a' }} />}
                  valueStyle={{ color: '#52c41a' }}
                  suffix="元"
                />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="平均客单价"
                  value={stats.avgOrderValue}
                  prefix={<CoffeeOutlined style={{ color: '#fa8c16' }} />}
                  valueStyle={{ color: '#fa8c16' }}
                  suffix="元"
                />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="进行中订单"
                  value={stats.inProgress}
                  prefix={<ClockCircleOutlined style={{ color: '#722ed1' }} />}
                  valueStyle={{ color: '#722ed1' }}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} sm={4}>
              <Card size="small" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#fa8c16' }}>{statusOverview.pending}</div>
                <div style={{ fontSize: 12, color: '#999' }}>待处理</div>
              </Card>
            </Col>
            <Col xs={12} sm={4}>
              <Card size="small" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#1890ff' }}>{statusOverview.preparing}</div>
                <div style={{ fontSize: 12, color: '#999' }}>制作中</div>
              </Card>
            </Col>
            <Col xs={12} sm={4}>
              <Card size="small" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#13c2c2' }}>{statusOverview.served}</div>
                <div style={{ fontSize: 12, color: '#999' }}>已上菜</div>
              </Card>
            </Col>
            <Col xs={12} sm={4}>
              <Card size="small" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#52c41a' }}>{statusOverview.paid}</div>
                <div style={{ fontSize: 12, color: '#999' }}>已结账</div>
              </Card>
            </Col>
            <Col xs={12} sm={4}>
              <Card size="small" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#ff4d4f' }}>{statusOverview.cancelled}</div>
                <div style={{ fontSize: 12, color: '#999' }}>已取消</div>
              </Card>
            </Col>
          </Row>

          <Card style={{ marginBottom: 16 }}>
            <Row gutter={[16, 16]} align="middle">
              <Col xs={24} sm={8} md={6}>
                <Select
                  style={{ width: '100%' }}
                  value={statusFilter}
                  onChange={setStatusFilter}
                  placeholder="状态筛选"
                >
                  <Select.Option value="all">全部状态</Select.Option>
                  <Select.Option value="pending">待处理</Select.Option>
                  <Select.Option value="preparing">制作中</Select.Option>
                  <Select.Option value="served">已上菜</Select.Option>
                  <Select.Option value="paid">已结账</Select.Option>
                  <Select.Option value="cancelled">已取消</Select.Option>
                </Select>
              </Col>
              <Col xs={24} sm={8} md={6}>
                <Input
                  placeholder="搜索订单号/台号/姓名"
                  prefix={<SearchOutlined />}
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  allowClear
                />
              </Col>
              <Col xs={24} md={12} style={{ textAlign: 'right' }}>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setOrderModalVisible(true)}
                >
                  新建订单
                </Button>
              </Col>
            </Row>
          </Card>

          <Card>
            <Table
              columns={orderColumns}
              dataSource={filteredOrders}
              rowKey="id"
              loading={loading}
              scroll={{ x: 1200 }}
              expandable={{ expandedRowRender }}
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
    },
    {
      key: 'dishes',
      label: (
        <span>
          <AppstoreOutlined />
          菜品管理
        </span>
      ),
      children: (
        <>
          <Card style={{ marginBottom: 16 }}>
            <Row gutter={[16, 16]} align="middle">
              <Col xs={24} sm={8} md={6}>
                <Select
                  style={{ width: '100%' }}
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  placeholder="分类筛选"
                >
                  <Select.Option value="all">全部分类</Select.Option>
                  {categories.map(cat => (
                    <Select.Option key={cat} value={cat}>{cat}</Select.Option>
                  ))}
                </Select>
              </Col>
              <Col xs={24} sm={8} md={6}>
                <Input
                  placeholder="搜索菜品名称"
                  prefix={<SearchOutlined />}
                  value={dishSearchText}
                  onChange={(e) => setDishSearchText(e.target.value)}
                  allowClear
                />
              </Col>
              <Col xs={24} md={12} style={{ textAlign: 'right' }}>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditingDish(null)
                    dishForm.resetFields()
                    setDishModalVisible(true)
                  }}
                >
                  添加菜品
                </Button>
              </Col>
            </Row>
          </Card>

          <Card>
            <Table
              columns={dishColumns}
              dataSource={filteredDishes}
              rowKey="id"
              loading={loading}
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
    }
  ]

  return (
    <div style={{ padding: 24 }}>
      <Tabs defaultActiveKey="orders" items={tabItems} />

      <Modal
        title="新建订单"
        open={orderModalVisible}
        onOk={handleCreateOrder}
        onCancel={() => {
          setOrderModalVisible(false)
          orderForm.resetFields()
          setSelectedDishes([])
        }}
        width={700}
        okText="确认创建"
        cancelText="取消"
      >
        <Form
          form={orderForm}
          layout="vertical"
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="tableNumber"
                label="台号"
                rules={[{ required: true, message: '请选择台号' }]}
              >
                <Select
                  placeholder="请选择台号"
                  options={tableNumbers.map(num => ({
                    value: num,
                    label: num,
                    key: num
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="guestName"
                label="客人姓名"
              >
                <Input placeholder="请输入客人姓名（可选）" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="选择菜品">
            <Row gutter={[8, 8]} style={{ marginBottom: 16 }}>
              {dishes.map(dish => (
                <Col xs={12} sm={8} key={dish.id}>
                  <Card
                    size="small"
                    hoverable
                    onClick={() => handleSelectDish(dish.id)}
                    style={{
                      cursor: 'pointer',
                      border: selectedDishes.some(d => d.dishId === dish.id) ? '1px solid #1890ff' : '1px solid #d9d9d9'
                    }}
                  >
                    <div style={{ fontWeight: 500 }}>{dish.name}</div>
                    <div style={{ fontSize: 12, color: '#999' }}>{dish.category}</div>
                    <div style={{ color: '#f5222d', fontWeight: 500 }}>¥{dish.price}</div>
                  </Card>
                </Col>
              ))}
            </Row>
          </Form.Item>

          {selectedDishes.length > 0 && (
            <Card size="small" title="已选菜品">
              <List
                dataSource={selectedDishes}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={getDishName(item.dishId)}
                      description={`单价: ¥${item.price}`}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <InputNumber
                        min={1}
                        max={99}
                        value={item.quantity}
                        onChange={(value) => handleUpdateDishQuantity(item.dishId, value as number)}
                      />
                      <span style={{ color: '#f5222d', fontWeight: 500, minWidth: 60, textAlign: 'right' }}>
                        ¥{item.price * item.quantity}
                      </span>
                    </div>
                  </List.Item>
                )}
              />
              <div style={{ textAlign: 'right', marginTop: 12, fontSize: 16, fontWeight: 600 }}>
                合计: <span style={{ color: '#f5222d' }}>¥{orderTotal}</span>
              </div>
            </Card>
          )}
        </Form>
      </Modal>

      <Modal
        title={editingDish ? '编辑菜品' : '添加菜品'}
        open={dishModalVisible}
        onOk={handleAddDish}
        onCancel={() => {
          setDishModalVisible(false)
          dishForm.resetFields()
          setEditingDish(null)
        }}
        width={500}
        okText={editingDish ? '保存' : '添加'}
        cancelText="取消"
      >
        <Form
          form={dishForm}
          layout="vertical"
        >
          <Form.Item
            name="name"
            label="菜品名称"
            rules={[{ required: true, message: '请输入菜品名称' }]}
          >
            <Input placeholder="请输入菜品名称" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="category"
                label="分类"
                rules={[{ required: true, message: '请选择分类' }]}
              >
                <Select
                  placeholder="请选择分类"
                  options={[
                    { value: '热菜', label: '热菜' },
                    { value: '凉菜', label: '凉菜' },
                    { value: '主食', label: '主食' },
                    { value: '汤类', label: '汤类' },
                    { value: '西餐', label: '西餐' },
                    { value: '甜品', label: '甜品' },
                    { value: '饮品', label: '饮品' }
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="preparationTime"
                label="制作时间(分钟)"
                rules={[{ required: true, message: '请输入制作时间' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={1}
                  max={120}
                  placeholder="制作时间"
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="price"
            label="价格(元)"
            rules={[{ required: true, message: '请输入价格' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              step={1}
              placeholder="请输入价格"
              prefix="¥"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="订单详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {selectedOrder && (
          <div style={{ padding: '16px 0' }}>
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label="订单编号">{selectedOrder.id.slice(0, 8)}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusMap[selectedOrder.status].color}>
                  {statusMap[selectedOrder.status].text}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="台号">{selectedOrder.tableNumber}</Descriptions.Item>
              <Descriptions.Item label="客人姓名">{selectedOrder.guestName || '散客'}</Descriptions.Item>
              <Descriptions.Item label="下单时间">{dayjs(selectedOrder.createdAt).format('YYYY-MM-DD HH:mm')}</Descriptions.Item>
              <Descriptions.Item label="上菜时间">{selectedOrder.servedAt ? dayjs(selectedOrder.servedAt).format('YYYY-MM-DD HH:mm') : '-'}</Descriptions.Item>
              <Descriptions.Item label="结账时间" span={2}>
                {selectedOrder.paidAt ? dayjs(selectedOrder.paidAt).format('YYYY-MM-DD HH:mm') : '-'}
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 16 }}>
              <h4 style={{ marginBottom: 12 }}>菜品明细</h4>
              <List
                dataSource={selectedOrder.dishDetails}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={item.dish.name}
                      description={`${item.dish.category} | 制作时间: ${item.dish.preparationTime}分钟`}
                    />
                    <div>
                      <span style={{ marginRight: 16 }}>数量: {item.quantity}</span>
                      <span style={{ color: '#f5222d', fontWeight: 500 }}>¥{item.price}</span>
                    </div>
                  </List.Item>
                )}
              />
              <div style={{ textAlign: 'right', marginTop: 16, fontSize: 18, fontWeight: 600 }}>
                总金额: <span style={{ color: '#f5222d' }}>¥{selectedOrder.totalAmount}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Restaurants
