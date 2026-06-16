import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Radio, Card, Tag, List, Switch, Button, Tooltip, Modal,
  Row, Col, Statistic, Typography, Space, Empty
} from 'antd'
import {
  ReloadOutlined,
  UserOutlined,
  DollarOutlined,
  FireOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  ClockCircleOutlined
} from '@ant-design/icons'
import { statisticsService } from '@/services/statisticsService'
import type { HeatMapData, FloorZone } from '@/types'
import dayjs from 'dayjs'

const { Title, Text } = Typography

type DisplayMode = 'occupancy' | 'revenue'

const HEAT_COLORS = [
  { min: 0, max: 20, color: '#52c41a', label: '0-20%' },
  { min: 20, max: 40, color: '#95de64', label: '20-40%' },
  { min: 40, max: 60, color: '#faad14', label: '40-60%' },
  { min: 60, max: 80, color: '#fa8c16', label: '60-80%' },
  { min: 80, max: 100, color: '#f5222d', label: '80-100%' }
]

const getHeatColor = (level: number): string => {
  for (const range of HEAT_COLORS) {
    if (level >= range.min && level < range.max) {
      return range.color
    }
  }
  return level >= 100 ? '#f5222d' : '#52c41a'
}

const getTextColor = (bgColor: string): string => {
  const darkColors = ['#fa8c16', '#f5222d']
  return darkColors.includes(bgColor) ? '#fff' : '#000'
}

interface HeatMapCanvasProps {
  zones: FloorZone[]
  heatData: HeatMapData[]
  mode: DisplayMode
  onZoneClick: (zone: FloorZone, data: HeatMapData | undefined) => void
}

const HeatMapCanvas = ({ zones, heatData, mode, onZoneClick }: HeatMapCanvasProps) => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [hoveredZone, setHoveredZone] = useState<string | null>(null)

  const getZoneData = (zoneId: string) => {
    return heatData.find(d => d.zoneId === zoneId)
  }

  const getHeatLevel = (zone: FloorZone, data?: HeatMapData): number => {
    if (!data) return 0
    if (mode === 'occupancy') {
      return data.heatLevel
    } else {
      const maxRevenue = Math.max(...heatData.map(d => d.revenue), 1)
      return Math.min(100, (data.revenue / maxRevenue) * 100)
    }
  }

  const getDisplayValue = (zone: FloorZone, data?: HeatMapData): string => {
    if (!data) return '-'
    if (mode === 'occupancy') {
      return `${data.occupancy}/${data.maxOccupancy}`
    } else {
      return `¥${data.revenue.toLocaleString()}`
    }
  }

  return (
    <div
      ref={canvasRef}
      style={{
        position: 'relative',
        width: '100%',
        height: 500,
        background: '#fafafa',
        border: '1px solid #d9d9d9',
        borderRadius: 8,
        overflow: 'hidden'
      }}
    >
      {zones.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
          <Empty description="该楼层暂无区域定义" />
        </div>
      ) : (
        zones.map(zone => {
          const data = getZoneData(zone.id)
          const heatLevel = getHeatLevel(zone, data)
          const bgColor = getHeatColor(heatLevel)
          const textColor = getTextColor(bgColor)
          const isHovered = hoveredZone === zone.id

          return (
            <Tooltip
              key={zone.id}
              title={
                <div>
                  <div style={{ fontWeight: 'bold', marginBottom: 8 }}>{zone.name}</div>
                  <div>区域类型: {zone.type}</div>
                  <div>当前人数: {data?.occupancy || 0} / {data?.maxOccupancy || 0}</div>
                  <div>收入: ¥{(data?.revenue || 0).toLocaleString()}</div>
                  <div>热度等级: {heatLevel.toFixed(1)}%</div>
                </div>
              }
              placement="top"
            >
              <div
                onClick={() => onZoneClick(zone, data)}
                onMouseEnter={() => setHoveredZone(zone.id)}
                onMouseLeave={() => setHoveredZone(null)}
                style={{
                  position: 'absolute',
                  left: zone.x,
                  top: zone.y,
                  width: zone.width,
                  height: zone.height,
                  background: bgColor,
                  borderRadius: 8,
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  transform: isHovered ? 'scale(1.02)' : 'scale(1)',
                  boxShadow: isHovered ? '0 4px 12px rgba(0,0,0,0.15)' : '0 2px 8px rgba(0,0,0,0.1)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 8,
                  color: textColor,
                  border: isHovered ? `2px solid ${textColor}` : '2px solid transparent'
                }}
              >
                <div
                  style={{
                    fontWeight: 'bold',
                    fontSize: 14,
                    textAlign: 'center',
                    marginBottom: 4,
                    wordBreak: 'break-all',
                    textShadow: isHovered ? 'none' : '0 1px 2px rgba(0,0,0,0.1)'
                  }}
                >
                  {zone.name}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    opacity: 0.9,
                    textAlign: 'center'
                  }}
                >
                  {getDisplayValue(zone, data)}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    top: 4,
                    right: 8,
                    fontSize: 10,
                    background: 'rgba(255,255,255,0.3)',
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontWeight: 'bold'
                  }}
                >
                  {heatLevel.toFixed(0)}%
                </div>
              </div>
            </Tooltip>
          )
        })
      )}
    </div>
  )
}

const HeatMap = () => {
  const [currentFloor, setCurrentFloor] = useState<number>(1)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('occupancy')
  const [heatData, setHeatData] = useState<HeatMapData[]>([])
  const [allZones, setAllZones] = useState<FloorZone[]>([])
  const [autoRefresh, setAutoRefresh] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(false)
  const [detailModal, setDetailModal] = useState<{
    visible: boolean
    zone: FloorZone | null
    data: HeatMapData | undefined
  }>({ visible: false, zone: null, data: undefined })
  const [lastUpdateTime, setLastUpdateTime] = useState<string>('')

  const floors = [1, 2, 3, 4, 5, 6, 7, 8, 9]

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const data = statisticsService.getHeatMapData(currentFloor)
      const zones = statisticsService.getFloorZones()
      setHeatData(data)
      setAllZones(zones)
      setLastUpdateTime(dayjs().format('HH:mm:ss'))
    } catch (error) {
      console.error('Failed to load heat map data:', error)
    } finally {
      setLoading(false)
    }
  }, [currentFloor])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null
    if (autoRefresh) {
      interval = setInterval(() => {
        loadData()
      }, 30000)
    }
    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [autoRefresh, loadData])

  const currentFloorZones = allZones.filter(z => z.floor === currentFloor)

  const totalOccupancy = heatData.reduce((sum, d) => sum + d.occupancy, 0)
  const totalRevenue = heatData.reduce((sum, d) => sum + d.revenue, 0)
  const avgHeatLevel = heatData.length > 0
    ? heatData.reduce((sum, d) => sum + d.heatLevel, 0) / heatData.length
    : 0

  const sortedZones = [...heatData].sort((a, b) => {
    if (displayMode === 'occupancy') {
      return b.heatLevel - a.heatLevel
    } else {
      return b.revenue - a.revenue
    }
  })

  const hotZones = heatData.filter(d => d.heatLevel > 80)

  const handleZoneClick = (zone: FloorZone, data: HeatMapData | undefined) => {
    setDetailModal({ visible: true, zone, data })
  }

  const getRankTagColor = (index: number) => {
    if (index === 0) return 'red'
    if (index === 1) return 'orange'
    if (index === 2) return 'gold'
    return 'default'
  }

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            <FireOutlined style={{ color: '#f5222d', marginRight: 8 }} />
            酒店热力分布
          </Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            最后更新: {lastUpdateTime || '-'}
          </Text>
        </div>
        <Space>
          <Space>
            <Text type="secondary">自动刷新</Text>
            <Switch
              checked={autoRefresh}
              onChange={setAutoRefresh}
              checkedChildren="开"
              unCheckedChildren="关"
            />
          </Space>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={loadData}
            loading={loading}
          >
            实时更新
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={18}>
          <Card
            title={
              <Space wrap>
                <Space>
                  <Text strong>楼层选择:</Text>
                  <Radio.Group
                    value={currentFloor}
                    onChange={e => setCurrentFloor(e.target.value)}
                    size="small"
                  >
                    {floors.map(floor => (
                      <Radio.Button key={floor} value={floor}>
                        {floor}F
                      </Radio.Button>
                    ))}
                  </Radio.Group>
                </Space>
                <Space>
                  <Text strong>显示模式:</Text>
                  <Radio.Group
                    value={displayMode}
                    onChange={e => setDisplayMode(e.target.value)}
                    size="small"
                    buttonStyle="solid"
                  >
                    <Radio.Button value="occupancy">
                      <UserOutlined /> 人员热度
                    </Radio.Button>
                    <Radio.Button value="revenue">
                      <DollarOutlined /> 收入热度
                    </Radio.Button>
                  </Radio.Group>
                </Space>
              </Space>
            }
            loading={loading}
          >
            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                <InfoCircleOutlined /> 图例:
              </Text>
              {HEAT_COLORS.map((item, index) => (
                <Space key={index} size={4}>
                  <span
                    style={{
                      width: 20,
                      height: 16,
                      background: item.color,
                      borderRadius: 2,
                      display: 'inline-block'
                    }}
                  />
                  <Text style={{ fontSize: 12 }}>{item.label}</Text>
                </Space>
              ))}
            </div>

            <HeatMapCanvas
              zones={currentFloorZones}
              heatData={heatData}
              mode={displayMode}
              onZoneClick={handleZoneClick}
            />
          </Card>
        </Col>

        <Col xs={24} lg={6}>
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Card title={`${currentFloor}楼 统计数据`}>
              <Row gutter={[8, 16]}>
                <Col span={12}>
                  <Statistic
                    title="总人数"
                    value={totalOccupancy}
                    prefix={<UserOutlined />}
                    valueStyle={{ color: '#1890ff', fontSize: 18 }}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="总收入"
                    value={totalRevenue}
                    precision={2}
                    prefix={<DollarOutlined />}
                    suffix="元"
                    valueStyle={{ color: '#52c41a', fontSize: 18 }}
                  />
                </Col>
              </Row>
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
                <Statistic
                  title="平均热度"
                  value={avgHeatLevel}
                  precision={1}
                  suffix="%"
                  prefix={<FireOutlined />}
                  valueStyle={{ color: avgHeatLevel > 80 ? '#f5222d' : avgHeatLevel > 60 ? '#fa8c16' : '#faad14', fontSize: 18 }}
                />
              </div>
            </Card>

            <Card
              title={
                <Space>
                  <WarningOutlined style={{ color: '#f5222d' }} />
                  热点预警
                  {hotZones.length > 0 && (
                    <Tag color="red" style={{ marginLeft: 8 }}>
                      {hotZones.length}
                    </Tag>
                  )}
                </Space>
              }
            >
              {hotZones.length === 0 ? (
                <Empty description="暂无热点预警" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <List
                  size="small"
                  dataSource={hotZones}
                  renderItem={item => {
                    const zone = allZones.find(z => z.id === item.zoneId)
                    return (
                      <List.Item key={item.zoneId}>
                        <List.Item.Meta
                          avatar={<WarningOutlined style={{ color: '#f5222d' }} />}
                          title={
                            <Space>
                              <Text strong>{zone?.name || item.zoneName}</Text>
                              <Tag color="red">热度 {item.heatLevel}%</Tag>
                            </Space>
                          }
                          description={
                            <div>
                              <div>
                                <ClockCircleOutlined style={{ marginRight: 4 }} />
                                {dayjs().format('HH:mm:ss')}
                              </div>
                              <div style={{ color: '#f5222d', fontSize: 12, marginTop: 4 }}>
                                ⚠️ 人员密度过高，请注意疏导
                              </div>
                            </div>
                          }
                        />
                      </List.Item>
                    )
                  }}
                />
              )}
            </Card>

            <Card
              title={
                <Space>
                  <FireOutlined style={{ color: '#fa8c16' }} />
                  区域热度排名
                </Space>
              }
            >
              {sortedZones.length === 0 ? (
                <Empty description="暂无数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <List
                  size="small"
                  dataSource={sortedZones.slice(0, 6)}
                  renderItem={(item, index) => {
                    const zone = allZones.find(z => z.id === item.zoneId)
                    return (
                      <List.Item key={item.zoneId}>
                        <List.Item.Meta
                          avatar={
                            <Tag color={getRankTagColor(index)} style={{ width: 28, textAlign: 'center' }}>
                              {index + 1}
                            </Tag>
                          }
                          title={zone?.name || item.zoneName}
                          description={
                            <Space size={8}>
                              <span style={{ color: getHeatColor(item.heatLevel) }}>
                                {displayMode === 'occupancy'
                                  ? `${item.occupancy}/${item.maxOccupancy}人`
                                  : `¥${item.revenue.toLocaleString()}`
                                }
                              </span>
                              <Tag color={item.heatLevel > 80 ? 'red' : item.heatLevel > 60 ? 'orange' : 'green'}>
                                {item.heatLevel}%
                              </Tag>
                            </Space>
                          }
                        />
                      </List.Item>
                    )
                  }}
                />
              )}
            </Card>
          </Space>
        </Col>
      </Row>

      <Modal
        title={
          <Space>
            <InfoCircleOutlined />
            {detailModal.zone?.name} - 详细信息
          </Space>
        }
        open={detailModal.visible}
        onCancel={() => setDetailModal({ visible: false, zone: null, data: undefined })}
        footer={[
          <Button
            key="close"
            onClick={() => setDetailModal({ visible: false, zone: null, data: undefined })}
          >
            关闭
          </Button>
        ]}
        width={500}
      >
        {detailModal.zone && detailModal.data && (
          <div style={{ padding: 16 }}>
            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Card size="small">
                  <Statistic
                    title="当前人数"
                    value={detailModal.data.occupancy}
                    suffix={`/ ${detailModal.data.maxOccupancy}`}
                    prefix={<UserOutlined />}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small">
                  <Statistic
                    title="当前收入"
                    value={detailModal.data.revenue}
                    precision={2}
                    prefix={<DollarOutlined />}
                    suffix="元"
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Card>
              </Col>
            </Row>

            <Card size="small" style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text strong>热度等级</Text>
                <Tag color={detailModal.data.heatLevel > 80 ? 'red' : detailModal.data.heatLevel > 60 ? 'orange' : 'green'}>
                  {detailModal.data.heatLevel}%
                </Tag>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 16,
                  background: 'linear-gradient(to right, #52c41a, #95de64, #faad14, #fa8c16, #f5222d)',
                  borderRadius: 8,
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: `${detailModal.data.heatLevel}%`,
                    top: -4,
                    width: 0,
                    height: 0,
                    borderLeft: '6px solid transparent',
                    borderRight: '6px solid transparent',
                    borderTop: '10px solid #000',
                    transform: 'translateX(-50%)'
                  }}
                />
              </div>
            </Card>

            <Card size="small" style={{ marginTop: 16 }} title="区域信息">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">区域ID:</Text>
                  <Text>{detailModal.zone.id}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">区域类型:</Text>
                  <Tag>{detailModal.zone.type}</Tag>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">所在楼层:</Text>
                  <Text>{detailModal.zone.floor}F</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">位置坐标:</Text>
                  <Text>({detailModal.zone.x}, {detailModal.zone.y})</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">区域尺寸:</Text>
                  <Text>{detailModal.zone.width} x {detailModal.zone.height}</Text>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">人员密度:</Text>
                  <Text strong style={{ color: getHeatColor(detailModal.data.heatLevel) }}>
                    {(detailModal.data.occupancy / Math.max(detailModal.data.maxOccupancy, 1) * 100).toFixed(1)}%
                  </Text>
                </div>
              </div>
            </Card>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default HeatMap
