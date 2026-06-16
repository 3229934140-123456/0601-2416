export type RoomType = 'standard' | 'deluxe' | 'suite' | 'presidential'
export type RoomStatus = 'dirty' | 'cleaning' | 'clean' | 'occupied'
export type BookingStatus = 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'
export type BanquetStatus = 'preparing' | 'in_progress' | 'teardown' | 'completed' | 'cancelled'
export type FacilityStatus = 'available' | 'occupied' | 'maintenance'
export type EmployeeRole = 'housekeeper' | 'waiter' | 'chef' | 'manager' | 'engineer' | 'receptionist'
export type ScheduleStatus = 'pending' | 'approved' | 'rejected' | 'adjusted' | 'completed' | 'in_progress'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type WorkOrderStatus = 'open' | 'in_progress' | 'completed' | 'cancelled'
export type AlertType = 'timeout' | 'overcapacity' | 'maintenance' | 'inventory'

export interface Room {
  id: string
  roomNumber: string
  floor: number
  type: RoomType
  status: RoomStatus
  cleaningDuration: number
  price: number
  lastCleanedAt?: string
}

export interface Guest {
  id: string
  name: string
  phone: string
  idCard: string
  vipLevel?: 'silver' | 'gold' | 'platinum'
}

export interface Booking {
  id: string
  guestId: string
  roomId: string
  checkInDate: string
  checkOutDate: string
  status: BookingStatus
  numberOfGuests: number
  totalPrice: number
  deposit: number
  specialRequests?: string
  createdAt: string
  updatedAt: string
}

export interface Dish {
  id: string
  name: string
  price: number
  category: string
  preparationTime: number
}

export interface RestaurantOrder {
  id: string
  tableNumber: string
  guestName?: string
  bookingId?: string
  items: { dishId: string; quantity: number; price: number }[]
  totalAmount: number
  status: 'pending' | 'preparing' | 'served' | 'paid' | 'cancelled'
  createdAt: string
  servedAt?: string
  paidAt?: string
}

export interface BanquetHall {
  id: string
  name: string
  capacity: number
  area: number
  floor: number
  facilities: string[]
}

export interface BanquetBooking {
  id: string
  hallId: string
  customerName: string
  contactPhone: string
  eventType: 'wedding' | 'conference' | 'banquet' | 'meeting' | 'other'
  guestCount: number
  startTime: string
  endTime: string
  menuType?: string
  totalAmount: number
  deposit: number
  status: BanquetStatus
  specialRequirements?: string
  createdAt: string
}

export interface FitnessFacility {
  id: string
  name: string
  type: 'gym' | 'pool' | 'spa' | 'tennis' | 'golf' | 'yoga'
  location: string
  capacity: number
  currentOccupancy: number
  status: FacilityStatus
  operatingHours: { open: string; close: string }
  lastMaintenanceDate?: string
  usageHours: number
}

export interface FacilityReservation {
  id: string
  facilityId: string
  guestId?: string
  guestName: string
  startTime: string
  endTime: string
  status: 'confirmed' | 'in_use' | 'completed' | 'cancelled' | 'no_show'
  numberOfPeople: number
  createdAt: string
}

export interface Employee {
  id: string
  name: string
  role: EmployeeRole
  department: string
  skills: string[]
  phone: string
  hireDate: string
  status: 'active' | 'on_leave' | 'inactive'
}

export interface Shift {
  id: string
  employeeId: string
  date: string
  startTime: string
  endTime: string
  type: 'morning' | 'afternoon' | 'night'
  department: string
  isOvertime: boolean
}

export interface CleaningSchedule {
  id: string
  roomId: string
  employeeId: string
  scheduledDate: string
  startTime: string
  estimatedDuration: number
  priority: 'high' | 'medium' | 'low'
  status: ScheduleStatus
  startedAt?: string
  completedAt?: string
  notes?: string
}

export interface BanquetServiceAssignment {
  id: string
  banquetId: string
  employeeIds: string[]
  role: 'service' | 'catering' | 'technical'
  startTime: string
  endTime: string
  status: ScheduleStatus
  approvalStatus: ApprovalStatus
  approvedBy?: string
  approvedAt?: string
}

export interface ChefSchedule {
  id: string
  employeeId: string
  date: string
  station: string
  startTime: string
  endTime: string
  assignedBanquetId?: string
  assignedRestaurantId?: string
  status: ScheduleStatus
  approvalStatus: ApprovalStatus
}

export interface ApprovalRequest {
  id: string
  type: 'cleaning' | 'banquet_service' | 'chef' | 'adjustment'
  referenceId: string
  requesterId: string
  approverId: string
  department: 'front_office' | 'food_beverage'
  status: ApprovalStatus
  comments?: string
  createdAt: string
  reviewedAt?: string
}

export interface AdjustmentRequest {
  id: string
  scheduleType: 'cleaning' | 'banquet' | 'chef' | 'maintenance'
  scheduleId: string
  employeeId: string
  originalData: Record<string, any>
  requestedChanges: Record<string, any>
  reason: string
  status: 'pending' | 'approved' | 'rejected'
  supervisorId?: string
  supervisorComments?: string
  createdAt: string
  reviewedAt?: string
}

export interface Equipment {
  id: string
  name: string
  type: string
  location: string
  purchaseDate: string
  lastMaintenanceDate?: string
  totalUsageHours: number
  maintenanceInterval: number
  status: 'operational' | 'needs_maintenance' | 'under_maintenance' | 'broken'
}

export interface MaintenanceWorkOrder {
  id: string
  equipmentId: string
  type: 'preventive' | 'corrective' | 'emergency'
  description: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  assignedTeamId: string
  partsUsed: { partId: string; quantity: number }[]
  status: WorkOrderStatus
  createdAt: string
  startedAt?: string
  completedAt?: string
  estimatedCost: number
  actualCost?: number
}

export interface SparePart {
  id: string
  name: string
  sku: string
  category: string
  quantity: number
  reorderLevel: number
  unitPrice: number
  supplier: string
}

export interface PurchaseRequest {
  id: string
  partId: string
  partName: string
  quantity: number
  unitPrice: number
  totalCost: number
  reason: string
  requesterId: string
  approverId?: string
  status: 'pending' | 'approved' | 'rejected' | 'completed'
  createdAt: string
  approvedAt?: string
  completedAt?: string
  comments?: string
}

export interface EngineeringTeam {
  id: string
  name: string
  memberIds: string[]
  specialty: string
}

export interface Alert {
  id: string
  type: AlertType
  severity: 'info' | 'warning' | 'error' | 'critical'
  title: string
  message: string
  relatedId?: string
  relatedType?: string
  isRead: boolean
  createdAt: string
  resolvedAt?: string
}

export interface DailyStatistics {
  id: string
  date: string
  department: string
  revenue: number
  occupancyRate: number
  avgBanquetSpending: number
  equipmentUtilization: Record<string, number>
  roomRevenue: number
  restaurantRevenue: number
  banquetRevenue: number
  facilityRevenue: number
  totalBookings: number
  totalBanquets: number
  totalRestaurantOrders: number
}

export interface HeatMapData {
  zoneId: string
  zoneName: string
  floor: number
  occupancy: number
  maxOccupancy: number
  heatLevel: number
  revenue: number
}

export type FloorZone = {
  id: string
  name: string
  floor: number
  x: number
  y: number
  width: number
  height: number
  type: 'rooms' | 'restaurant' | 'banquet' | 'fitness' | 'lobby' | 'kitchen' | 'admin'
}
