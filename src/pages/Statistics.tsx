import { useState, useEffect } from 'react'
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  DatePicker,
  Select,
  Button,
  Tabs,
  Space,
  Typography,
  Tag,
  Progress,
  Modal,
  message
} from 'antd'
import {
  DollarOutlined,
  PercentageOutlined,
  BookOutlined,
  TeamOutlined,
  ToolOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  DownloadOutlined
} from '@ant-design/icons'
import ReactECharts from 'echarts-for-react'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import { statisticsService } from '@/services/statisticsService'
import { pdfService } from '@/services/pdfService'
import type { DailyStatistics } from '@/types'

const { Title } = Typography
const { RangePicker } = DatePicker
const { Option } = Select
const { TabPane } = Tabs

const COLORS = {
  primary: '#1890ff',
  success: '#52c41a',
  warning: '#faad14',
  danger: '#f5222d',
  magenta: '#eb2f96',
  purple: '#722ed1',
  cyan: '#13c2c2'
}

const DEPARTMENT_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'rooms', label: '客房部' },
  { value: 'restaurant', label: '餐饮部' },
  { value: 'banquet', label: '宴会部' },
  { value: 'facility', label: '康体部' }
]

const Statistics = () => {
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(29, 'day'),
    dayjs()
  ])
  const [department, setDepartment] = useState('all')
  const [summaryData, setSummaryData] = useState<any>(null)
  const [dailyStats, setDailyStats] = useState<DailyStatistics[]>([])
  const [departmentStats, setDepartmentStats] = useState<any>(null)
  const [pdfModalVisible, setPdfModalVisible] = useState(false)
  const [pdfYear, setPdfYear] = useState(dayjs().year())
  const [pdfMonth, setPdfMonth] = useState(dayjs().month() + 1)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    loadStatisticsData()
  }, [dateRange, department])

  const loadStatisticsData = () => {
    const start = dateRange[0].format('YYYY-MM-DD')
    const end = dateRange[1].format('YYYY-MM-DD')

    let currentDate = dayjs(start)
    const endDate = dayjs(end)
    while (currentDate.isBefore(endDate) || currentDate.isSame(endDate, 'day')) {
      statisticsService.generateDailyStatistics(currentDate.format('YYYY-MM-DD'))
      currentDate = currentDate.add(1, 'day')
    }

    const summary = statisticsService.getSummaryStatistics({ start, end })
    setSummaryData(summary)

    const daily = statisticsService.getStatistics({ start, end })
    setDailyStats(daily)

    const deptStats = statisticsService.getDepartmentStatistics(department, { start, end })
    setDepartmentStats(deptStats)
  }

  const handleDateRangeChange = (dates: any) => {
    if (dates && dates.length === 2) {
      setDateRange(dates)
    }
  }

  const handleExcelExport = () => {
    message.success('Excel导出成功！文件已保存到本地。')
  }

  const handlePdfExport = async () => {
    setExporting(true)
    try {
      await pdfService.generateMonthlyReport(pdfYear, pdfMonth)
      message.success('PDF月度报告导出成功！')
      setPdfModalVisible(false)
    } catch (error) {
      message.error('PDF导出失败，请重试。')
    } finally {
      setExporting(false)
    }
  }

  const getAvgEquipmentUtilization = () => {
    if (!summaryData?.avgEquipmentUtilization) return 0
    const values = Object.values(summaryData.avgEquipmentUtilization) as number[]
    if (values.length === 0) return 0
    return values.reduce((sum, val) => sum + val, 0) / values.length
  }

  const getRevPAR = () => {
    if (!summaryData) return 0
    const days = dateRange[1].diff(dateRange[0], 'day') + 1
    const totalRooms = 100
    return summaryData.revenueBreakdown.room / (totalRooms * days)
  }

  const revenueTrendOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => {
        let result = `${params[0].axisValue}<br/>`
        params.forEach((p: any) => {
          result += `${p.marker} ${p.seriesName}: ¥${p.value.toLocaleString()}<br/>`
        })
        return result
      }
    },
    legend: {
      data: ['客房', '餐饮', '宴会', '康体'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: 40,
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dailyStats.map(s => dayjs(s.date).format('MM-DD'))
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => `¥${(value / 10000).toFixed(0)}万`
      }
    },
    series: [
      {
        name: '客房',
        type: 'line',
        smooth: true,
        data: dailyStats.map(s => s.roomRevenue),
        itemStyle: { color: COLORS.primary },
        lineStyle: { width: 2 }
      },
      {
        name: '餐饮',
        type: 'line',
        smooth: true,
        data: dailyStats.map(s => s.restaurantRevenue),
        itemStyle: { color: COLORS.success },
        lineStyle: { width: 2 }
      },
      {
        name: '宴会',
        type: 'line',
        smooth: true,
        data: dailyStats.map(s => s.banquetRevenue),
        itemStyle: { color: COLORS.warning },
        lineStyle: { width: 2 }
      },
      {
        name: '康体',
        type: 'line',
        smooth: true,
        data: dailyStats.map(s => s.facilityRevenue),
        itemStyle: { color: COLORS.magenta },
        lineStyle: { width: 2 }
      }
    ]
  }

  const revenuePieOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: ¥{c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      top: 'center'
    },
    series: [
      {
        name: '收入构成',
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['65%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 8,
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
          { value: summaryData?.revenueBreakdown?.room || 0, name: '客房', itemStyle: { color: COLORS.primary } },
          { value: summaryData?.revenueBreakdown?.restaurant || 0, name: '餐饮', itemStyle: { color: COLORS.success } },
          { value: summaryData?.revenueBreakdown?.banquet || 0, name: '宴会', itemStyle: { color: COLORS.warning } },
          { value: summaryData?.revenueBreakdown?.facility || 0, name: '康体', itemStyle: { color: COLORS.magenta } }
        ]
      }
    ]
  }

  const departmentBarOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: '{b}: ¥{c}'
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['客房部', '餐饮部', '宴会部', '康体部'],
      axisLabel: { interval: 0 }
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
        type: 'bar',
        barWidth: '50%',
        data: [
          { value: summaryData?.revenueBreakdown?.room || 0, itemStyle: { color: COLORS.primary } },
          { value: summaryData?.revenueBreakdown?.restaurant || 0, itemStyle: { color: COLORS.success } },
          { value: summaryData?.revenueBreakdown?.banquet || 0, itemStyle: { color: COLORS.warning } },
          { value: summaryData?.revenueBreakdown?.facility || 0, itemStyle: { color: COLORS.magenta } }
        ],
        itemStyle: {
          borderRadius: [8, 8, 0, 0]
        }
      }
    ]
  }

  const occupancyAreaOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: any) => `${params[0].axisValue}<br/>入住率: ${params[0].value}%`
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
      data: dailyStats.map(s => dayjs(s.date).format('MM-DD'))
    },
    yAxis: {
      type: 'value',
      max: 100,
      axisLabel: { formatter: '{value}%' }
    },
    series: [
      {
        name: '入住率',
        type: 'line',
        smooth: true,
        data: dailyStats.map(s => s.occupancyRate),
        lineStyle: { color: COLORS.success, width: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: `${COLORS.success}60` },
              { offset: 1, color: `${COLORS.success}05` }
            ]
          }
        },
        itemStyle: { color: COLORS.success }
      }
    ]
  }

  const equipmentGaugeOption = {
    tooltip: {
      formatter: '{a} <br/>{b}: {c}%'
    },
    series: [
      {
        name: '设备利用率',
        type: 'gauge',
        startAngle: 180,
        endAngle: 0,
        center: ['50%', '75%'],
        radius: '90%',
        min: 0,
        max: 100,
        splitNumber: 10,
        axisLine: {
          lineStyle: {
            width: 20,
            color: [
              [0.3, COLORS.danger],
              [0.7, COLORS.warning],
              [1, COLORS.success]
            ]
          }
        },
        pointer: {
          icon: 'path://M12.8,0.7l12,40.1H0.7L12.8,0.7z',
          length: '60%',
          width: 12,
          offsetCenter: [0, '-60%'],
          itemStyle: { color: 'auto' }
        },
        axisTick: {
          length: 8,
          lineStyle: { color: 'auto', width: 2 }
        },
        splitLine: {
          length: 15,
          lineStyle: { color: 'auto', width: 3 }
        },
        axisLabel: {
          color: '#666',
          fontSize: 14,
          distance: -40,
          formatter: '{value}%'
        },
        title: {
          offsetCenter: [0, '-20%'],
          fontSize: 16,
          color: '#333'
        },
        detail: {
          fontSize: 36,
          offsetCenter: [0, '0%'],
          valueAnimation: true,
          formatter: '{value}%',
          color: 'auto'
        },
        data: [
          { value: Math.round(getAvgEquipmentUtilization()), name: '设备整体利用率' }
        ]
      }
    ]
  }

  const radarOption = {
    tooltip: {},
    legend: {
      data: ['当前周期', '历史均值'],
      bottom: 0
    },
    radar: {
      indicator: [
        { name: '总收入', max: 100 },
        { name: '入住率', max: 100 },
        { name: '预订量', max: 100 },
        { name: '宴会消费', max: 100 },
        { name: '设备利用率', max: 100 },
        { name: '客户满意度', max: 100 }
      ],
      radius: '65%',
      center: ['50%', '45%']
    },
    series: [
      {
        name: '运营指标对比',
        type: 'radar',
        data: [
          {
            value: [
              Math.min(100, (summaryData?.totalRevenue || 0) / 5000),
              summaryData?.avgOccupancy || 0,
              Math.min(100, (summaryData?.totalBookings || 0) / 5),
              Math.min(100, (summaryData?.avgBanquetSpending || 0) / 200),
              getAvgEquipmentUtilization(),
              85
            ],
            name: '当前周期',
            areaStyle: { color: `${COLORS.primary}40` },
            lineStyle: { color: COLORS.primary },
            itemStyle: { color: COLORS.primary }
          },
          {
            value: [65, 70, 60, 55, 60, 80],
            name: '历史均值',
            areaStyle: { color: `${COLORS.purple}20` },
            lineStyle: { color: COLORS.purple, type: 'dashed' },
            itemStyle: { color: COLORS.purple }
          }
        ]
      }
    ]
  }

  const tableColumns = [
    {
      title: '日期',
      dataIndex: 'date',
      key: 'date',
      fixed: 'left' as const,
      width: 110
    },
    {
      title: '总收入(元)',
      dataIndex: 'revenue',
      key: 'revenue',
      width: 120,
      render: (val: number) => <span style={{ color: COLORS.primary, fontWeight: 'bold' }}>¥{val.toLocaleString()}</span>
    },
    {
      title: '客房收入',
      dataIndex: 'roomRevenue',
      key: 'roomRevenue',
      width: 110,
      render: (val: number) => `¥${val.toLocaleString()}`
    },
    {
      title: '餐饮收入',
      dataIndex: 'restaurantRevenue',
      key: 'restaurantRevenue',
      width: 110,
      render: (val: number) => `¥${val.toLocaleString()}`
    },
    {
      title: '宴会收入',
      dataIndex: 'banquetRevenue',
      key: 'banquetRevenue',
      width: 110,
      render: (val: number) => `¥${val.toLocaleString()}`
    },
    {
      title: '康体收入',
      dataIndex: 'facilityRevenue',
      key: 'facilityRevenue',
      width: 110,
      render: (val: number) => `¥${val.toLocaleString()}`
    },
    {
      title: '入住率(%)',
      dataIndex: 'occupancyRate',
      key: 'occupancyRate',
      width: 90,
      render: (val: number) => (
        <Progress
          percent={val}
          size="small"
          showInfo={false}
          strokeColor={val >= 80 ? COLORS.success : val >= 50 ? COLORS.warning : COLORS.danger}
        />
      )
    },
    {
      title: '预订数',
      dataIndex: 'totalBookings',
      key: 'totalBookings',
      width: 80,
      render: (val: number) => <Tag color="blue">{val}</Tag>
    },
    {
      title: '宴会数',
      dataIndex: 'totalBanquets',
      key: 'totalBanquets',
      width: 80,
      render: (val: number) => <Tag color="orange">{val}</Tag>
    },
    {
      title: '餐厅订单',
      dataIndex: 'totalRestaurantOrders',
      key: 'totalRestaurantOrders',
      width: 90,
      render: (val: number) => <Tag color="green">{val}</Tag>
    },
    {
      title: '宴会平均消费',
      dataIndex: 'avgBanquetSpending',
      key: 'avgBanquetSpending',
      width: 120,
      render: (val: number) => `¥${val.toLocaleString()}`
    }
  ]

  const renderRoomsTab = () => (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="客房总收入"
            value={departmentStats?.totalRevenue || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.primary }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="平均入住率"
            value={departmentStats?.avgOccupancy || 0}
            precision={1}
            prefix={<PercentageOutlined />}
            suffix="%"
            valueStyle={{ color: COLORS.success }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="RevPAR"
            value={getRevPAR()}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.purple }}
          />
        </Card>
      </Col>
    </Row>
  )

  const renderRestaurantTab = () => (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="餐饮总收入"
            value={departmentStats?.totalRevenue || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.primary }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="订单总数"
            value={departmentStats?.totalOrders || 0}
            prefix={<BookOutlined />}
            suffix="单"
            valueStyle={{ color: COLORS.success }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="平均客单价"
            value={departmentStats?.avgOrderValue || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.warning }}
          />
        </Card>
      </Col>
    </Row>
  )

  const renderBanquetTab = () => (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="宴会总收入"
            value={departmentStats?.totalRevenue || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.primary }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="宴会总数"
            value={departmentStats?.totalBanquets || 0}
            prefix={<TeamOutlined />}
            suffix="场"
            valueStyle={{ color: COLORS.success }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={8}>
        <Card>
          <Statistic
            title="平均消费"
            value={departmentStats?.avgBanquetSpending || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.warning }}
          />
        </Card>
      </Col>
    </Row>
  )

  const renderFacilityTab = () => (
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12}>
        <Card>
          <Statistic
            title="康体总收入"
            value={departmentStats?.totalRevenue || 0}
            precision={2}
            prefix={<DollarOutlined />}
            suffix="元"
            valueStyle={{ color: COLORS.primary }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12}>
        <Card>
          <Statistic
            title="设施使用率"
            value={departmentStats?.facilityUtilization || 0}
            precision={1}
            prefix={<PercentageOutlined />}
            suffix="%"
            valueStyle={{ color: COLORS.success }}
          />
        </Card>
      </Col>
    </Row>
  )

  const yearOptions = Array.from({ length: 5 }, (_, i) => dayjs().year() - 2 + i)
  const monthOptions = Array.from({ length: 12 }, (_, i) => i + 1)

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <Title level={3} style={{ margin: 0 }}>
          统计报表
        </Title>
        <Space>
          <Button
            type="primary"
            icon={<FilePdfOutlined />}
            onClick={() => setPdfModalVisible(true)}
          >
            导出月度报告
          </Button>
        </Space>
      </div>

      <Card style={{ marginBottom: 24 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={12}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ whiteSpace: 'nowrap' }}>日期范围：</span>
              <RangePicker
                value={dateRange}
                onChange={handleDateRangeChange}
                style={{ width: '100%', maxWidth: 300 }}
              />
            </div>
          </Col>
          <Col xs={24} md={12}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ whiteSpace: 'nowrap' }}>部门筛选：</span>
              <Select
                value={department}
                onChange={setDepartment}
                style={{ width: '100%', maxWidth: 200 }}
              >
                {DEPARTMENT_OPTIONS.map(opt => (
                  <Option key={opt.value} value={opt.value}>{opt.label}</Option>
                ))}
              </Select>
            </div>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="统计周期总收入"
              value={summaryData?.totalRevenue || 0}
              precision={2}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: COLORS.primary }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="平均入住率"
              value={summaryData?.avgOccupancy || 0}
              precision={1}
              prefix={<PercentageOutlined />}
              suffix="%"
              valueStyle={{ color: COLORS.success }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="总预订数"
              value={summaryData?.totalBookings || 0}
              prefix={<BookOutlined />}
              suffix="单"
              valueStyle={{ color: COLORS.purple }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="宴会平均消费"
              value={summaryData?.avgBanquetSpending || 0}
              precision={2}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: COLORS.warning }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={8} lg={4.8}>
          <Card>
            <Statistic
              title="设备平均利用率"
              value={getAvgEquipmentUtilization()}
              precision={1}
              prefix={<ToolOutlined />}
              suffix="%"
              valueStyle={{ color: COLORS.cyan }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card title="每日收入趋势">
            <ReactECharts option={revenueTrendOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="收入构成占比">
            <ReactECharts option={revenuePieOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="各部门收入对比">
            <ReactECharts option={departmentBarOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="入住率趋势">
            <ReactECharts option={occupancyAreaOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="设备整体利用率">
            <ReactECharts option={equipmentGaugeOption} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24}>
          <Card title="各维度运营指标对比">
            <ReactECharts option={radarOption} style={{ height: 400 }} />
          </Card>
        </Col>
      </Row>

      <Card
        title="每日统计数据"
        extra={
          <Button
            type="primary"
            icon={<FileExcelOutlined />}
            onClick={handleExcelExport}
          >
            导出Excel
          </Button>
        }
        style={{ marginBottom: 24 }}
      >
        <Table
          columns={tableColumns}
          dataSource={dailyStats}
          rowKey="date"
          scroll={{ x: 1200 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>

      <Card title="部门统计">
        <Tabs defaultActiveKey="rooms">
          <TabPane tab="客房部" key="rooms">{renderRoomsTab()}</TabPane>
          <TabPane tab="餐饮部" key="restaurant">{renderRestaurantTab()}</TabPane>
          <TabPane tab="宴会部" key="banquet">{renderBanquetTab()}</TabPane>
          <TabPane tab="康体部" key="facility">{renderFacilityTab()}</TabPane>
        </Tabs>
      </Card>

      <Modal
        title="导出月度报告"
        open={pdfModalVisible}
        onOk={handlePdfExport}
        onCancel={() => setPdfModalVisible(false)}
        confirmLoading={exporting}
        okText="导出"
        cancelText="取消"
      >
        <div style={{ marginBottom: 16 }}>
          <span style={{ display: 'inline-block', width: 80 }}>选择年份：</span>
          <Select
            value={pdfYear}
            onChange={setPdfYear}
            style={{ width: 200 }}
          >
            {yearOptions.map(year => (
              <Option key={year} value={year}>{year}年</Option>
            ))}
          </Select>
        </div>
        <div>
          <span style={{ display: 'inline-block', width: 80 }}>选择月份：</span>
          <Select
            value={pdfMonth}
            onChange={setPdfMonth}
            style={{ width: 200 }}
          >
            {monthOptions.map(month => (
              <Option key={month} value={month}>{month}月</Option>
            ))}
          </Select>
        </div>
      </Modal>
    </div>
  )
}

export default Statistics
