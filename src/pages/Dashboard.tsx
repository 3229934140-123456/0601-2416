import { useEffect, useState } from 'react'
import { Row, Col, Card, Statistic, Table, Tag, Progress, List, Typography } from 'antd'
import {
  DollarOutlined,
  PercentageOutlined,
  BookOutlined,
  TeamOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons'
import ReactECharts from 'echarts-for-react'
import dayjs from 'dayjs'
import { db } from '@/store/database'
import { statisticsService } from '@/services/statisticsService'
import type { Room, BanquetBooking, Alert, DailyStatistics } from '@/types'

const { Title, Text } = Typography

const PRIMARY_COLOR = '#1890ff'

const Dashboard = () => {
  const [todayStats, setTodayStats] = useState<DailyStatistics | null>(null)
  const [revenueTrend, setRevenueTrend] = useState<DailyStatistics[]>([])
  const [roomStatus, setRoomStatus] = useState<{ dirty: number; cleaning: number; clean: number; occupied: number }>({
    dirty: 0,
    cleaning: 0,
    clean: 0,
    occupied: 0
  })
  const [activeBanquets, setActiveBanquets] = useState<BanquetBooking[]>([])
  const [recentAlerts, setRecentAlerts] = useState<Alert[]>([])
  const [equipmentAlerts, setEquipmentAlerts] = useState(0)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = () => {
    const today = dayjs().format('YYYY-MM-DD')
    const stats = statisticsService.generateDailyStatistics(today)
    setTodayStats(stats)

    const startDate = dayjs().subtract(29, 'day').format('YYYY-MM-DD')
    const endDate = today
    for (let i = 29; i >= 0; i--) {
      const date = dayjs().subtract(i, 'day').format('YYYY-MM-DD')
      statisticsService.generateDailyStatistics(date)
    }
    const trendData = statisticsService.getStatistics({ start: startDate, end: endDate })
    setRevenueTrend(trendData)

    const rooms = db.getAll('rooms')
    setRoomStatus({
      dirty: rooms.filter((r: Room) => r.status === 'dirty').length,
      cleaning: rooms.filter((r: Room) => r.status === 'cleaning').length,
      clean: rooms.filter((r: Room) => r.status === 'clean').length,
      occupied: rooms.filter((r: Room) => r.status === 'occupied').length
    })

    const banquets = db.find('banquetBookings', (b: BanquetBooking) =>
      b.status === 'preparing' || b.status === 'in_progress' || b.status === 'teardown'
    )
    setActiveBanquets(banquets)

    const alerts = db.getAll('alerts')
      .sort((a: Alert, b: Alert) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf())
      .slice(0, 5)
    setRecentAlerts(alerts)

    const equipment = db.find('equipment', (e: any) =>
      e.status === 'needs_maintenance' || e.status === 'under_maintenance' || e.status === 'broken'
    )
    setEquipmentAlerts(equipment.length)
  }

  const revenueTrendOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        const date = params[0].axisValue
        const revenue = params[0].value
        return `${date}<br/>收入: ¥${revenue.toLocaleString()}`
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: revenueTrend.map(s => dayjs(s.date).format('MM-DD'))
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => `¥${(value / 10000).toFixed(0)}万`
      }
    },
    series: [
      {
        name: '收入',
        type: 'line',
        smooth: true,
        data: revenueTrend.map(s => s.revenue),
        lineStyle: {
          color: PRIMARY_COLOR,
          width: 2
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${PRIMARY_COLOR}40` },
              { offset: 1, color: `${PRIMARY_COLOR}05` }
            ]
          }
        },
        itemStyle: {
          color: PRIMARY_COLOR
        }
      }
    ]
  }

  const revenueBreakdownOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: ¥{c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left'
    },
    series: [
      {
        name: '收入构成',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['55%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}\n{d}%'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 16,
            fontWeight: 'bold'
          }
        },
        data: [
          { value: todayStats?.roomRevenue || 0, name: '客房', itemStyle: { color: '#1890ff' } },
          { value: todayStats?.restaurantRevenue || 0, name: '餐饮', itemStyle: { color: '#52c41a' } },
          { value: todayStats?.banquetRevenue || 0, name: '宴会', itemStyle: { color: '#faad14' } },
          { value: todayStats?.facilityRevenue || 0, name: '康体', itemStyle: { color: '#eb2f96' } }
        ]
      }
    ]
  }

  const equipmentUtilizationOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      },
      formatter: '{b}: {c}%'
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: Object.keys(todayStats?.equipmentUtilization || {}),
      axisLabel: {
        interval: 0,
        rotate: 0
      }
    },
    yAxis: {
      type: 'value',
      max: 100,
      axisLabel: {
        formatter: '{value}%'
      }
    },
    series: [
      {
        name: '利用率',
        type: 'bar',
        barWidth: '50%',
        data: Object.values(todayStats?.equipmentUtilization || {}),
        itemStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#1890ff' },
              { offset: 1, color: '#91d5ff' }
            ]
          },
          borderRadius: [4, 4, 0, 0]
        }
      }
    ]
  }

  const banquetColumns = [
    {
      title: '宴会名称',
      dataIndex: 'customerName',
      key: 'customerName'
    },
    {
      title: '类型',
      dataIndex: 'eventType',
      key: 'eventType',
      render: (type: string) => {
        const typeMap: Record<string, string> = {
          wedding: '婚礼',
          conference: '会议',
          banquet: '宴会',
          meeting: '会见',
          other: '其他'
        }
        return typeMap[type] || type
      }
    },
    {
      title: '宴会厅',
      dataIndex: 'hallId',
      key: 'hallId',
      render: (hallId: string) => {
        const hall = db.getById('banquetHalls', hallId)
        return hall?.name || '-'
      }
    },
    {
      title: '时间',
      key: 'time',
      render: (_: any, record: BanquetBooking) => (
        <span>
          {dayjs(record.startTime).format('HH:mm')} - {dayjs(record.endTime).format('HH:mm')}
        </span>
      )
    },
    {
      title: '人数',
      dataIndex: 'guestCount',
      key: 'guestCount'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          preparing: { color: 'blue', text: '准备中' },
          in_progress: { color: 'green', text: '进行中' },
          teardown: { color: 'orange', text: '收尾中' }
        }
        const config = statusMap[status] || { color: 'default', text: status }
        return <Tag color={config.color}>{config.text}</Tag>
      }
    }
  ]

  const getAlertIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <ExclamationCircleOutlined style={{ color: '#f5222d' }} />
      case 'error':
        return <ExclamationCircleOutlined style={{ color: '#fa8c16' }} />
      case 'warning':
        return <WarningOutlined style={{ color: '#faad14' }} />
      default:
        return <CheckCircleOutlined style={{ color: '#52c41a' }} />
    }
  }

  const getAlertTagColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'red'
      case 'error':
        return 'orange'
      case 'warning':
        return 'gold'
      default:
        return 'blue'
    }
  }

  const totalRooms = roomStatus.dirty + roomStatus.cleaning + roomStatus.clean + roomStatus.occupied

  return (
    <div style={{ padding: 24 }}>
      <Title level={3} style={{ marginBottom: 24 }}>
        酒店运营总览
        <Text type="secondary" style={{ fontSize: 14, marginLeft: 16 }}>
          {dayjs().format('YYYY年MM月DD日 dddd')}
        </Text>
      </Title>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="今日总收入"
              value={todayStats?.revenue || 0}
              precision={2}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: PRIMARY_COLOR }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="入住率"
              value={todayStats?.occupancyRate || 0}
              precision={1}
              prefix={<PercentageOutlined />}
              suffix="%"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="今日预订数"
              value={todayStats?.totalBookings || 0}
              prefix={<BookOutlined />}
              suffix="单"
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="今日宴会数"
              value={todayStats?.totalBanquets || 0}
              prefix={<TeamOutlined />}
              suffix="场"
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="设备告警数"
              value={equipmentAlerts}
              prefix={<WarningOutlined />}
              suffix="个"
              valueStyle={{ color: '#f5222d' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="最近30天收入趋势" extra={<ClockCircleOutlined />}>
            <ReactECharts option={revenueTrendOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="今日收入构成">
            <ReactECharts option={revenueBreakdownOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="设备类型利用率">
            <ReactECharts option={equipmentUtilizationOption} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="客房状态统计">
            <div style={{ padding: '16px 0' }}>
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 12, height: 12, background: '#f5222d', borderRadius: 2 }}></span>
                    脏房
                  </span>
                  <Text strong>{roomStatus.dirty} 间 ({totalRooms > 0 ? ((roomStatus.dirty / totalRooms) * 100).toFixed(1) : 0}%)</Text>
                </div>
                <Progress percent={totalRooms > 0 ? (roomStatus.dirty / totalRooms) * 100 : 0} showInfo={false} strokeColor="#f5222d" />
              </div>
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 12, height: 12, background: '#faad14', borderRadius: 2 }}></span>
                    清洁中
                  </span>
                  <Text strong>{roomStatus.cleaning} 间 ({totalRooms > 0 ? ((roomStatus.cleaning / totalRooms) * 100).toFixed(1) : 0}%)</Text>
                </div>
                <Progress percent={totalRooms > 0 ? (roomStatus.cleaning / totalRooms) * 100 : 0} showInfo={false} strokeColor="#faad14" />
              </div>
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 12, height: 12, background: '#52c41a', borderRadius: 2 }}></span>
                    干净
                  </span>
                  <Text strong>{roomStatus.clean} 间 ({totalRooms > 0 ? ((roomStatus.clean / totalRooms) * 100).toFixed(1) : 0}%)</Text>
                </div>
                <Progress percent={totalRooms > 0 ? (roomStatus.clean / totalRooms) * 100 : 0} showInfo={false} strokeColor="#52c41a" />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 12, height: 12, background: '#1890ff', borderRadius: 2 }}></span>
                    占用
                  </span>
                  <Text strong>{roomStatus.occupied} 间 ({totalRooms > 0 ? ((roomStatus.occupied / totalRooms) * 100).toFixed(1) : 0}%)</Text>
                </div>
                <Progress percent={totalRooms > 0 ? (roomStatus.occupied / totalRooms) * 100 : 0} showInfo={false} strokeColor="#1890ff" />
              </div>
            </div>
            <div style={{ textAlign: 'center', paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Text type="secondary">总客房数: </Text>
              <Text strong style={{ fontSize: 18 }}>{totalRooms}</Text>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="当前进行中的宴会" extra={<Tag color="green">{activeBanquets.length} 场</Tag>}>
            <Table
              columns={banquetColumns}
              dataSource={activeBanquets}
              rowKey="id"
              pagination={false}
              scroll={{ x: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="最近预警">
            <List
              dataSource={recentAlerts}
              renderItem={(item: Alert) => (
                <List.Item key={item.id}>
                  <List.Item.Meta
                    avatar={getAlertIcon(item.severity)}
                    title={
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span>{item.title}</span>
                        <Tag color={getAlertTagColor(item.severity)} style={{ fontSize: 12 }}>
                          {item.severity === 'critical' ? '严重' :
                           item.severity === 'error' ? '错误' :
                           item.severity === 'warning' ? '警告' : '信息'}
                        </Tag>
                      </div>
                    }
                    description={
                      <div>
                        <div>{item.message}</div>
                        <div style={{ marginTop: 4 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {dayjs(item.createdAt).format('YYYY-MM-DD HH:mm')}
                          </Text>
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default Dashboard
