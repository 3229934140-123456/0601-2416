import dayjs from 'dayjs'
import { db } from '@/store/database'
import type { FitnessFacility, FacilityReservation, Alert } from '@/types'
import { alertService } from './alertService'

export class FacilityService {
  checkCapacity(facilityId: string, startTime: string, endTime: string, numberOfPeople: number): boolean {
    const facility = db.getById('fitnessFacilities', facilityId)
    if (!facility) return false
    if (numberOfPeople > facility.capacity) return false

    const overlappingReservations = db.find('facilityReservations', r =>
      r.facilityId === facilityId &&
      r.status !== 'cancelled' &&
      dayjs(r.startTime).isBefore(endTime) &&
      dayjs(r.endTime).isAfter(startTime)
    )

    const peakOccupancy = overlappingReservations.reduce((max, r) => 
      Math.max(max, r.numberOfPeople), 0
    )

    return peakOccupancy + numberOfPeople <= facility.capacity
  }

  createReservation(
    facilityId: string,
    guestName: string,
    startTime: string,
    endTime: string,
    numberOfPeople: number,
    guestId?: string
  ): FacilityReservation | null {
    if (!this.checkCapacity(facilityId, startTime, endTime, numberOfPeople)) {
      return null
    }

    const reservation = db.add('facilityReservations', {
      facilityId,
      guestId,
      guestName,
      startTime,
      endTime,
      status: 'confirmed',
      numberOfPeople,
      createdAt: dayjs().toISOString()
    }) as FacilityReservation

    return reservation
  }

  confirmUsage(reservationId: string): boolean {
    const reservation = db.getById('facilityReservations', reservationId)
    if (!reservation || reservation.status !== 'confirmed') return false

    const facility = db.getById('fitnessFacilities', reservation.facilityId)
    if (!facility) return false

    const newOccupancy = facility.currentOccupancy + reservation.numberOfPeople

    db.update('fitnessFacilities', reservation.facilityId, {
      currentOccupancy: newOccupancy
    })

    this.checkOvercapacity()

    return db.update('facilityReservations', reservationId, {
      status: 'in_use' as const
    })
  }

  completeReservation(reservationId: string): boolean {
    const reservation = db.getById('facilityReservations', reservationId)
    if (!reservation) return false

    const facility = db.getById('fitnessFacilities', reservation.facilityId)
    if (!facility) return false

    const newOccupancy = Math.max(0, facility.currentOccupancy - reservation.numberOfPeople)

    db.update('fitnessFacilities', reservation.facilityId, {
      currentOccupancy: newOccupancy,
      usageHours: facility.usageHours + dayjs(reservation.endTime).diff(reservation.startTime, 'hour')
    })

    this.checkOvercapacity()

    if (reservation.status === 'confirmed' || reservation.status === 'in_use') {
      return db.update('facilityReservations', reservationId, {
        status: 'completed' as const
      })
    }

    return true
  }

  cancelReservation(reservationId: string): boolean {
    const reservation = db.getById('facilityReservations', reservationId)
    if (!reservation || reservation.status === 'cancelled') return false

    const facility = db.getById('fitnessFacilities', reservation.facilityId)
    if (facility) {
      const newOccupancy = Math.max(0, facility.currentOccupancy - reservation.numberOfPeople)
      db.update('fitnessFacilities', reservation.facilityId, {
        currentOccupancy: newOccupancy
      })
    }

    this.checkOvercapacity()

    return db.update('facilityReservations', reservationId, {
      status: 'cancelled' as const
    })
  }

  getCurrentOccupancy(facilityId: string): number {
    const facility = db.getById('fitnessFacilities', facilityId)
    return facility?.currentOccupancy || 0
  }

  getFacilityUtilization(facilityId: string, dateRange: { start: string; end: string }): number {
    const facility = db.getById('fitnessFacilities', facilityId)
    if (!facility) return 0

    const reservations = db.find('facilityReservations', r =>
      r.facilityId === facilityId &&
      r.status !== 'cancelled' &&
      dayjs(r.startTime).isAfter(dayjs(dateRange.start).subtract(1, 'day')) &&
      dayjs(r.startTime).isBefore(dayjs(dateRange.end).add(1, 'day'))
    )

    const totalHours = dayjs(dateRange.end).diff(dateRange.start, 'day') * 12
    const usedHours = reservations.reduce((sum, r) => {
      const duration = dayjs(r.endTime).diff(dayjs(r.startTime), 'hour')
      return sum + duration * r.numberOfPeople
    }, 0)

    const totalCapacityHours = facility.capacity * totalHours
    return totalCapacityHours > 0 ? Math.round((usedHours / totalCapacityHours) * 100 * 10) / 10 : 0
  }

  updateRealTimeOccupancy(): void {
    const now = dayjs()
    const facilities = db.getAll('fitnessFacilities')

    for (const facility of facilities) {
      const activeReservations = db.find('facilityReservations', r =>
        r.facilityId === facility.id &&
        r.status === 'confirmed' &&
        dayjs(r.startTime).isBefore(now) &&
        dayjs(r.endTime).isAfter(now)
      )

      const currentOccupancy = activeReservations.reduce((sum, r) => sum + r.numberOfPeople, 0)
      db.update('fitnessFacilities', facility.id, { currentOccupancy })
    }
  }

  checkOvercapacity(): Alert[] {
    const alerts: Alert[] = []
    const facilities = db.getAll('fitnessFacilities')

    for (const facility of facilities) {
      if (facility.currentOccupancy > facility.capacity) {
        const existingAlert = db.findOne('alerts', a =>
          a.relatedId === facility.id &&
          a.type === 'overcapacity' &&
          !a.resolvedAt
        )

        if (!existingAlert) {
          const alert = db.add('alerts', {
            type: 'overcapacity',
            severity: 'warning',
            title: `${facility.name} 超载预警`,
            message: `当前人数 ${facility.currentOccupancy} 人，超过容量 ${facility.capacity} 人`,
            relatedId: facility.id,
            relatedType: 'facility',
            isRead: false,
            createdAt: dayjs().toISOString()
          }) as Alert
          alerts.push(alert)
        }
      }
    }

    return alerts
  }
}

export const facilityService = new FacilityService()
