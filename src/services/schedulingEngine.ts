import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { Room, Employee, CleaningSchedule, BanquetBooking, BanquetServiceAssignment, ChefSchedule } from '@/types'

export class SchedulingEngine {
  generateCleaningSchedule(date: string): CleaningSchedule[] {
    const rooms = db.getAll('rooms')
    const dirtyRooms = rooms.filter(r => r.status === 'dirty')
    const housekeepers = db.find('employees', e => e.role === 'housekeeper' && e.status === 'active')
    const todayShifts = db.find('shifts', s => s.date === date && s.department === '客房部')
    
    const schedules: Omit<CleaningSchedule, 'id'>[] = []
    let currentTime = dayjs(date).hour(8).minute(0)
    
    const sortedRooms = [...dirtyRooms].sort((a, b) => {
      const priorityA = this.getRoomPriority(a)
      const priorityB = this.getRoomPriority(b)
      return priorityB - priorityA
    })
    
    let housekeeperIndex = 0
    
    for (const room of sortedRooms) {
      const availableHousekeepers = housekeepers.filter(hk => {
        const shift = todayShifts.find(s => s.employeeId === hk.id)
        if (!shift) return true
        const shiftStart = dayjs(date + ' ' + shift.startTime)
        const shiftEnd = dayjs(date + ' ' + shift.endTime)
        return currentTime.isAfter(shiftStart) && currentTime.isBefore(shiftEnd)
      })
      
      if (availableHousekeepers.length === 0) continue
      
      const housekeeper = availableHousekeepers[housekeeperIndex % availableHousekeepers.length]
      housekeeperIndex++
      
      const priority = this.getRoomPriority(room) >= 2 ? 'high' : this.getRoomPriority(room) >= 1 ? 'medium' : 'low'
      
      schedules.push({
        roomId: room.id,
        employeeId: housekeeper.id,
        scheduledDate: date,
        startTime: currentTime.toISOString(),
        estimatedDuration: room.cleaningDuration,
        priority,
        status: 'pending'
      })
      
      currentTime = currentTime.add(room.cleaningDuration, 'minute')
    }
    
    return db.bulkAdd('cleaningSchedules', schedules) as CleaningSchedule[]
  }
  
  private getRoomPriority(room: Room): number {
    let priority = 0
    if (room.type === 'suite' || room.type === 'presidential') priority += 2
    if (room.type === 'deluxe') priority += 1
    
    const booking = db.findOne('bookings', b => 
      b.roomId === room.id && b.status === 'confirmed' && 
      dayjs(b.checkInDate).isSame(dayjs(), 'day')
    )
    if (booking) priority += 3
    
    const occupiedBooking = db.findOne('bookings', b =>
      b.roomId === room.id && b.status === 'checked_in'
    )
    if (occupiedBooking) priority += 1
    
    return priority
  }
  
  generateBanquetServiceAssignments(banquetId: string): BanquetServiceAssignment | null {
    const banquet = db.getById('banquetBookings', banquetId)
    if (!banquet) return null
    
    const banquetStart = dayjs(banquet.startTime)
    const setupStartTime = banquetStart.subtract(2, 'hour')
    const teardownEndTime = dayjs(banquet.endTime).add(1, 'hour')
    
    const availableWaiters = db.find('employees', e => 
      e.role === 'waiter' && e.status === 'active' &&
      e.skills.some(s => s.includes('宴会'))
    )
    
    const banquetsOnSameDay = db.find('banquetBookings', b =>
      b.id !== banquetId &&
      dayjs(b.startTime).isSame(banquetStart, 'day')
    )
    
    const assignedEmployees = new Set<string>()
    for (const b of banquetsOnSameDay) {
      const assignments = db.find('banquetServiceAssignments', a => a.banquetId === b.id)
      assignments.forEach(a => a.employeeIds.forEach(id => assignedEmployees.add(id)))
    }
    
    const freeWaiters = availableWaiters.filter(w => !assignedEmployees.has(w.id))
    
    const requiredStaff = Math.max(2, Math.ceil(banquet.guestCount / 50))
    const selectedStaff = freeWaiters.slice(0, requiredStaff)
    
    if (selectedStaff.length === 0) return null
    
    const assignment = db.add('banquetServiceAssignments', {
      banquetId,
      employeeIds: selectedStaff.map(s => s.id),
      role: 'service',
      startTime: setupStartTime.toISOString(),
      endTime: teardownEndTime.toISOString(),
      status: 'pending',
      approvalStatus: 'pending'
    })
    
    return assignment as BanquetServiceAssignment
  }
  
  generateChefSchedule(date: string): ChefSchedule[] {
    const chefs = db.find('employees', e => e.role === 'chef' && e.status === 'active')
    const banquets = db.find('banquetBookings', b => 
      dayjs(b.startTime).isSame(date, 'day') && 
      b.status !== 'cancelled' && b.status !== 'completed'
    )
    const restaurantOrders = db.find('restaurantOrders', o =>
      dayjs(o.createdAt).isSame(date, 'day') && o.status !== 'cancelled'
    )
    
    const schedules: Omit<ChefSchedule, 'id'>[] = []
    const stations = ['热菜间-粤菜', '热菜间-川菜', '西饼房', '日料档', '凉菜间', '蒸档']
    
    const banquetChefsNeeded = banquets.length > 0 ? Math.ceil(banquets.length * 1.5) : 0
    const restaurantChefsNeeded = Math.max(2, Math.ceil(restaurantOrders.length / 10))
    const totalChefsNeeded = banquetChefsNeeded + restaurantChefsNeeded
    
    const availableChefs = chefs.slice(0, Math.min(chefs.length, totalChefsNeeded))
    
    for (let i = 0; i < availableChefs.length; i++) {
      const chef = availableChefs[i]
      const station = stations[i % stations.length]
      
      const relevantBanquet = banquets.find(b => {
        const menuType = b.menuType || ''
        return chef.skills.some(skill => 
          menuType.includes(skill) || 
          (station.includes('粤菜') && skill.includes('粤菜')) ||
          (station.includes('西餐') && skill.includes('西餐')) ||
          (station.includes('日料') && skill.includes('日料'))
        )
      })
      
      const schedule: Omit<ChefSchedule, 'id'> = {
        employeeId: chef.id,
        date,
        station,
        startTime: i < banquetChefsNeeded ? '09:00' : '11:00',
        endTime: i < banquetChefsNeeded ? '18:00' : '20:00',
        status: 'pending',
        approvalStatus: 'pending'
      }
      
      if (relevantBanquet && i < banquetChefsNeeded) {
        schedule.assignedBanquetId = relevantBanquet.id
      }
      
      schedules.push(schedule)
    }
    
    return db.bulkAdd('chefSchedules', schedules) as ChefSchedule[]
  }
  
  validateBanquetTimeConflict(newBanquet: { hallId: string; startTime: string; endTime: string }, excludeId?: string): boolean {
    const hallBookings = db.find('banquetBookings', b => 
      b.hallId === newBanquet.hallId && 
      b.id !== excludeId &&
      b.status !== 'cancelled'
    )
    
    const newStart = dayjs(newBanquet.startTime)
    const newEnd = dayjs(newBanquet.endTime)
    
    for (const booking of hallBookings) {
      const existingStart = dayjs(booking.startTime)
      const existingEnd = dayjs(booking.endTime)
      
      const requiredGapBefore = existingEnd.add(1, 'hour')
      const requiredGapAfter = newEnd.add(1, 'hour')
      
      if (newStart.isBefore(requiredGapBefore) && newEnd.isAfter(existingStart)) {
        return false
      }
      
      if (existingStart.isBefore(requiredGapAfter) && existingEnd.isAfter(newStart)) {
        return false
      }
    }
    
    return true
  }
  
  checkEmployeeOverwork(employeeId: string, date: string): number {
    const shifts = db.find('shifts', s => s.employeeId === employeeId && s.date === date)
    const cleaning = db.find('cleaningSchedules', c => c.employeeId === employeeId && c.scheduledDate === date)
    const banquets = db.find('banquetServiceAssignments', a => 
      a.employeeIds.includes(employeeId) && 
      dayjs(a.startTime).isSame(date, 'day')
    )
    const chefSchedules = db.find('chefSchedules', c => c.employeeId === employeeId && c.date === date)
    
    let totalMinutes = 0
    
    for (const shift of shifts) {
      const start = dayjs(date + ' ' + shift.startTime)
      const end = dayjs(date + ' ' + shift.endTime)
      totalMinutes += end.diff(start, 'minute')
    }
    
    for (const c of cleaning) {
      totalMinutes += c.estimatedDuration
    }
    
    for (const b of banquets) {
      const start = dayjs(b.startTime)
      const end = dayjs(b.endTime)
      totalMinutes += end.diff(start, 'minute')
    }
    
    for (const c of chefSchedules) {
      const start = dayjs(date + ' ' + c.startTime)
      const end = dayjs(date + ' ' + c.endTime)
      totalMinutes += end.diff(start, 'minute')
    }
    
    return totalMinutes / 60
  }
  
  autoGenerateDailySchedules(date: string): {
    cleaningSchedules: CleaningSchedule[]
    chefSchedules: ChefSchedule[]
    banquetAssignments: BanquetServiceAssignment[]
  } {
    const cleaningSchedules = this.generateCleaningSchedule(date)
    
    const chefSchedules = this.generateChefSchedule(date)
    
    const todayBanquets = db.find('banquetBookings', b =>
      dayjs(b.startTime).isSame(date, 'day') && b.status !== 'cancelled'
    )
    const banquetAssignments: BanquetServiceAssignment[] = []
    for (const banquet of todayBanquets) {
      const existing = db.findOne('banquetServiceAssignments', a => a.banquetId === banquet.id)
      if (!existing) {
        const assignment = this.generateBanquetServiceAssignments(banquet.id)
        if (assignment) banquetAssignments.push(assignment)
      }
    }
    
    return { cleaningSchedules, chefSchedules, banquetAssignments }
  }
}

export const schedulingEngine = new SchedulingEngine()
