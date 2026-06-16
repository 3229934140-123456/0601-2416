import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { Equipment, MaintenanceWorkOrder, SparePart, PurchaseRequest } from '@/types'

export class MaintenanceService {
  generateWorkOrders(): MaintenanceWorkOrder[] {
    const equipment = db.getAll('equipment')
    const workOrders: Omit<MaintenanceWorkOrder, 'id'>[] = []
    const now = dayjs()

    for (const equip of equipment) {
      if (equip.status === 'broken' || equip.status === 'under_maintenance') continue

      const hoursSinceMaintenance = equip.lastMaintenanceDate
        ? now.diff(dayjs(equip.lastMaintenanceDate), 'hour')
        : equip.totalUsageHours

      if (hoursSinceMaintenance >= equip.maintenanceInterval) {
        const existingOrder = db.findOne('maintenanceWorkOrders', w =>
          w.equipmentId === equip.id &&
          (w.status === 'open' || w.status === 'in_progress')
        )

        if (!existingOrder) {
          const team = this.assignTeam(equip.type)
          const priority = hoursSinceMaintenance >= equip.maintenanceInterval * 1.5 ? 'high' : 'medium'

          workOrders.push({
            equipmentId: equip.id,
            type: 'preventive',
            description: `${equip.name}例行维保，运行时长已达${Math.floor(hoursSinceMaintenance)}小时`,
            priority,
            assignedTeamId: team?.id || '',
            partsUsed: [],
            status: 'open',
            createdAt: now.toISOString(),
            estimatedCost: this.estimateCost(equip.type, 'preventive')
          })
        }
      }
    }

    const orders = db.bulkAdd('maintenanceWorkOrders', workOrders) as MaintenanceWorkOrder[]

    orders.forEach(order => {
      db.update('equipment', order.equipmentId, {
        status: 'needs_maintenance'
      })
    })

    return orders
  }

  createCorrectiveOrder(equipmentId: string, description: string, priority: 'medium' | 'high' | 'critical'): MaintenanceWorkOrder {
    const equip = db.getById('equipment', equipmentId)
    if (!equip) throw new Error('设备不存在')

    const team = this.assignTeam(equip.type)

    const order = db.add('maintenanceWorkOrders', {
      equipmentId,
      type: 'corrective',
      description,
      priority,
      assignedTeamId: team?.id || '',
      partsUsed: [],
      status: 'open',
      createdAt: dayjs().toISOString(),
      estimatedCost: this.estimateCost(equip.type, 'corrective')
    }) as MaintenanceWorkOrder

    db.update('equipment', equipmentId, {
      status: priority === 'critical' ? 'broken' : 'needs_maintenance'
    })

    return order
  }

  startWorkOrder(orderId: string): boolean {
    const order = db.getById('maintenanceWorkOrders', orderId)
    if (!order || order.status !== 'open') return false

    const result = db.update('maintenanceWorkOrders', orderId, {
      status: 'in_progress',
      startedAt: dayjs().toISOString()
    })

    if (result) {
      db.update('equipment', order.equipmentId, {
        status: 'under_maintenance'
      })
    }

    return result
  }

  completeWorkOrder(orderId: string, actualCost: number, partsUsed: { partId: string; quantity: number }[]): boolean {
    const order = db.getById('maintenanceWorkOrders', orderId)
    if (!order || order.status !== 'in_progress') return false

    for (const part of partsUsed) {
      const sparePart = db.getById('spareParts', part.partId)
      if (!sparePart || sparePart.quantity < part.quantity) {
        throw new Error(`备件${sparePart?.name || '未知'}库存不足`)
      }
    }

    for (const part of partsUsed) {
      const sparePart = db.getById('spareParts', part.partId)!
      db.update('spareParts', part.partId, {
        quantity: sparePart.quantity - part.quantity
      })
    }

    const result = db.update('maintenanceWorkOrders', orderId, {
      status: 'completed',
      completedAt: dayjs().toISOString(),
      actualCost,
      partsUsed
    })

    if (result) {
      db.update('equipment', order.equipmentId, {
        status: 'operational',
        lastMaintenanceDate: dayjs().toISOString()
      })

      const equip = db.getById('equipment', order.equipmentId)
      if (equip) {
        db.update('equipment', order.equipmentId, {
          totalUsageHours: 0
        })
      }
    }

    return result
  }

  updateEquipmentUsage(equipmentId: string, hours: number): boolean {
    const equip = db.getById('equipment', equipmentId)
    if (!equip) return false

    const newTotal = equip.totalUsageHours + hours
    const result = db.update('equipment', equipmentId, {
      totalUsageHours: newTotal
    })

    if (result && newTotal >= equip.maintenanceInterval) {
      this.generateWorkOrders()
    }

    return result
  }

  getEquipmentStatus(equipmentId: string): Equipment | undefined {
    return db.getById('equipment', equipmentId)
  }

  getWorkOrdersByStatus(status?: string): MaintenanceWorkOrder[] {
    if (status) {
      return db.find('maintenanceWorkOrders', w => w.status === status)
    }
    return db.getAll('maintenanceWorkOrders')
  }

  getWorkOrdersByTeam(teamId: string): MaintenanceWorkOrder[] {
    return db.find('maintenanceWorkOrders', w => w.assignedTeamId === teamId)
  }

  getLowInventoryParts(): SparePart[] {
    return db.find('spareParts', p => p.quantity <= p.reorderLevel)
  }

  reorderPart(partId: string, quantity: number): boolean {
    const part = db.getById('spareParts', partId)
    if (!part) return false

    return db.update('spareParts', partId, {
      quantity: part.quantity + quantity
    })
  }

  private assignTeam(equipmentType: string) {
    const teams = db.getAll('engineeringTeams')
    const specialtyMap: Record<string, string> = {
      'HVAC': 'HVAC/给排水',
      'Elevator': '电气/弱电/控制',
      'AudioVisual': '电气/弱电/控制',
      'Refrigeration': 'HVAC/给排水',
      'Pool': 'HVAC/给排水',
      'Power': '电气/弱电/控制',
      'Boiler': 'HVAC/给排水',
      'Safety': '土木/装饰/综合'
    }

    const specialty = specialtyMap[equipmentType] || '土木/装饰/综合'
    return teams.find(t => t.specialty === specialty) || teams[0]
  }

  private estimateCost(equipmentType: string, orderType: string): number {
    const baseCosts: Record<string, Record<string, number>> = {
      'HVAC': { preventive: 1000, corrective: 5000, emergency: 10000 },
      'Elevator': { preventive: 2000, corrective: 8000, emergency: 15000 },
      'AudioVisual': { preventive: 800, corrective: 3000, emergency: 6000 },
      'Refrigeration': { preventive: 1500, corrective: 6000, emergency: 12000 },
      'Pool': { preventive: 500, corrective: 2000, emergency: 4000 },
      'Power': { preventive: 1500, corrective: 7000, emergency: 15000 },
      'Boiler': { preventive: 1200, corrective: 5000, emergency: 10000 },
      'Safety': { preventive: 1000, corrective: 4000, emergency: 8000 }
    }

    return baseCosts[equipmentType]?.[orderType] || 2000
  }

  createPurchaseRequest(
    partId: string,
    quantity: number,
    reason: string,
    requesterId: string
  ): PurchaseRequest | null {
    const part = db.getById('spareParts', partId)
    if (!part) return null

    const totalCost = Math.round(part.unitPrice * quantity * 1.15 * 100) / 100

    const supervisors = db.find('employees', e => e.role === 'manager')
    const approver = supervisors.find(e => e.department === '工程部') || supervisors[0]

    const request = db.add('purchaseRequests', {
      partId,
      partName: part.name,
      quantity,
      unitPrice: part.unitPrice,
      totalCost,
      reason,
      requesterId,
      approverId: approver?.id,
      status: 'pending',
      createdAt: dayjs().toISOString()
    }) as PurchaseRequest

    return request
  }

  approvePurchaseRequest(requestId: string, approverId: string, comments?: string): boolean {
    const request = db.getById('purchaseRequests', requestId)
    if (!request || request.status !== 'pending') return false

    db.update('purchaseRequests', requestId, {
      status: 'approved',
      approvedAt: dayjs().toISOString(),
      comments
    })

    return true
  }

  rejectPurchaseRequest(requestId: string, approverId: string, comments?: string): boolean {
    const request = db.getById('purchaseRequests', requestId)
    if (!request || request.status !== 'pending') return false

    db.update('purchaseRequests', requestId, {
      status: 'rejected',
      comments
    })

    return true
  }

  completePurchaseRequest(requestId: string): boolean {
    const request = db.getById('purchaseRequests', requestId)
    if (!request || request.status !== 'approved') return false

    const part = db.getById('spareParts', request.partId)
    if (part) {
      db.update('spareParts', request.partId, {
        quantity: part.quantity + request.quantity
      })
    }

    db.update('purchaseRequests', requestId, {
      status: 'completed',
      completedAt: dayjs().toISOString()
    })

    return true
  }

  getPurchaseRequests(status?: string): PurchaseRequest[] {
    if (status) {
      return db.find('purchaseRequests', r => r.status === status)
    }
    return db.getAll('purchaseRequests')
  }

  getMyPurchaseRequests(requesterId: string): PurchaseRequest[] {
    return db.find('purchaseRequests', r => r.requesterId === requesterId)
  }

  getMonthlyMaintenanceCost(year: number, month: number): {
    totalCost: number
    partsCost: number
    laborCost: number
    partsUsed: { name: string; quantity: number; cost: number }[]
  } {
    const startDate = dayjs(`${year}-${month.toString().padStart(2, '0')}-01`)
    const endDate = startDate.endOf('month')

    const workOrders = db.find('maintenanceWorkOrders', w =>
      w.status === 'completed' &&
      dayjs(w.completedAt).isAfter(startDate.subtract(1, 'day')) &&
      dayjs(w.completedAt).isBefore(endDate.add(1, 'day'))
    )

    const totalCost = workOrders.reduce((sum, w) => sum + (w.actualCost || 0), 0)

    const partsMap = new Map<string, { name: string; quantity: number; cost: number }>()
    let partsCost = 0

    for (const order of workOrders) {
      for (const partUsed of order.partsUsed) {
        const part = db.getById('spareParts', partUsed.partId)
        if (part) {
          const existing = partsMap.get(partUsed.partId)
          const cost = part.unitPrice * partUsed.quantity
          if (existing) {
            existing.quantity += partUsed.quantity
            existing.cost += cost
          } else {
            partsMap.set(partUsed.partId, {
              name: part.name,
              quantity: partUsed.quantity,
              cost
            })
          }
          partsCost += cost
        }
      }
    }

    const laborCost = totalCost - partsCost

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      partsCost: Math.round(partsCost * 100) / 100,
      laborCost: Math.round(laborCost * 100) / 100,
      partsUsed: Array.from(partsMap.values())
    }
  }

  getWorkOrdersByDepartment(department: string): MaintenanceWorkOrder[] {
    const teams = db.find('engineeringTeams', t => t.specialty.includes(department))
    const teamIds = teams.map(t => t.id)
    return db.find('maintenanceWorkOrders', w => teamIds.includes(w.assignedTeamId))
  }
}

export const maintenanceService = new MaintenanceService()
