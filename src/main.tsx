import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { ConfigProvider, App as AntdApp } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import 'dayjs/locale/zh-cn'
import dayjs from 'dayjs'
import { store } from '@/store'
import { db } from '@/store/database'
import { initializeMockData } from '@/data/initialize'
import App from './App'
import './index.css'

dayjs.locale('zh-cn')

db.load()
const hasData = db.getAll('rooms').length > 0
const hasInvalidStats = hasData && db.getAll('dailyStatistics').some(s => !(s as any).id)
if (!hasData || hasInvalidStats) {
  console.log('Initializing mock data...')
  initializeMockData()
} else {
  console.log('Database loaded from localStorage')
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <ConfigProvider locale={zhCN} theme={{
        token: {
          colorPrimary: '#1890ff',
          borderRadius: 6,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
        },
        components: {
          Layout: {
            headerBg: '#001529',
            siderBg: '#001529'
          }
        }
      }}>
        <AntdApp>
          <App />
        </AntdApp>
      </ConfigProvider>
    </Provider>
  </React.StrictMode>
)
