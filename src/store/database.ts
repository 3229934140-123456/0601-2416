import { v4 as uuidv4 } from 'uuid'
import type {
  Room, Guest, Booking, Dish, RestaurantOrder, BanquetHall, BanquetBooking,
  FitnessFacility, FacilityReservation, Employee, Shift, CleaningSchedule,
  BanquetServiceAssignment, ChefSchedule, ApprovalRequest, AdjustmentRequest,
  Equipment, MaintenanceWorkOrder, SparePart, EngineeringTeam, Alert,
  DailyStatistics, HeatMapData, FloorZone, PurchaseRequest
} from '@/types'

export class Database {
  private static instance: Database
  private data: {
    rooms: Room[]
    guests: Guest[]
    bookings: Booking[]
    dishes: Dish[]
    restaurantOrders: RestaurantOrder[]
    banquetHalls: BanquetHall[]
    banquetBookings: BanquetBooking[]
    fitnessFacilities: FitnessFacility[]
    facilityReservations: FacilityReservation[]
    employees: Employee[]
    shifts: Shift[]
    cleaningSchedules: CleaningSchedule[]
    banquetServiceAssignments: BanquetServiceAssignment[]
    chefSchedules: ChefSchedule[]
    approvalRequests: ApprovalRequest[]
    adjustmentRequests: AdjustmentRequest[]
    equipment: Equipment[]
    maintenanceWorkOrders: MaintenanceWorkOrder[]
    spareParts: SparePart[]
    engineeringTeams: EngineeringTeam[]
    alerts: Alert[]
    dailyStatistics: DailyStatistics[]
    floorZones: FloorZone[]
    purchaseRequests: PurchaseRequest[]
  }

  private constructor() {
    this.data = {
      rooms: [],
      guests: [],
      bookings: [],
      dishes: [],
      restaurantOrders: [],
      banquetHalls: [],
      banquetBookings: [],
      fitnessFacilities: [],
      facilityReservations: [],
      employees: [],
      shifts: [],
      cleaningSchedules: [],
      banquetServiceAssignments: [],
      chefSchedules: [],
      approvalRequests: [],
      adjustmentRequests: [],
      equipment: [],
      maintenanceWorkOrders: [],
      spareParts: [],
      engineeringTeams: [],
      alerts: [],
      dailyStatistics: [],
      floorZones: [],
      purchaseRequests: []
    }
  }

  static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database()
    }
    return Database.instance
  }

  generateId(): string {
    return uuidv4()
  }

  getAll<K extends keyof typeof this.data>(table: K): typeof this.data[K] {
    const data = this.data[table]
    if (!data) {
      console.warn(`Table ${String(table)} not found, returning empty array`)
      return [] as typeof this.data[K]
    }
    return JSON.parse(JSON.stringify(data))
  }

  getById<K extends keyof typeof this.data>(table: K, id: string): typeof this.data[K][number] | undefined {
    const item = this.data[table].find((item: any) => item.id === id)
    return item ? JSON.parse(JSON.stringify(item)) : undefined
  }

  add<K extends keyof typeof this.data>(table: K, item: Omit<typeof this.data[K][number], 'id'>): typeof this.data[K][number] {
    const newItem = { id: this.generateId(), ...item } as any
    ;(this.data[table] as any[]).push(newItem)
    this.save()
    return JSON.parse(JSON.stringify(newItem))
  }

  update<K extends keyof typeof this.data>(table: K, id: string, updates: Partial<typeof this.data[K][number]>): boolean {
    const index = (this.data[table] as any[]).findIndex((item: any) => item.id === id)
    if (index !== -1) {
      (this.data[table] as any[])[index] = { ...(this.data[table] as any[])[index], ...updates, id }
      this.save()
      return true
    }
    return false
  }

  delete<K extends keyof typeof this.data>(table: K, id: string): boolean {
    const index = (this.data[table] as any[]).findIndex((item: any) => item.id === id)
    if (index !== -1) {
      (this.data[table] as any[]).splice(index, 1)
      this.save()
      return true
    }
    return false
  }

  find<K extends keyof typeof this.data>(table: K, predicate: (item: typeof this.data[K][number]) => boolean): typeof this.data[K] {
    return JSON.parse(JSON.stringify((this.data[table] as any[]).filter(predicate)))
  }

  findOne<K extends keyof typeof this.data>(table: K, predicate: (item: typeof this.data[K][number]) => boolean): typeof this.data[K][number] | undefined {
    const item = (this.data[table] as any[]).find(predicate)
    return item ? JSON.parse(JSON.stringify(item)) : undefined
  }

  bulkAdd<K extends keyof typeof this.data>(table: K, items: Omit<typeof this.data[K][number], 'id'>[]): typeof this.data[K] {
    const newItems = items.map(item => ({ id: this.generateId(), ...item })) as any
    ;(this.data[table] as any[]).push(...newItems)
    this.save()
    return JSON.parse(JSON.stringify(newItems))
  }

  private save(): void {
    try {
      localStorage.setItem('hotel_database', JSON.stringify(this.data))
    } catch (e) {
      console.error('Failed to save database:', e)
    }
  }

  load(): void {
    try {
      const saved = localStorage.getItem('hotel_database')
      if (saved) {
        const savedData = JSON.parse(saved)
        this.data = {
          rooms: [],
          guests: [],
          bookings: [],
          dishes: [],
          restaurantOrders: [],
          banquetHalls: [],
          banquetBookings: [],
          fitnessFacilities: [],
          facilityReservations: [],
          employees: [],
          shifts: [],
          cleaningSchedules: [],
          banquetServiceAssignments: [],
          chefSchedules: [],
          approvalRequests: [],
          adjustmentRequests: [],
          equipment: [],
          maintenanceWorkOrders: [],
          spareParts: [],
          engineeringTeams: [],
          alerts: [],
          dailyStatistics: [],
          floorZones: [],
          purchaseRequests: [],
          ...savedData
        }
      }
    } catch (e) {
      console.error('Failed to load database:', e)
    }
  }

  reset(): void {
    localStorage.removeItem('hotel_database')
    this.data = {
      rooms: [],
      guests: [],
      bookings: [],
      dishes: [],
      restaurantOrders: [],
      banquetHalls: [],
      banquetBookings: [],
      fitnessFacilities: [],
      facilityReservations: [],
      employees: [],
      shifts: [],
      cleaningSchedules: [],
      banquetServiceAssignments: [],
      chefSchedules: [],
      approvalRequests: [],
      adjustmentRequests: [],
      equipment: [],
      maintenanceWorkOrders: [],
      spareParts: [],
      engineeringTeams: [],
      alerts: [],
      dailyStatistics: [],
      floorZones: [],
      purchaseRequests: []
    }
  }

  setInitialData(data: Partial<typeof this.data>): void {
    this.data = { ...this.data, ...data }
    this.save()
  }
}

export const db = Database.getInstance()
