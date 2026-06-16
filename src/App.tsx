import { useEffect, useState } from 'react'
import { Layout, Menu, Button, Badge, Avatar, Dropdown, Typography } from 'antd'
import {
  DashboardOutlined,
  HomeOutlined,
  ForkOutlined,
  TeamOutlined,
  ScheduleOutlined,
  CheckCircleOutlined,
  ToolOutlined,
  BarChartOutlined,
  FireOutlined,
  BellOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined
} from '@ant-design/icons'
import { useSelector, useDispatch } from 'react-redux'
import type { RootState, AppDispatch } from '@/store'
import { setCurrentUser, setAlerts, setActiveModule } from '@/store'
import { getCurrentUser } from '@/data/initialize'
import { alertService } from '@/services/alertService'
import Dashboard from '@/pages/Dashboard'
import Rooms from '@/pages/Rooms'
import Bookings from '@/pages/Bookings'
import Restaurants from '@/pages/Restaurants'
import Banquets from '@/pages/Banquets'
import Facilities from '@/pages/Facilities'
import Scheduling from '@/pages/Scheduling'
import Approvals from '@/pages/Approvals'
import Maintenance from '@/pages/Maintenance'
import Statistics from '@/pages/Statistics'
import HeatMap from '@/pages/HeatMap'
import AlertsPanel from '@/components/AlertsPanel'
import type { MenuProps } from 'antd'

const { Header, Sider, Content } = Layout
const { Title } = Typography

type MenuItem = Required<MenuProps>['items'][number]

function App() {
  const dispatch = useDispatch<AppDispatch>()
  const { currentUser, alerts, activeModule } = useSelector((state: RootState) => state.app)
  const [collapsed, setCollapsed] = useState(false)
  const [alertsPanelOpen, setAlertsPanelOpen] = useState(false)

  useEffect(() => {
    const user = getCurrentUser()
    dispatch(setCurrentUser(user))

    const initialAlerts = alertService.getUnreadAlerts()
    dispatch(setAlerts(initialAlerts))

    alertService.runAllChecks()

    const interval = setInterval(() => {
      alertService.runAllChecks()
      const newAlerts = alertService.getUnreadAlerts()
      dispatch(setAlerts(newAlerts))
    }, 60000)

    return () => clearInterval(interval)
  }, [dispatch])

  const menuItems: MenuItem[] = [
    {
      key: 'dashboard',
      icon: <DashboardOutlined />,
      label: '运营总览',
      onClick: () => dispatch(setActiveModule('dashboard'))
    },
    {
      key: 'rooms',
      icon: <HomeOutlined />,
      label: '客房管理',
      onClick: () => dispatch(setActiveModule('rooms'))
    },
    {
      key: 'bookings',
      icon: <ScheduleOutlined />,
      label: '预订管理',
      onClick: () => dispatch(setActiveModule('bookings'))
    },
    {
      key: 'restaurants',
      icon: <ForkOutlined />,
      label: '餐饮订单',
      onClick: () => dispatch(setActiveModule('restaurants'))
    },
    {
      key: 'banquets',
      icon: <TeamOutlined />,
      label: '会议宴会',
      onClick: () => dispatch(setActiveModule('banquets'))
    },
    {
      key: 'facilities',
      icon: <FireOutlined />,
      label: '康体设施',
      onClick: () => dispatch(setActiveModule('facilities'))
    },
    {
      key: 'scheduling',
      icon: <ScheduleOutlined />,
      label: '智能排程',
      onClick: () => dispatch(setActiveModule('scheduling'))
    },
    {
      key: 'approvals',
      icon: <CheckCircleOutlined />,
      label: '审批中心',
      onClick: () => dispatch(setActiveModule('approvals'))
    },
    {
      key: 'maintenance',
      icon: <ToolOutlined />,
      label: '设备维保',
      onClick: () => dispatch(setActiveModule('maintenance'))
    },
    {
      key: 'statistics',
      icon: <BarChartOutlined />,
      label: '统计报表',
      onClick: () => dispatch(setActiveModule('statistics'))
    },
    {
      key: 'heatmap',
      icon: <FireOutlined />,
      label: '热力分布',
      onClick: () => dispatch(setActiveModule('heatmap'))
    }
  ]

  const userMenuItems: MenuItem[] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人信息'
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '系统设置'
    },
    {
      type: 'divider'
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录'
    }
  ]

  const unreadCount = alerts.filter(a => !a.isRead).length

  const renderContent = () => {
    switch (activeModule) {
      case 'dashboard': return <Dashboard />
      case 'rooms': return <Rooms />
      case 'bookings': return <Bookings />
      case 'restaurants': return <Restaurants />
      case 'banquets': return <Banquets />
      case 'facilities': return <Facilities />
      case 'scheduling': return <Scheduling />
      case 'approvals': return <Approvals />
      case 'maintenance': return <Maintenance />
      case 'statistics': return <Statistics />
      case 'heatmap': return <HeatMap />
      default: return <Dashboard />
    }
  }

  return (
    <Layout className="app-container">
      <Header style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '0 24px',
        height: 64
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <HomeOutlined style={{ fontSize: 28, color: '#fff' }} />
          <Title level={4} style={{ color: '#fff', margin: 0 }}>
            大型星级酒店综合运营与资源调度系统
          </Title>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Badge count={unreadCount} offset={[2, 2]}>
            <Button 
              type="text" 
              icon={<BellOutlined style={{ color: '#fff', fontSize: 18 }} />}
              onClick={() => setAlertsPanelOpen(true)}
            />
          </Badge>
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <Avatar size={36} icon={<UserOutlined />} />
              <div style={{ color: '#fff' }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{currentUser?.name || '用户'}</div>
                <div style={{ fontSize: 12, opacity: 0.8 }}>{currentUser?.department || ''}</div>
              </div>
            </div>
          </Dropdown>
        </div>
      </Header>
      <Layout>
        <Sider 
          width={220} 
          collapsible 
          collapsed={collapsed}
          onCollapse={setCollapsed}
          theme="dark"
        >
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeModule]}
            items={menuItems}
            style={{ height: '100%', borderRight: 0, paddingTop: 16 }}
          />
        </Sider>
        <Content className="main-content">
          {renderContent()}
        </Content>
      </Layout>
      <AlertsPanel 
        open={alertsPanelOpen} 
        onClose={() => setAlertsPanelOpen(false)} 
      />
    </Layout>
  )
}

export default App
