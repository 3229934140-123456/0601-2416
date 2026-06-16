import { useState, useEffect, useMemo } from 'react'
import {
  Drawer,
  Tag,
  Button,
  List,
  Avatar,
  Badge,
  Tabs,
  Modal,
  Space,
  Empty,
  Tooltip,
  Radio,
  Typography,
  Divider
} from 'antd'
import {
  InfoCircleOutlined,
  WarningOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  BellOutlined,
  CheckOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  CloseCircleOutlined,
  ToolOutlined,
  HomeOutlined,
  ShoppingOutlined,
  TeamOutlined,
  ClockCircleOutlined
} from '@ant-design/icons'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { alertService } from '@/services/alertService'
import { db } from '@/store/database'
import type { Alert, AlertType } from '@/types'

dayjs.extend(relativeTime)

const { Title, Text, Paragraph } = Typography

interface AlertsPanelProps {
  open: boolean
  onClose: () => void
}

const severityColors: Record<string, string> = {
  info: '#1890ff',
  warning: '#faad14',
  error: '#ff4d4f',
  critical: '#f5222d'
}

const typeLabels: Record<AlertType, string> = {
  timeout: '超时',
  maintenance: '设备维保',
  inventory: '库存',
  overcapacity: '人员超载'
}

const typeIcons: Record<AlertType, React.ReactNode> = {
  timeout: <ClockCircleOutlined />,
  maintenance: <ToolOutlined />,
  inventory: <ShoppingOutlined />,
  overcapacity: <TeamOutlined />
}

const getSeverityIcon = (severity: string) => {
  const color = severityColors[severity] || severityColors.info
  switch (severity) {
    case 'critical':
      return <ExclamationCircleOutlined style={{ color, fontSize: 20 }} />
    case 'error':
      return <CloseCircleOutlined style={{ color, fontSize: 20 }} />
    case 'warning':
      return <WarningOutlined style={{ color, fontSize: 20 }} />
    default:
      return <InfoCircleOutlined style={{ color, fontSize: 20 }} />
  }
}

const getSeverityLabel = (severity: string) => {
  const labels: Record<string, string> = {
    info: '信息',
    warning: '警告',
    error: '错误',
    critical: '严重'
  }
  return labels[severity] || severity
}

const getRelativeTime = (dateString: string) => {
  return dayjs(dateString).fromNow()
}

const AlertsPanel = ({ open, onClose }: AlertsPanelProps) => {
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [activeType, setActiveType] = useState<string>('all')
  const [readStatus, setReadStatus] = useState<string>('all')
  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null)

  const loadAlerts = () => {
    const allAlerts = alertService.getAllAlerts()
    setAlerts(allAlerts)
  }

  useEffect(() => {
    if (open) {
      loadAlerts()
    }
  }, [open])

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      const typeMatch = activeType === 'all' || alert.type === activeType
      const readMatch =
        readStatus === 'all' ||
        (readStatus === 'unread' && !alert.isRead) ||
        (readStatus === 'read' && alert.isRead)
      return typeMatch && readMatch
    })
  }, [alerts, activeType, readStatus])

  const unreadCount = useMemo(() => {
    return alerts.filter(a => !a.isRead).length
  }, [alerts])

  const handleMarkAsRead = (alertId: string) => {
    alertService.markAsRead(alertId)
    loadAlerts()
  }

  const handleMarkAllAsRead = () => {
    alertService.markAllAsRead()
    loadAlerts()
  }

  const handleResolve = (alertId: string) => {
    alertService.resolveAlert(alertId)
    loadAlerts()
  }

  const handleViewDetail = (alert: Alert) => {
    if (!alert.isRead) {
      alertService.markAsRead(alert.id)
      loadAlerts()
    }
    setSelectedAlert(alert)
    setDetailModalOpen(true)
  }

  const getRelatedData = (alert: Alert) => {
    if (!alert.relatedId || !alert.relatedType) return null

    switch (alert.relatedType) {
      case 'cleaning_schedule':
        const schedule = db.getById('cleaningSchedules', alert.relatedId)
        if (schedule) {
          const room = db.getById('rooms', schedule.roomId)
          const employee = db.getById('employees', schedule.employeeId)
          return {
            title: '清洁任务信息',
            data: [
              { label: '房间号', value: room?.roomNumber || '-' },
              { label: '楼层', value: room?.floor || '-' },
              { label: '房间类型', value: room?.type || '-' },
              { label: '负责人', value: employee?.name || '-' },
              { label: '预计时长', value: `${schedule.estimatedDuration} 分钟` },
              { label: '优先级', value: schedule.priority },
              { label: '状态', value: schedule.status }
            ],
            actionText: '去客房清洁',
            actionIcon: <HomeOutlined />
          }
        }
        break
      case 'equipment':
        const equipment = db.getById('equipment', alert.relatedId)
        if (equipment) {
          return {
            title: '设备信息',
            data: [
              { label: '设备名称', value: equipment.name },
              { label: '设备类型', value: equipment.type },
              { label: '位置', value: equipment.location },
              { label: '状态', value: equipment.status },
              { label: '累计使用时长', value: `${equipment.totalUsageHours} 小时` },
              { label: '维保周期', value: `${equipment.maintenanceInterval} 小时` }
            ],
            actionText: '去设备维保',
            actionIcon: <ToolOutlined />
          }
        }
        break
      case 'spare_part':
        const part = db.getById('spareParts', alert.relatedId)
        if (part) {
          return {
            title: '库存信息',
            data: [
              { label: '备件名称', value: part.name },
              { label: 'SKU', value: part.sku },
              { label: '分类', value: part.category },
              { label: '当前库存', value: part.quantity },
              { label: '警戒线', value: part.reorderLevel },
              { label: '单价', value: `¥${part.unitPrice}` },
              { label: '供应商', value: part.supplier }
            ],
            actionText: '去库存管理',
            actionIcon: <ShoppingOutlined />
          }
        }
        break
      case 'facility':
        const facility = db.getById('fitnessFacilities', alert.relatedId)
        if (facility) {
          return {
            title: '设施信息',
            data: [
              { label: '设施名称', value: facility.name },
              { label: '类型', value: facility.type },
              { label: '位置', value: facility.location },
              { label: '容量', value: facility.capacity },
              { label: '当前人数', value: facility.currentOccupancy },
              { label: '状态', value: facility.status }
            ],
            actionText: '去康体设施',
            actionIcon: <TeamOutlined />
          }
        }
        break
      case 'banquet':
        const banquet = db.getById('banquetBookings', alert.relatedId)
        if (banquet) {
          const hall = db.getById('banquetHalls', banquet.hallId)
          return {
            title: '宴会信息',
            data: [
              { label: '客户名称', value: banquet.customerName },
              { label: '宴会厅', value: hall?.name || '-' },
              { label: '活动类型', value: banquet.eventType },
              { label: '预计人数', value: banquet.guestCount },
              { label: '开始时间', value: dayjs(banquet.startTime).format('YYYY-MM-DD HH:mm') },
              { label: '结束时间', value: dayjs(banquet.endTime).format('YYYY-MM-DD HH:mm') },
              { label: '状态', value: banquet.status }
            ],
            actionText: '去宴会管理',
            actionIcon: <TeamOutlined />
          }
        }
        break
    }
    return null
  }

  const getHandlingSuggestion = (alert: Alert) => {
    switch (alert.type) {
      case 'timeout':
        return [
          '立即联系负责人员了解进度',
          '评估是否需要增加人手支援',
          '检查是否有特殊情况导致延误',
          '更新预计完成时间并通知相关方'
        ]
      case 'maintenance':
        return [
          '立即创建设备维保工单',
          '安排工程团队进行检查',
          '准备所需的备件和工具',
          '评估设备停用对运营的影响'
        ]
      case 'inventory':
        return [
          '立即启动采购流程补充库存',
          '检查是否有替代物料可用',
          '通知使用部门合理安排',
          '优化库存预警阈值设置'
        ]
      case 'overcapacity':
        return [
          '安排工作人员进行人流疏导',
          '考虑临时增加服务人员',
          '评估是否需要实施限流措施',
          '检查安全出口和通道是否畅通'
        ]
      default:
        return ['请根据实际情况酌情处理']
    }
  }

  const tabItems = [
    { key: 'all', label: '全部' },
    { key: 'timeout', label: '超时', icon: typeIcons.timeout },
    { key: 'maintenance', label: '设备维保', icon: typeIcons.maintenance },
    { key: 'inventory', label: '库存', icon: typeIcons.inventory },
    { key: 'overcapacity', label: '人员超载', icon: typeIcons.overcapacity }
  ]

  const renderAlertItem = (alert: Alert) => {
    const severityColor = severityColors[alert.severity] || severityColors.info

    return (
      <List.Item
        key={alert.id}
        style={{
          padding: '16px 0',
          borderBottom: '1px solid #f0f0f0',
          background: alert.isRead ? 'transparent' : '#f0f7ff'
        }}
      >
        <List.Item.Meta
          avatar={
            <Avatar
              icon={getSeverityIcon(alert.severity)}
              style={{ background: `${severityColor}15`, verticalAlign: 'middle' }}
            />
          }
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              {!alert.isRead && (
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#1890ff',
                    display: 'inline-block'
                  }}
                />
              )}
              <Text strong style={{ fontSize: 14 }}>
                {alert.title}
              </Text>
              <Tag
                color={alert.severity === 'critical' ? 'red' : alert.severity === 'error' ? 'orange' : alert.severity === 'warning' ? 'gold' : 'blue'}
                style={{ fontSize: 12, padding: '0 6px', height: 20 }}
              >
                {getSeverityLabel(alert.severity)}
              </Tag>
              <Tag color="default" style={{ fontSize: 12, padding: '0 6px', height: 20 }}>
                {typeLabels[alert.type]}
              </Tag>
            </div>
          }
          description={
            <div>
              <Paragraph
                ellipsis={{ rows: 2 }}
                style={{ marginBottom: 8, color: '#595959' }}
              >
                {alert.message}
              </Paragraph>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <ClockCircleOutlined style={{ marginRight: 4 }} />
                  {getRelativeTime(alert.createdAt)}
                </Text>
                <Space size="small">
                  {!alert.isRead && (
                    <Tooltip title="标记已读">
                      <Button
                        type="text"
                        size="small"
                        icon={<CheckOutlined />}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleMarkAsRead(alert.id)
                        }}
                      />
                    </Tooltip>
                  )}
                  <Tooltip title="查看详情">
                    <Button
                      type="text"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleViewDetail(alert)
                      }}
                    />
                  </Tooltip>
                  {!alert.resolvedAt && (
                    <Tooltip title="处理">
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlayCircleOutlined />}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleResolve(alert.id)
                        }}
                      >
                        处理
                      </Button>
                    </Tooltip>
                  )}
                </Space>
              </div>
            </div>
          }
        />
      </List.Item>
    )
  }

  const renderDetailModal = () => {
    if (!selectedAlert) return null

    const relatedData = getRelatedData(selectedAlert)
    const suggestions = getHandlingSuggestion(selectedAlert)
    const severityColor = severityColors[selectedAlert.severity] || severityColors.info

    return (
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar
              icon={getSeverityIcon(selectedAlert.severity)}
              style={{ background: `${severityColor}15` }}
            />
            <div>
              <Title level={5} style={{ margin: 0 }}>
                {selectedAlert.title}
              </Title>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <Tag
                  color={selectedAlert.severity === 'critical' ? 'red' : selectedAlert.severity === 'error' ? 'orange' : selectedAlert.severity === 'warning' ? 'gold' : 'blue'}
                >
                  {getSeverityLabel(selectedAlert.severity)}
                </Tag>
                <Tag color="default">{typeLabels[selectedAlert.type]}</Tag>
                {selectedAlert.resolvedAt && <Tag color="green">已处理</Tag>}
              </div>
            </div>
          </div>
        }
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        width={600}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <Space>
              {!selectedAlert.isRead && (
                <Button
                  icon={<CheckOutlined />}
                  onClick={() => {
                    handleMarkAsRead(selectedAlert.id)
                    setSelectedAlert({ ...selectedAlert, isRead: true })
                  }}
                >
                  标记已读
                </Button>
              )}
              {!selectedAlert.resolvedAt && (
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  onClick={() => {
                    handleResolve(selectedAlert.id)
                    setSelectedAlert({ ...selectedAlert, resolvedAt: dayjs().toISOString(), isRead: true })
                  }}
                >
                  标记已处理
                </Button>
              )}
            </Space>
            <Space>
              {relatedData && (
                <Button type="primary" icon={relatedData.actionIcon}>
                  {relatedData.actionText}
                </Button>
              )}
              <Button onClick={() => setDetailModalOpen(false)}>关闭</Button>
            </Space>
          </div>
        }
      >
        <div style={{ marginBottom: 16 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            告警时间：{dayjs(selectedAlert.createdAt).format('YYYY-MM-DD HH:mm:ss')}
          </Text>
          {selectedAlert.resolvedAt && (
            <Text type="secondary" style={{ fontSize: 12, marginLeft: 16 }}>
              处理时间：{dayjs(selectedAlert.resolvedAt).format('YYYY-MM-DD HH:mm:ss')}
            </Text>
          )}
        </div>

        <Paragraph style={{ fontSize: 14, lineHeight: 1.8, marginBottom: 24 }}>
          {selectedAlert.message}
        </Paragraph>

        {relatedData && (
          <>
            <Divider orientation="left" style={{ margin: '16px 0' }}>
              <Text strong>{relatedData.title}</Text>
            </Divider>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px', marginBottom: 24 }}>
              {relatedData.data.map((item, index) => (
                <div key={index} style={{ display: 'flex', gap: 8 }}>
                  <Text type="secondary" style={{ minWidth: 80 }}>
                    {item.label}：
                  </Text>
                  <Text strong>{item.value}</Text>
                </div>
              ))}
            </div>
          </>
        )}

        <Divider orientation="left" style={{ margin: '16px 0' }}>
          <Text strong>处理建议</Text>
        </Divider>
        <List
          size="small"
          dataSource={suggestions}
          renderItem={(item, index) => (
            <List.Item>
              <span style={{ color: '#1890ff', marginRight: 8 }}>{index + 1}.</span>
              {item}
            </List.Item>
          )}
        />
      </Modal>
    )
  }

  return (
    <>
      <Drawer
        title={
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <BellOutlined style={{ fontSize: 20, color: '#1890ff' }} />
              <Title level={4} style={{ margin: 0 }}>
                告警中心
              </Title>
              <Badge count={unreadCount} showZero={false} size="small" />
            </div>
            <Space>
              {unreadCount > 0 && (
                <Button size="small" onClick={handleMarkAllAsRead}>
                  全部已读
                </Button>
              )}
              <Button
                type="text"
                icon={<CloseOutlined />}
                onClick={onClose}
                style={{ marginLeft: 8 }}
              />
            </Space>
          </div>
        }
        placement="right"
        onClose={onClose}
        open={open}
        width={520}
        destroyOnClose
        styles={{
          header: { borderBottom: '1px solid #f0f0f0', padding: '16px 24px' },
          body: { padding: 0 }
        }}
      >
        <div style={{ padding: '16px 24px', borderBottom: '1px solid #f0f0f0' }}>
          <Tabs
            items={tabItems}
            activeKey={activeType}
            onChange={setActiveType}
            size="small"
            style={{ marginBottom: 12 }}
          />
          <Radio.Group
            value={readStatus}
            onChange={(e) => setReadStatus(e.target.value)}
            size="small"
            buttonStyle="solid"
          >
            <Radio.Button value="all">全部</Radio.Button>
            <Radio.Button value="unread">未读</Radio.Button>
            <Radio.Button value="read">已读</Radio.Button>
          </Radio.Group>
        </div>

        <div style={{ padding: '0 24px', maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
          {filteredAlerts.length > 0 ? (
            <List
              dataSource={filteredAlerts}
              renderItem={renderAlertItem}
              style={{ padding: 0 }}
            />
          ) : (
            <div style={{ padding: '60px 0', textAlign: 'center' }}>
              <Empty description="暂无告警" />
            </div>
          )}
        </div>
      </Drawer>

      {renderDetailModal()}
    </>
  )
}

export default AlertsPanel
