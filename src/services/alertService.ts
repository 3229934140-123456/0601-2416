import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { Alert, AlertType } from '@/types'

export class AlertService {
  private listeners: ((alerts: Alert[]) => void)[] = []
  
  createAlert(
    type: AlertType,
    severity: Alert['severity'],
    title: string,
    message: string,
    relatedId?: string,
    relatedType?: string
  ): Alert {
    const alert = db.add('alerts', {
      type,
      severity,
      title,
      message,
      relatedId,
      relatedType,
      isRead: false,
      createdAt: dayjs().toISOString()
    }) as Alert
    
    this.notifyListeners()
    return alert
  }
  
  markAsRead(alertId: string): boolean {
    const result = db.update('alerts', alertId, { isRead: true })
    if (result) this.notifyListeners()
    return result
  }
  
  markAllAsRead(): number {
    const unread = db.find('alerts', a => !a.isRead)
    unread.forEach(a => db.update('alerts', a.id, { isRead: true }))
    this.notifyListeners()
    return unread.length
  }
  
  resolveAlert(alertId: string): boolean {
    const result = db.update('alerts', alertId, { 
      isRead: true, 
      resolvedAt: dayjs().toISOString() 
    })
    if (result) this.notifyListeners()
    return result
  }
  
  getUnreadAlerts(): Alert[] {
    return db.find('alerts', a => !a.isRead).sort((a, b) => 
      dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf()
    )
  }
  
  getAllAlerts(limit?: number): Alert[] {
    const alerts = db.getAll('alerts').sort((a, b) => 
      dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf()
    )
    return limit ? alerts.slice(0, limit) : alerts
  }
  
  checkCleaningTimeouts(): Alert[] {
    const now = dayjs()
    const alerts: Alert[] = []
    
    const inProgressCleaning = db.find('cleaningSchedules', c => 
      c.status === 'in_progress' && !!c.startedAt && !c.completedAt
    )
    
    for (const cleaning of inProgressCleaning) {
      const started = dayjs(cleaning.startedAt)
      const expectedEnd = started.add(cleaning.estimatedDuration, 'minute')
      
      if (now.isAfter(expectedEnd)) {
        const overdueMinutes = now.diff(expectedEnd, 'minute')
        
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === cleaning.id && 
          a.type === 'timeout' && 
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          const room = db.getById('rooms', cleaning.roomId)
          const employee = db.getById('employees', cleaning.employeeId)
          
          const severity: Alert['severity'] = overdueMinutes > 30 ? 'critical' : overdueMinutes > 15 ? 'error' : 'warning'
          
          alerts.push(this.createAlert(
            'timeout',
            severity,
            '客房清洁超时',
            `${room?.roomNumber || '未知'}号房清洁已超过预计时间${overdueMinutes}分钟，负责人：${employee?.name || '未知'}`,
            cleaning.id,
            'cleaning_schedule'
          ))
        }
      }
    }
    
    return alerts
  }
  
  checkBanquetTimeouts(): Alert[] {
    const now = dayjs()
    const alerts: Alert[] = []
    
    const activeBanquets = db.find('banquetBookings', b => 
      b.status === 'in_progress' || b.status === 'teardown'
    )
    
    for (const banquet of activeBanquets) {
      const endTime = dayjs(banquet.endTime)
      
      if (banquet.status === 'in_progress' && now.isAfter(endTime)) {
        const overdueMinutes = now.diff(endTime, 'minute')
        
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === banquet.id && 
          a.type === 'timeout' && 
          a.title.includes('宴会') &&
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          const hall = db.getById('banquetHalls', banquet.hallId)
          alerts.push(this.createAlert(
            'timeout',
            overdueMinutes > 60 ? 'critical' : 'warning',
            '宴会超时',
            `${hall?.name || '宴会厅'} - ${banquet.customerName}的活动已超时${overdueMinutes}分钟`,
            banquet.id,
            'banquet'
          ))
        }
      }
      
      if (banquet.status === 'teardown') {
        const teardownDeadline = endTime.add(1, 'hour')
        if (now.isAfter(teardownDeadline)) {
          const existingAlert = db.findOne('alerts', a => 
            a.relatedId === banquet.id && 
            a.type === 'timeout' && 
            a.title.includes('撤场') &&
            !a.resolvedAt
          )
          
          if (!existingAlert) {
            const hall = db.getById('banquetHalls', banquet.hallId)
            alerts.push(this.createAlert(
              'timeout',
              'critical',
              '宴会撤场超时',
              `${hall?.name || '宴会厅'}撤场超时，可能影响下一场宴会准备`,
              banquet.id,
              'banquet'
            ))
          }
        }
      }
    }
    
    return alerts
  }
  
  checkFacilityOvercapacity(): Alert[] {
    const alerts: Alert[] = []
    
    const facilities = db.getAll('fitnessFacilities')
    for (const facility of facilities) {
      if (facility.status !== 'available') continue
      
      const occupancyRate = facility.currentOccupancy / facility.capacity
      
      if (occupancyRate >= 0.9) {
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === facility.id && 
          a.type === 'overcapacity' && 
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          alerts.push(this.createAlert(
            'overcapacity',
            'warning',
            '康体设施接近满员',
            `${facility.name}当前人数已达容量的${Math.round(occupancyRate * 100)}%`,
            facility.id,
            'facility'
          ))
        }
      }
    }
    
    return alerts
  }
  
  checkMaintenanceDue(): Alert[] {
    const now = dayjs()
    const alerts: Alert[] = []
    
    const equipment = db.getAll('equipment')
    for (const equip of equipment) {
      const hoursSinceMaintenance = equip.lastMaintenanceDate 
        ? now.diff(dayjs(equip.lastMaintenanceDate), 'hour')
        : equip.totalUsageHours
      
      if (hoursSinceMaintenance >= equip.maintenanceInterval * 1.5) {
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === equip.id && 
          a.type === 'maintenance' && 
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          const overdueDays = Math.floor((hoursSinceMaintenance - equip.maintenanceInterval) / 24)
          alerts.push(this.createAlert(
            'maintenance',
            overdueDays > 7 ? 'critical' : 'error',
            '设备维保逾期',
            `${equip.name}已超过维保周期${overdueDays}天，请尽快安排`,
            equip.id,
            'equipment'
          ))
        }
      } else if (hoursSinceMaintenance >= equip.maintenanceInterval) {
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === equip.id && 
          a.type === 'maintenance' && 
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          alerts.push(this.createAlert(
            'maintenance',
            'warning',
            '设备维保到期',
            `${equip.name}已到达维保周期，请安排维保`,
            equip.id,
            'equipment'
          ))
        }
      }
    }
    
    return alerts
  }
  
  checkInventoryLevels(): Alert[] {
    const alerts: Alert[] = []
    
    const parts = db.getAll('spareParts')
    for (const part of parts) {
      if (part.quantity <= part.reorderLevel) {
        const existingAlert = db.findOne('alerts', a => 
          a.relatedId === part.id && 
          a.type === 'inventory' && 
          !a.resolvedAt
        )
        
        if (!existingAlert) {
          alerts.push(this.createAlert(
            'inventory',
            part.quantity === 0 ? 'critical' : 'warning',
            '库存预警',
            `${part.name}库存已接近警戒线，当前库存：${part.quantity}，警戒线：${part.reorderLevel}`,
            part.id,
            'spare_part'
          ))
        }
      }
    }
    
    return alerts
  }
  
  runAllChecks(): Alert[] {
    const alerts = [
      ...this.checkCleaningTimeouts(),
      ...this.checkBanquetTimeouts(),
      ...this.checkFacilityOvercapacity(),
      ...this.checkMaintenanceDue(),
      ...this.checkInventoryLevels()
    ]
    return alerts
  }
  
  subscribe(callback: (alerts: Alert[]) => void): () => void {
    this.listeners.push(callback)
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback)
    }
  }
  
  private notifyListeners(): void {
    const alerts = this.getUnreadAlerts()
    this.listeners.forEach(l => l(alerts))
  }
}

export const alertService = new AlertService()
