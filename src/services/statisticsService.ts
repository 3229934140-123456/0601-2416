import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { DailyStatistics, HeatMapData, FloorZone, Booking } from '@/types'

export class StatisticsService {
  private isDateInStay(booking: Booking, date: string): boolean {
    const checkIn = dayjs(booking.checkInDate).startOf('day')
    const checkOut = dayjs(booking.checkOutDate).startOf('day')
    const target = dayjs(date).startOf('day')
    return target.isAfter(checkIn.subtract(1, 'day')) && target.isBefore(checkOut.add(1, 'day'))
  }

  private calculateDailyRoomRevenue(booking: Booking, date: string): number {
    const checkIn = dayjs(booking.checkInDate).startOf('day')
    const checkOut = dayjs(booking.checkOutDate).startOf('day')
    const totalNights = checkOut.diff(checkIn, 'day')
    if (totalNights <= 0) return booking.totalPrice
    const dailyRate = booking.totalPrice / totalNights
    const target = dayjs(date).startOf('day')
    if (target.isSame(checkIn, 'day') || target.isSame(checkOut, 'day')) {
      return Math.round(dailyRate * 100) / 100
    }
    if (target.isAfter(checkIn) && target.isBefore(checkOut)) {
      return Math.round(dailyRate * 100) / 100
    }
    return 0
  }

  private getOccupiedRoomCount(date: string): number {
    const bookings = db.getAll('bookings')
    const occupiedRoomIds = new Set<string>()
    
    for (const booking of bookings) {
      if (booking.status === 'cancelled') continue
      if (booking.status === 'confirmed' && dayjs(booking.checkInDate).isAfter(date, 'day')) continue
      if (this.isDateInStay(booking, date)) {
        occupiedRoomIds.add(booking.roomId)
      }
    }
    
    return occupiedRoomIds.size
  }

  private getActiveBookingsCount(date: string): number {
    const bookings = db.getAll('bookings')
    return bookings.filter(b => 
      b.status !== 'cancelled' && this.isDateInStay(b, date)
    ).length
  }

  generateDailyStatistics(date: string): DailyStatistics {
    const rooms = db.getAll('rooms')
    const occupiedRoomCount = this.getOccupiedRoomCount(date)
    const occupancyRate = rooms.length > 0 ? (occupiedRoomCount / rooms.length) * 100 : 0
    const activeBookingsCount = this.getActiveBookingsCount(date)

    const allBookings = db.getAll('bookings')
    const stayBookings = allBookings.filter(b => 
      b.status !== 'cancelled' && this.isDateInStay(b, date)
    )
    const roomRevenue = stayBookings.reduce((sum, b) => sum + this.calculateDailyRoomRevenue(b, date), 0)

    const newBookingsCount = allBookings.filter(b =>
      dayjs(b.checkInDate).isSame(date, 'day') && b.status !== 'cancelled'
    ).length

    const restaurantOrders = db.find('restaurantOrders', o =>
      dayjs(o.createdAt).isSame(date, 'day') && o.status === 'paid'
    )
    const restaurantRevenue = restaurantOrders.reduce((sum, o) => sum + o.totalAmount, 0)

    const banquets = db.find('banquetBookings', b =>
      dayjs(b.startTime).isSame(date, 'day') && b.status !== 'cancelled'
    )
    const banquetRevenue = banquets.reduce((sum, b) => sum + b.totalAmount, 0)

    const facilityReservations = db.find('facilityReservations', r =>
      dayjs(r.startTime).isSame(date, 'day') && r.status !== 'cancelled'
    )
    const facilityRevenue = facilityReservations.length * 200

    const totalRevenue = roomRevenue + restaurantRevenue + banquetRevenue + facilityRevenue

    const completedBanquets = banquets.filter(b => b.status === 'completed')
    const avgBanquetSpending = completedBanquets.length > 0
      ? completedBanquets.reduce((sum, b) => sum + b.totalAmount, 0) / completedBanquets.length
      : 0

    const equipment = db.getAll('equipment')
    const equipmentUtilization: Record<string, number> = {}
    const groupedByType = equipment.reduce((acc, e) => {
      if (!acc[e.type]) acc[e.type] = []
      acc[e.type].push(e)
      return acc
    }, {} as Record<string, typeof equipment>)

    for (const [type, items] of Object.entries(groupedByType)) {
      const avgUsage = items.reduce((sum, e) => sum + (e.totalUsageHours / e.maintenanceInterval), 0) / items.length
      equipmentUtilization[type] = Math.round(avgUsage * 100 * 10) / 10
    }

    const stats: Omit<DailyStatistics, 'id'> = {
      date,
      department: '整体',
      revenue: totalRevenue,
      occupancyRate: Math.round(occupancyRate * 10) / 10,
      avgBanquetSpending: Math.round(avgBanquetSpending),
      equipmentUtilization,
      roomRevenue: Math.round(roomRevenue * 100) / 100,
      restaurantRevenue,
      banquetRevenue,
      facilityRevenue,
      totalBookings: activeBookingsCount,
      totalBanquets: banquets.length,
      totalRestaurantOrders: restaurantOrders.length
    }

    const existing = db.findOne('dailyStatistics', s => s.date === date)
    if (existing) {
      db.update('dailyStatistics', existing.id, stats)
      return { ...existing, ...stats }
    } else {
      return db.add('dailyStatistics', stats) as DailyStatistics
    }
  }

  getStatistics(dateRange: { start: string; end: string }): DailyStatistics[] {
    return db.find('dailyStatistics', s =>
      dayjs(s.date).isAfter(dayjs(dateRange.start).subtract(1, 'day')) &&
      dayjs(s.date).isBefore(dayjs(dateRange.end).add(1, 'day'))
    ).sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf())
  }

  getSummaryStatistics(dateRange: { start: string; end: string }) {
    const stats = this.getStatistics(dateRange)

    const totalRevenue = stats.reduce((sum, s) => sum + s.revenue, 0)
    const avgOccupancy = stats.reduce((sum, s) => sum + s.occupancyRate, 0) / (stats.length || 1)
    const totalBookings = stats.reduce((sum, s) => sum + s.totalBookings, 0)
    const totalBanquets = stats.reduce((sum, s) => sum + s.totalBanquets, 0)
    const totalOrders = stats.reduce((sum, s) => sum + s.totalRestaurantOrders, 0)
    const avgBanquetSpending = stats.reduce((sum, s) => sum + s.avgBanquetSpending, 0) / (stats.length || 1)

    const roomRevenue = stats.reduce((sum, s) => sum + s.roomRevenue, 0)
    const restaurantRevenue = stats.reduce((sum, s) => sum + s.restaurantRevenue, 0)
    const banquetRevenue = stats.reduce((sum, s) => sum + s.banquetRevenue, 0)
    const facilityRevenue = stats.reduce((sum, s) => sum + s.facilityRevenue, 0)

    const avgEquipmentUtilization: Record<string, number> = {}
    for (const s of stats) {
      for (const [type, val] of Object.entries(s.equipmentUtilization)) {
        if (!avgEquipmentUtilization[type]) avgEquipmentUtilization[type] = 0
        avgEquipmentUtilization[type] += val
      }
    }
    for (const type of Object.keys(avgEquipmentUtilization)) {
      avgEquipmentUtilization[type] = Math.round(avgEquipmentUtilization[type] / (stats.length || 1) * 10) / 10
    }

    return {
      totalRevenue,
      avgOccupancy: Math.round(avgOccupancy * 10) / 10,
      totalBookings,
      totalBanquets,
      totalOrders,
      avgBanquetSpending: Math.round(avgBanquetSpending),
      revenueBreakdown: {
        room: roomRevenue,
        restaurant: restaurantRevenue,
        banquet: banquetRevenue,
        facility: facilityRevenue
      },
      avgEquipmentUtilization,
      dailyStats: stats
    }
  }

  getHeatMapData(floor: number): HeatMapData[] {
    const zones = db.find('floorZones', z => z.floor === floor)
    const heatMapData: HeatMapData[] = []

    for (const zone of zones) {
      let occupancy = 0
      let maxOccupancy = 100
      let revenue = 0

      switch (zone.type) {
        case 'rooms': {
          const rooms = db.find('rooms', r => r.floor === floor)
          const occupied = rooms.filter(r => r.status === 'occupied').length
          occupancy = occupied
          maxOccupancy = rooms.length
          revenue = rooms.filter(r => r.status === 'occupied').reduce((sum, r) => sum + r.price, 0)
          break
        }
        case 'restaurant': {
          const orders = db.find('restaurantOrders', o =>
            o.status === 'preparing' || o.status === 'served'
          )
          occupancy = orders.length
          maxOccupancy = 50
          revenue = orders.reduce((sum, o) => sum + o.totalAmount, 0)
          break
        }
        case 'banquet': {
          const banquets = db.find('banquetBookings', b => {
            const hall = db.getById('banquetHalls', b.hallId)
            return !!(hall && hall.floor === floor &&
              (b.status === 'preparing' || b.status === 'in_progress' || b.status === 'teardown'))
          })
          occupancy = banquets.reduce((sum, b) => sum + b.guestCount, 0)
          maxOccupancy = 500
          revenue = banquets.reduce((sum, b) => sum + b.totalAmount, 0)
          break
        }
        case 'fitness': {
          const facilities = db.getAll('fitnessFacilities')
          occupancy = facilities.reduce((sum, f) => sum + f.currentOccupancy, 0)
          maxOccupancy = facilities.reduce((sum, f) => sum + f.capacity, 0)
          revenue = occupancy * 100
          break
        }
        case 'lobby': {
          occupancy = 20
          maxOccupancy = 100
          revenue = 0
          break
        }
        case 'kitchen': {
          const activeOrders = db.find('restaurantOrders', o => o.status === 'preparing')
          occupancy = activeOrders.length * 2
          maxOccupancy = 50
          revenue = 0
          break
        }
        case 'admin': {
          const employees = db.find('employees', e => e.status === 'active')
          occupancy = Math.floor(employees.length * 0.6)
          maxOccupancy = employees.length
          revenue = 0
          break
        }
      }

      const heatLevel = maxOccupancy > 0 ? Math.min(100, (occupancy / maxOccupancy) * 100) : 0

      heatMapData.push({
        zoneId: zone.id,
        zoneName: zone.name,
        floor,
        occupancy,
        maxOccupancy,
        heatLevel: Math.round(heatLevel),
        revenue
      })
    }

    return heatMapData
  }

  getDepartmentStatistics(department: string, dateRange: { start: string; end: string }) {
    const stats = this.getStatistics(dateRange)

    switch (department) {
      case 'rooms':
        return {
          totalRevenue: stats.reduce((sum, s) => sum + s.roomRevenue, 0),
          avgOccupancy: stats.reduce((sum, s) => sum + s.occupancyRate, 0) / (stats.length || 1),
          totalBookings: stats.reduce((sum, s) => sum + s.totalBookings, 0)
        }
      case 'restaurant':
        return {
          totalRevenue: stats.reduce((sum, s) => sum + s.restaurantRevenue, 0),
          totalOrders: stats.reduce((sum, s) => sum + s.totalRestaurantOrders, 0),
          avgOrderValue: stats.reduce((sum, s) => sum + s.restaurantRevenue, 0) /
            Math.max(1, stats.reduce((sum, s) => sum + s.totalRestaurantOrders, 0))
        }
      case 'banquet':
        return {
          totalRevenue: stats.reduce((sum, s) => sum + s.banquetRevenue, 0),
          totalBanquets: stats.reduce((sum, s) => sum + s.totalBanquets, 0),
          avgBanquetSpending: stats.reduce((sum, s) => sum + s.avgBanquetSpending, 0) / (stats.length || 1)
        }
      case 'facility':
        return {
          totalRevenue: stats.reduce((sum, s) => sum + s.facilityRevenue, 0),
          facilityUtilization: this.calculateFacilityUtilization(dateRange)
        }
      default:
        return this.getSummaryStatistics(dateRange)
    }
  }

  private calculateFacilityUtilization(dateRange: { start: string; end: string }): number {
    const facilities = db.getAll('fitnessFacilities')
    const reservations = db.find('facilityReservations', r =>
      dayjs(r.startTime).isAfter(dayjs(dateRange.start).subtract(1, 'day')) &&
      dayjs(r.startTime).isBefore(dayjs(dateRange.end).add(1, 'day'))
    )

    const totalCapacityHours = facilities.reduce((sum, f) => {
      const hours = dayjs(dateRange.end).diff(dayjs(dateRange.start), 'day') * 12
      return sum + f.capacity * hours
    }, 0)

    const usedHours = reservations.reduce((sum, r) => {
      const duration = dayjs(r.endTime).diff(dayjs(r.startTime), 'hour')
      return sum + duration * r.numberOfPeople
    }, 0)

    return totalCapacityHours > 0 ? Math.round((usedHours / totalCapacityHours) * 100 * 10) / 10 : 0
  }

  getFloorZones(): FloorZone[] {
    return db.getAll('floorZones')
  }
}

export const statisticsService = new StatisticsService()
