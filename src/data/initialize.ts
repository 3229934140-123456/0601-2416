import { db } from '@/store/database'
import {
  mockRooms, mockGuests, mockBookings, mockDishes, mockRestaurantOrders,
  mockBanquetHalls, mockBanquetBookings, mockFitnessFacilities,
  mockFacilityReservations, mockEmployees, mockShifts, mockCleaningSchedules,
  mockBanquetServiceAssignments, mockChefSchedules, mockApprovalRequests,
  mockEquipment, mockMaintenanceWorkOrders, mockSpareParts, mockEngineeringTeams,
  mockAlerts, mockDailyStatistics, mockFloorZones
} from './mockData'
import { statisticsService } from '@/services/statisticsService'
import { approvalService } from '@/services/approvalService'
import { maintenanceService } from '@/services/maintenanceService'
import dayjs from 'dayjs'

export function initializeMockData(): void {
  console.log('Initializing mock data...')

  db.reset()

  const rooms = db.bulkAdd('rooms', mockRooms)
  const guests = db.bulkAdd('guests', mockGuests)
  const employees = db.bulkAdd('employees', mockEmployees)
  const dishes = db.bulkAdd('dishes', mockDishes)
  const banquetHalls = db.bulkAdd('banquetHalls', mockBanquetHalls)
  const fitnessFacilities = db.bulkAdd('fitnessFacilities', mockFitnessFacilities)
  const engineeringTeams = db.bulkAdd('engineeringTeams', mockEngineeringTeams)
  const equipment = db.bulkAdd('equipment', mockEquipment)
  const spareParts = db.bulkAdd('spareParts', mockSpareParts)
  const floorZones = db.bulkAdd('floorZones', mockFloorZones)

  const bookingsWithIds = mockBookings.map(b => ({
    ...b,
    guestId: guests[parseInt(b.guestId.replace('guest', '')) - 1]?.id || b.guestId,
    roomId: rooms[parseInt(b.roomId.replace('room', '')) - 1]?.id || b.roomId
  }))
  const bookings = db.bulkAdd('bookings', bookingsWithIds)

  const ordersWithIds = mockRestaurantOrders.map(o => ({
    ...o,
    bookingId: o.bookingId ? bookings[parseInt(o.bookingId.replace('booking', '')) - 1]?.id : undefined,
    items: o.items.map(item => ({
      ...item,
      dishId: dishes[parseInt(item.dishId.replace('dish', '')) - 1]?.id || item.dishId
    }))
  }))
  db.bulkAdd('restaurantOrders', ordersWithIds)

  const banquetsWithIds = mockBanquetBookings.map(b => ({
    ...b,
    hallId: banquetHalls[parseInt(b.hallId.replace('hall', '')) - 1]?.id || b.hallId
  }))
  const banquets = db.bulkAdd('banquetBookings', banquetsWithIds)

  const facilityReservationsWithIds = mockFacilityReservations.map(r => ({
    ...r,
    facilityId: fitnessFacilities[parseInt(r.facilityId.replace('facility', '')) - 1]?.id || r.facilityId,
    guestId: r.guestId ? guests[parseInt(r.guestId.replace('guest', '')) - 1]?.id : undefined
  }))
  db.bulkAdd('facilityReservations', facilityReservationsWithIds)

  const shiftsWithIds = mockShifts.map(s => ({
    ...s,
    employeeId: employees[parseInt(s.employeeId.replace('emp', '')) - 1]?.id || s.employeeId
  }))
  db.bulkAdd('shifts', shiftsWithIds)

  const cleaningWithIds = mockCleaningSchedules.map(c => ({
    ...c,
    roomId: rooms[parseInt(c.roomId.replace('room', '')) - 1]?.id || c.roomId,
    employeeId: employees[parseInt(c.employeeId.replace('emp', '')) - 1]?.id || c.employeeId
  }))
  const cleaningSchedules = db.bulkAdd('cleaningSchedules', cleaningWithIds)

  const assignmentsWithIds = mockBanquetServiceAssignments.map(a => ({
    ...a,
    banquetId: banquets[parseInt(a.banquetId.replace('banquet', '')) - 1]?.id || a.banquetId,
    employeeIds: a.employeeIds.map(id => employees[parseInt(id.replace('emp', '')) - 1]?.id || id),
    approvedBy: a.approvedBy ? employees[parseInt(a.approvedBy.replace('emp', '')) - 1]?.id : undefined
  }))
  const assignments = db.bulkAdd('banquetServiceAssignments', assignmentsWithIds)

  const chefSchedulesWithIds = mockChefSchedules.map(c => ({
    ...c,
    employeeId: employees[parseInt(c.employeeId.replace('emp', '')) - 1]?.id || c.employeeId,
    assignedBanquetId: c.assignedBanquetId ? banquets[parseInt(c.assignedBanquetId.replace('banquet', '')) - 1]?.id : undefined
  }))
  const chefSchedules = db.bulkAdd('chefSchedules', chefSchedulesWithIds)

  const adjustmentsWithIds = mockApprovalRequests.map(r => ({
    ...r,
    referenceId: (() => {
      if (r.type === 'cleaning') return cleaningSchedules[0]?.id || r.referenceId
      if (r.type === 'banquet_service') return assignments[0]?.id || r.referenceId
      if (r.type === 'chef') return chefSchedules[3]?.id || r.referenceId
      return r.referenceId
    })(),
    requesterId: employees[parseInt(r.requesterId.replace('emp', '')) - 1]?.id || r.requesterId,
    approverId: employees[parseInt(r.approverId.replace('emp', '')) - 1]?.id || r.approverId
  }))
  db.bulkAdd('approvalRequests', adjustmentsWithIds)

  const workOrdersWithIds = mockMaintenanceWorkOrders.map(w => ({
    ...w,
    equipmentId: equipment[parseInt(w.equipmentId.replace('equip', '')) - 1]?.id || w.equipmentId,
    assignedTeamId: engineeringTeams[parseInt(w.assignedTeamId.replace('team', '')) - 1]?.id || w.assignedTeamId,
    partsUsed: w.partsUsed.map(p => ({
      ...p,
      partId: spareParts[parseInt(p.partId.replace('part', '')) - 1]?.id || p.partId
    }))
  }))
  db.bulkAdd('maintenanceWorkOrders', workOrdersWithIds)

  const alertsWithIds = mockAlerts.map(a => ({
    ...a,
    relatedId: (() => {
      if (a.relatedType === 'cleaning_schedule') return cleaningSchedules[1]?.id || a.relatedId
      if (a.relatedType === 'equipment') return equipment[2]?.id || a.relatedId
      if (a.relatedType === 'spare_part') return spareParts[2]?.id || a.relatedId
      if (a.relatedType === 'facility') return fitnessFacilities[1]?.id || a.relatedId
      if (a.relatedType === 'banquet') return banquets[2]?.id || a.relatedId
      return a.relatedId
    })()
  }))
  db.bulkAdd('alerts', alertsWithIds)

  for (let i = 29; i >= 0; i--) {
    const date = dayjs().subtract(i, 'day').format('YYYY-MM-DD')
    statisticsService.generateDailyStatistics(date)
  }

  if (cleaningSchedules.length > 0 && employees.length > 0) {
    const schedule = cleaningSchedules[0]
    const employee = employees.find(e => e.role === 'housekeeper')
    if (schedule && employee) {
      approvalService.requestAdjustment(
        'cleaning',
        schedule.id,
        employee.id,
        { startTime: dayjs(schedule.startTime).add(2, 'hour').format('HH:mm'), notes: '客人要求延后清洁' },
        '客人要求下午清洁，上午不方便'
      )
    }
  }

  if (assignments.length > 0 && employees.length > 0) {
    const assignment = assignments[0]
    const employee = employees.find(e => e.role === 'waiter')
    if (assignment && employee) {
      approvalService.requestAdjustment(
        'banquet',
        assignment.id,
        employee.id,
        { role: 'catering' },
        '我更擅长餐饮准备，请求调整分工'
      )
    }
  }

  if (spareParts.length > 0 && employees.length > 0) {
    const engineer = employees.find(e => e.role === 'engineer')
    const lowStockParts = spareParts.filter(p => p.quantity <= p.reorderLevel)
    lowStockParts.slice(0, 2).forEach(part => {
      if (engineer) {
        maintenanceService.createPurchaseRequest(
          part.id,
          part.reorderLevel * 3,
          `库存不足，当前${part.quantity}个，低于警戒线${part.reorderLevel}个`,
          engineer.id
        )
      }
    })
  }

  console.log('Mock data initialized successfully')
  console.log('- Rooms:', rooms.length)
  console.log('- Guests:', guests.length)
  console.log('- Bookings:', bookings.length)
  console.log('- Employees:', employees.length)
  console.log('- Banquets:', banquets.length)
  console.log('- Equipment:', equipment.length)
  console.log('- Purchase Requests:', db.getAll('purchaseRequests').length)
  console.log('- Adjustment Requests:', db.getAll('adjustmentRequests').length)
}

export function getCurrentUser() {
  const employees = db.getAll('employees')
  return employees.find(e => e.role === 'manager') || employees[0]
}
