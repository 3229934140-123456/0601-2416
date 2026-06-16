import dayjs from 'dayjs'
import { db } from '@/store/database'
import type {
  ApprovalRequest, AdjustmentRequest, ScheduleStatus, ApprovalStatus,
  CleaningSchedule, BanquetServiceAssignment, ChefSchedule, MaintenanceWorkOrder
} from '@/types'

export class ApprovalService {
  submitForApproval(
    type: 'cleaning' | 'banquet_service' | 'chef' | 'adjustment',
    referenceId: string,
    requesterId: string,
    department: 'front_office' | 'food_beverage'
  ): ApprovalRequest {
    const approvers = db.find('employees', e => 
      e.role === 'manager' && 
      (department === 'front_office' ? e.department === '前厅部' : e.department === '餐饮部')
    )
    
    const approver = approvers[0]
    if (!approver) {
      throw new Error('未找到审批人')
    }
    
    return db.add('approvalRequests', {
      type: type as any,
      referenceId,
      requesterId,
      approverId: approver.id,
      department,
      status: 'pending',
      createdAt: dayjs().toISOString()
    }) as ApprovalRequest
  }
  
  approveRequest(requestId: string, approverId: string, comments?: string): boolean {
    const request = db.getById('approvalRequests', requestId)
    if (!request || request.status !== 'pending') return false
    
    db.update('approvalRequests', requestId, {
      status: 'approved',
      comments,
      reviewedAt: dayjs().toISOString()
    })
    
    if (request.type === 'cleaning') {
      db.update('cleaningSchedules', request.referenceId, {
        status: 'approved' as ScheduleStatus
      })
    } else if (request.type === 'banquet_service') {
      db.update('banquetServiceAssignments', request.referenceId, {
        approvalStatus: 'approved' as ApprovalStatus,
        approvedBy: approverId,
        approvedAt: dayjs().toISOString()
      })
    } else if (request.type === 'chef') {
      db.update('chefSchedules', request.referenceId, {
        approvalStatus: 'approved' as ApprovalStatus,
        status: 'approved' as ScheduleStatus
      })
    } else if (request.type === 'adjustment') {
      db.update('adjustmentRequests', request.referenceId, {
        status: 'approved',
        reviewedAt: dayjs().toISOString()
      })
      
      const adjustment = db.getById('adjustmentRequests', request.referenceId)
      if (adjustment) {
        this.applyAdjustment(adjustment)
      }
    }
    
    return true
  }
  
  rejectRequest(requestId: string, comments?: string): boolean {
    const request = db.getById('approvalRequests', requestId)
    if (!request || request.status !== 'pending') return false
    
    db.update('approvalRequests', requestId, {
      status: 'rejected',
      comments,
      reviewedAt: dayjs().toISOString()
    })
    
    if (request.type === 'cleaning') {
      db.update('cleaningSchedules', request.referenceId, {
        status: 'rejected' as ScheduleStatus
      })
    } else if (request.type === 'banquet_service') {
      db.update('banquetServiceAssignments', request.referenceId, {
        approvalStatus: 'rejected' as ApprovalStatus
      })
    } else if (request.type === 'chef') {
      db.update('chefSchedules', request.referenceId, {
        approvalStatus: 'rejected' as ApprovalStatus,
        status: 'rejected' as ScheduleStatus
      })
    } else if (request.type === 'adjustment') {
      db.update('adjustmentRequests', request.referenceId, {
        status: 'rejected',
        reviewedAt: dayjs().toISOString()
      })
    }
    
    return true
  }
  
  private getOriginalData(scheduleType: string, scheduleId: string): Record<string, any> {
    let original: any = null
    if (scheduleType === 'cleaning') {
      original = db.getById('cleaningSchedules', scheduleId)
    } else if (scheduleType === 'banquet') {
      original = db.getById('banquetServiceAssignments', scheduleId)
    } else if (scheduleType === 'chef') {
      original = db.getById('chefSchedules', scheduleId)
    } else if (scheduleType === 'maintenance') {
      original = db.getById('maintenanceWorkOrders', scheduleId)
    }
    return original || {}
  }

  private getDepartmentByType(scheduleType: string): 'front_office' | 'food_beverage' {
    if (scheduleType === 'cleaning') return 'front_office'
    if (scheduleType === 'banquet' || scheduleType === 'chef') return 'food_beverage'
    return 'front_office'
  }

  requestAdjustment(
    scheduleType: 'cleaning' | 'banquet' | 'chef' | 'maintenance',
    scheduleId: string,
    employeeId: string,
    requestedChanges: Record<string, any>,
    reason: string
  ): AdjustmentRequest {
    const originalData = this.getOriginalData(scheduleType, scheduleId)
    const supervisors = db.find('employees', e => e.role === 'manager')
    const supervisor = supervisors[0]
    
    const adjustment = db.add('adjustmentRequests', {
      scheduleType,
      scheduleId,
      employeeId,
      originalData,
      requestedChanges,
      reason,
      status: 'pending',
      supervisorId: supervisor?.id,
      createdAt: dayjs().toISOString()
    }) as AdjustmentRequest
    
    const dept = this.getDepartmentByType(scheduleType)
    this.submitForApproval('adjustment', adjustment.id, employeeId, dept)
    
    return adjustment
  }
  
  private applyAdjustment(adjustment: AdjustmentRequest): void {
    const { scheduleType, scheduleId, requestedChanges } = adjustment
    
    if (scheduleType === 'cleaning') {
      db.update('cleaningSchedules', scheduleId, {
        ...requestedChanges,
        status: 'adjusted' as ScheduleStatus
      })
    } else if (scheduleType === 'banquet') {
      db.update('banquetServiceAssignments', scheduleId, {
        ...requestedChanges,
        status: 'adjusted' as ScheduleStatus
      })
    } else if (scheduleType === 'chef') {
      db.update('chefSchedules', scheduleId, {
        ...requestedChanges,
        status: 'adjusted' as ScheduleStatus
      })
    } else if (scheduleType === 'maintenance') {
      db.update('maintenanceWorkOrders', scheduleId, {
        ...requestedChanges
      })
    }
  }
  
  rejectAdjustment(adjustmentId: string, supervisorId: string, comments?: string): boolean {
    const adjustment = db.getById('adjustmentRequests', adjustmentId)
    if (!adjustment || adjustment.status !== 'pending') return false
    
    db.update('adjustmentRequests', adjustmentId, {
      status: 'rejected',
      supervisorComments: comments,
      reviewedAt: dayjs().toISOString()
    })
    
    return true
  }

  approveAdjustment(adjustmentId: string, supervisorId: string, comments?: string): boolean {
    const adjustment = db.getById('adjustmentRequests', adjustmentId)
    if (!adjustment || adjustment.status !== 'pending') return false
    
    db.update('adjustmentRequests', adjustmentId, {
      status: 'approved',
      supervisorComments: comments,
      reviewedAt: dayjs().toISOString()
    })
    
    this.applyAdjustment(adjustment)
    return true
  }
  
  confirmSchedule(scheduleType: 'cleaning' | 'banquet' | 'chef', scheduleId: string, employeeId: string): boolean {
    if (scheduleType === 'cleaning') {
      const schedule = db.getById('cleaningSchedules', scheduleId)
      if (schedule && schedule.employeeId === employeeId && schedule.status === 'approved') {
        return db.update('cleaningSchedules', scheduleId, {
          startedAt: dayjs().toISOString()
        })
      }
    }
    return false
  }
  
  getPendingApprovals(department?: 'front_office' | 'food_beverage'): ApprovalRequest[] {
    return db.find('approvalRequests', r => 
      r.status === 'pending' && (!department || r.department === department)
    )
  }
  
  getMyApprovals(approverId: string): ApprovalRequest[] {
    return db.find('approvalRequests', r => r.approverId === approverId)
  }
  
  getMyRequests(requesterId: string): ApprovalRequest[] {
    return db.find('approvalRequests', r => r.requesterId === requesterId)
  }
}

export const approvalService = new ApprovalService()
