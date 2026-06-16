import dayjs from 'dayjs'
import type {
  Room, Guest, Booking, Dish, RestaurantOrder, BanquetHall, BanquetBooking,
  FitnessFacility, FacilityReservation, Employee, Shift, CleaningSchedule,
  BanquetServiceAssignment, ChefSchedule, ApprovalRequest, Equipment,
  MaintenanceWorkOrder, SparePart, EngineeringTeam, Alert, DailyStatistics, FloorZone
} from '@/types'

const now = dayjs()

export const mockRooms: Omit<Room, 'id'>[] = []
for (let floor = 1; floor <= 5; floor++) {
  for (let i = 1; i <= 20; i++) {
    const roomNum = floor * 100 + i
    const types: Room['type'][] = ['standard', 'standard', 'standard', 'deluxe', 'deluxe', 'suite']
    const statuses: Room['status'][] = ['clean', 'occupied', 'dirty', 'cleaning']
    const type = types[Math.floor(Math.random() * types.length)]
    const durations: Record<string, number> = { standard: 30, deluxe: 45, suite: 60, presidential: 90 }
    const prices: Record<string, number> = { standard: 388, deluxe: 588, suite: 1288, presidential: 3888 }
    
    mockRooms.push({
      roomNumber: roomNum.toString(),
      floor,
      type,
      status: statuses[Math.floor(Math.random() * statuses.length)],
      cleaningDuration: durations[type] || 30,
      price: prices[type] || 388,
      lastCleanedAt: now.subtract(Math.random() * 24, 'hour').toISOString()
    })
  }
}

export const mockGuests: Omit<Guest, 'id'>[] = [
  { name: '张三', phone: '13800138001', idCard: '110101199001011234', vipLevel: 'gold' },
  { name: '李四', phone: '13800138002', idCard: '110101199102022345' },
  { name: '王五', phone: '13800138003', idCard: '110101199203033456', vipLevel: 'platinum' },
  { name: '赵六', phone: '13800138004', idCard: '110101199304044567' },
  { name: '陈七', phone: '13800138005', idCard: '110101199405055678', vipLevel: 'silver' },
  { name: '刘八', phone: '13800138006', idCard: '110101199506066789' },
  { name: '周九', phone: '13800138007', idCard: '110101199607077890', vipLevel: 'gold' },
  { name: '吴十', phone: '13800138008', idCard: '110101199708088901' },
  { name: '郑十一', phone: '13800138009', idCard: '110101199809099012' },
  { name: '王十二', phone: '13800138010', idCard: '110101199910100123', vipLevel: 'platinum' }
]

export const mockBookings: Omit<Booking, 'id'>[] = [
  { guestId: 'guest1', roomId: 'room1', checkInDate: now.subtract(1, 'day').format('YYYY-MM-DD'), checkOutDate: now.add(2, 'day').format('YYYY-MM-DD'), status: 'checked_in', numberOfGuests: 2, totalPrice: 1164, deposit: 500, createdAt: now.subtract(7, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest2', roomId: 'room5', checkInDate: now.format('YYYY-MM-DD'), checkOutDate: now.add(3, 'day').format('YYYY-MM-DD'), status: 'confirmed', numberOfGuests: 1, totalPrice: 1764, deposit: 600, createdAt: now.subtract(5, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest3', roomId: 'room10', checkInDate: now.subtract(2, 'day').format('YYYY-MM-DD'), checkOutDate: now.add(1, 'day').format('YYYY-MM-DD'), status: 'checked_in', numberOfGuests: 4, totalPrice: 5152, deposit: 2000, specialRequests: '无烟楼层', createdAt: now.subtract(10, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest4', roomId: 'room15', checkInDate: now.add(1, 'day').format('YYYY-MM-DD'), checkOutDate: now.add(4, 'day').format('YYYY-MM-DD'), status: 'confirmed', numberOfGuests: 2, totalPrice: 1764, deposit: 600, createdAt: now.subtract(3, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest5', roomId: 'room20', checkInDate: now.subtract(3, 'day').format('YYYY-MM-DD'), checkOutDate: now.format('YYYY-MM-DD'), status: 'checked_out', numberOfGuests: 2, totalPrice: 1164, deposit: 500, createdAt: now.subtract(14, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest6', roomId: 'room25', checkInDate: now.format('YYYY-MM-DD'), checkOutDate: now.add(1, 'day').format('YYYY-MM-DD'), status: 'confirmed', numberOfGuests: 3, totalPrice: 588, deposit: 300, createdAt: now.subtract(1, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest7', roomId: 'room30', checkInDate: now.subtract(1, 'day').format('YYYY-MM-DD'), checkOutDate: now.add(5, 'day').format('YYYY-MM-DD'), status: 'checked_in', numberOfGuests: 2, totalPrice: 7728, deposit: 2500, specialRequests: '高层景观', createdAt: now.subtract(20, 'day').toISOString(), updatedAt: now.toISOString() },
  { guestId: 'guest8', roomId: 'room35', checkInDate: now.add(2, 'day').format('YYYY-MM-DD'), checkOutDate: now.add(5, 'day').format('YYYY-MM-DD'), status: 'confirmed', numberOfGuests: 1, totalPrice: 1164, deposit: 400, createdAt: now.subtract(2, 'day').toISOString(), updatedAt: now.toISOString() }
]

export const mockDishes: Omit<Dish, 'id'>[] = [
  { name: '北京烤鸭', price: 298, category: '热菜', preparationTime: 45 },
  { name: '宫保鸡丁', price: 68, category: '热菜', preparationTime: 15 },
  { name: '清蒸鲈鱼', price: 188, category: '热菜', preparationTime: 25 },
  { name: '麻婆豆腐', price: 38, category: '热菜', preparationTime: 10 },
  { name: '凉拌黄瓜', price: 28, category: '凉菜', preparationTime: 5 },
  { name: '口水鸡', price: 58, category: '凉菜', preparationTime: 15 },
  { name: '扬州炒饭', price: 38, category: '主食', preparationTime: 10 },
  { name: '海鲜汤', price: 88, category: '汤类', preparationTime: 20 },
  { name: '红酒牛排', price: 268, category: '西餐', preparationTime: 30 },
  { name: '意大利面', price: 98, category: '西餐', preparationTime: 20 },
  { name: '水果拼盘', price: 68, category: '甜品', preparationTime: 10 },
  { name: '提拉米苏', price: 48, category: '甜品', preparationTime: 5 }
]

export const mockRestaurantOrders: Omit<RestaurantOrder, 'id'>[] = [
  { tableNumber: 'A01', guestName: '张三', bookingId: 'booking1', items: [{ dishId: 'dish1', quantity: 1, price: 298 }, { dishId: 'dish2', quantity: 2, price: 136 }], totalAmount: 434, status: 'served', createdAt: now.subtract(2, 'hour').toISOString(), servedAt: now.subtract(30, 'minute').toISOString() },
  { tableNumber: 'A02', items: [{ dishId: 'dish3', quantity: 1, price: 188 }, { dishId: 'dish8', quantity: 2, price: 176 }], totalAmount: 364, status: 'preparing', createdAt: now.subtract(30, 'minute').toISOString() },
  { tableNumber: 'B05', guestName: '王五', bookingId: 'booking3', items: [{ dishId: 'dish9', quantity: 2, price: 536 }], totalAmount: 536, status: 'paid', createdAt: now.subtract(3, 'hour').toISOString(), servedAt: now.subtract(1, 'hour').toISOString(), paidAt: now.subtract(30, 'minute').toISOString() },
  { tableNumber: 'C03', items: [{ dishId: 'dish10', quantity: 1, price: 98 }, { dishId: 'dish11', quantity: 1, price: 68 }, { dishId: 'dish12', quantity: 2, price: 96 }], totalAmount: 262, status: 'pending', createdAt: now.subtract(5, 'minute').toISOString() },
  { tableNumber: 'A05', guestName: '周九', bookingId: 'booking7', items: [{ dishId: 'dish1', quantity: 1, price: 298 }, { dishId: 'dish7', quantity: 2, price: 76 }], totalAmount: 374, status: 'served', createdAt: now.subtract(1, 'hour').toISOString(), servedAt: now.subtract(15, 'minute').toISOString() }
]

export const mockBanquetHalls: Omit<BanquetHall, 'id'>[] = [
  { name: '水晶宴会厅', capacity: 500, area: 800, floor: 3, facilities: ['LED大屏', '专业音响', '舞台灯光', '升降舞台'] },
  { name: '翡翠会议厅', capacity: 200, area: 400, floor: 3, facilities: ['投影仪', '音响系统', '白板', '视频会议'] },
  { name: '钻石宴会厅', capacity: 300, area: 600, floor: 4, facilities: ['LED大屏', '专业音响', '舞台', '化妆间'] },
  { name: '贵宾会议室A', capacity: 30, area: 80, floor: 2, facilities: ['投影仪', '白板', '茶水服务'] },
  { name: '贵宾会议室B', capacity: 50, area: 120, floor: 2, facilities: ['投影仪', '音响', '白板', '视频会议'] }
]

export const mockBanquetBookings: Omit<BanquetBooking, 'id'>[] = [
  { hallId: 'hall1', customerName: '王氏集团', contactPhone: '13900139001', eventType: 'wedding', guestCount: 350, startTime: now.add(1, 'day').hour(11).minute(0).toISOString(), endTime: now.add(1, 'day').hour(16).minute(0).toISOString(), menuType: '豪华婚宴套餐', totalAmount: 525000, deposit: 150000, status: 'preparing', specialRequirements: '中式婚礼布置', createdAt: now.subtract(30, 'day').toISOString() },
  { hallId: 'hall2', customerName: '科技有限公司', contactPhone: '13900139002', eventType: 'conference', guestCount: 150, startTime: now.add(3, 'day').hour(9).minute(0).toISOString(), endTime: now.add(3, 'day').hour(18).minute(0).toISOString(), menuType: '商务自助午餐', totalAmount: 45000, deposit: 15000, status: 'preparing', specialRequirements: '需要同声传译设备', createdAt: now.subtract(15, 'day').toISOString() },
  { hallId: 'hall3', customerName: '李氏家族', contactPhone: '13900139003', eventType: 'banquet', guestCount: 200, startTime: now.hour(12).minute(0).toISOString(), endTime: now.hour(15).minute(0).toISOString(), menuType: '寿宴套餐', totalAmount: 200000, deposit: 60000, status: 'in_progress', specialRequirements: '寿星特别接待', createdAt: now.subtract(20, 'day').toISOString() },
  { hallId: 'hall4', customerName: '投资公司', contactPhone: '13900139004', eventType: 'meeting', guestCount: 20, startTime: now.add(2, 'day').hour(14).minute(0).toISOString(), endTime: now.add(2, 'day').hour(17).minute(0).toISOString(), totalAmount: 3000, deposit: 1000, status: 'preparing', createdAt: now.subtract(3, 'day').toISOString() },
  { hallId: 'hall1', customerName: '贸易集团', contactPhone: '13900139005', eventType: 'banquet', guestCount: 280, startTime: now.add(5, 'day').hour(18).minute(0).toISOString(), endTime: now.add(5, 'day').hour(22).minute(0).toISOString(), menuType: '年终答谢宴', totalAmount: 420000, deposit: 126000, status: 'preparing', createdAt: now.subtract(10, 'day').toISOString() }
]

export const mockFitnessFacilities: Omit<FitnessFacility, 'id'>[] = [
  { name: '室内恒温游泳池', type: 'pool', location: '6层', capacity: 50, currentOccupancy: 25, status: 'available', operatingHours: { open: '06:00', close: '22:00' }, usageHours: 1560 },
  { name: '健身房', type: 'gym', location: '6层', capacity: 30, currentOccupancy: 12, status: 'available', operatingHours: { open: '06:00', close: '23:00' }, usageHours: 2800 },
  { name: 'SPA水疗中心', type: 'spa', location: '7层', capacity: 15, currentOccupancy: 8, status: 'available', operatingHours: { open: '10:00', close: '23:00' }, usageHours: 1200, lastMaintenanceDate: now.subtract(7, 'day').toISOString() },
  { name: '网球场', type: 'tennis', location: '8层', capacity: 4, currentOccupancy: 2, status: 'available', operatingHours: { open: '07:00', close: '22:00' }, usageHours: 890 },
  { name: '瑜伽室', type: 'yoga', location: '6层', capacity: 20, currentOccupancy: 0, status: 'available', operatingHours: { open: '08:00', close: '21:00' }, usageHours: 560 },
  { name: '迷你高尔夫', type: 'golf', location: '9层', capacity: 10, currentOccupancy: 3, status: 'maintenance', operatingHours: { open: '09:00', close: '21:00' }, usageHours: 420, lastMaintenanceDate: now.toISOString() }
]

export const mockFacilityReservations: Omit<FacilityReservation, 'id'>[] = [
  { facilityId: 'facility1', guestId: 'guest1', guestName: '张三', startTime: now.hour(19).minute(0).toISOString(), endTime: now.hour(20).minute(30).toISOString(), status: 'confirmed', numberOfPeople: 2, createdAt: now.subtract(1, 'day').toISOString() },
  { facilityId: 'facility2', guestName: '李健身', startTime: now.hour(7).minute(0).toISOString(), endTime: now.hour(9).minute(0).toISOString(), status: 'completed', numberOfPeople: 1, createdAt: now.subtract(2, 'day').toISOString() },
  { facilityId: 'facility3', guestId: 'guest3', guestName: '王五', startTime: now.hour(14).minute(0).toISOString(), endTime: now.hour(16).minute(0).toISOString(), status: 'confirmed', numberOfPeople: 2, createdAt: now.subtract(3, 'day').toISOString() },
  { facilityId: 'facility4', guestName: '赵网球', startTime: now.add(1, 'day').hour(10).minute(0).toISOString(), endTime: now.add(1, 'day').hour(12).minute(0).toISOString(), status: 'confirmed', numberOfPeople: 4, createdAt: now.subtract(1, 'day').toISOString() },
  { facilityId: 'facility5', guestId: 'guest7', guestName: '周九', startTime: now.add(2, 'day').hour(18).minute(0).toISOString(), endTime: now.add(2, 'day').hour(19).minute(30).toISOString(), status: 'confirmed', numberOfPeople: 10, createdAt: now.subtract(5, 'day').toISOString() }
]

export const mockEmployees: Omit<Employee, 'id'>[] = [
  { name: '王保洁', role: 'housekeeper', department: '客房部', skills: ['客房清洁', 'VIP服务', '洗衣服务'], phone: '13700137001', hireDate: '2020-03-15', status: 'active' },
  { name: '李清洁', role: 'housekeeper', department: '客房部', skills: ['客房清洁', '公共区域清洁'], phone: '13700137002', hireDate: '2021-05-20', status: 'active' },
  { name: '张服务', role: 'waiter', department: '餐饮部', skills: ['宴会服务', '西餐服务', 'VIP接待'], phone: '13700137003', hireDate: '2019-08-10', status: 'active' },
  { name: '刘服务', role: 'waiter', department: '餐饮部', skills: ['宴会服务', '中餐服务', '酒水服务'], phone: '13700137004', hireDate: '2020-11-25', status: 'active' },
  { name: '陈大厨', role: 'chef', department: '餐饮部', skills: ['粤菜', '川菜', '宴会菜品', '食品雕刻'], phone: '13700137005', hireDate: '2018-02-14', status: 'active' },
  { name: '赵二厨', role: 'chef', department: '餐饮部', skills: ['西餐', '甜点', '烘焙'], phone: '13700137006', hireDate: '2020-06-30', status: 'active' },
  { name: '孙经理', role: 'manager', department: '前厅部', skills: ['酒店管理', '客户关系', '危机处理'], phone: '13700137007', hireDate: '2015-09-01', status: 'active' },
  { name: '周总监', role: 'manager', department: '餐饮部', skills: ['餐饮管理', '成本控制', '菜单设计'], phone: '13700137008', hireDate: '2017-04-15', status: 'active' },
  { name: '钱工程', role: 'engineer', department: '工程部', skills: ['电气维修', '空调维护', '设备巡检'], phone: '13700137009', hireDate: '2019-01-10', status: 'active' },
  { name: '吴维修', role: 'engineer', department: '工程部', skills: ['管道维修', '木工', '油漆'], phone: '13700137010', hireDate: '2021-03-20', status: 'active' },
  { name: '郑接待', role: 'receptionist', department: '前厅部', skills: ['入住登记', '外语', 'VIP接待'], phone: '13700137011', hireDate: '2022-01-05', status: 'active' },
  { name: '冯保洁', role: 'housekeeper', department: '客房部', skills: ['客房清洁', '夜间服务'], phone: '13700137012', hireDate: '2021-08-15', status: 'active' },
  { name: '蒋服务', role: 'waiter', department: '餐饮部', skills: ['宴会服务', '会议服务'], phone: '13700137013', hireDate: '2022-03-10', status: 'active' },
  { name: '韩厨师', role: 'chef', department: '餐饮部', skills: ['日料', '刺身', '寿司'], phone: '13700137014', hireDate: '2020-10-20', status: 'active' },
  { name: '杨工程', role: 'engineer', department: '工程部', skills: ['弱电', '网络', '音响系统'], phone: '13700137015', hireDate: '2019-12-01', status: 'active' }
]

export const mockShifts: Omit<Shift, 'id'>[] = []
for (let i = 0; i < 15; i++) {
  const types: Shift['type'][] = ['morning', 'afternoon', 'night']
  const type = types[i % 3]
  const timeMap: Record<string, { start: string; end: string }> = {
    morning: { start: '07:00', end: '15:00' },
    afternoon: { start: '14:00', end: '22:00' },
    night: { start: '21:00', end: '07:00' }
  }
  const deptMap: Record<string, string> = {
    housekeeper: '客房部', waiter: '餐饮部', chef: '餐饮部',
    manager: '行政部', engineer: '工程部', receptionist: '前厅部'
  }
  mockShifts.push({
    employeeId: `emp${i + 1}`,
    date: now.format('YYYY-MM-DD'),
    startTime: timeMap[type].start,
    endTime: timeMap[type].end,
    type,
    department: deptMap[mockEmployees[i].role] || '行政部',
    isOvertime: Math.random() > 0.8
  })
}

export const mockCleaningSchedules: Omit<CleaningSchedule, 'id'>[] = []
const dirtyRooms = mockRooms.filter(r => r.status === 'dirty' || r.status === 'cleaning')
for (let i = 0; i < dirtyRooms.length && i < 6; i++) {
  const priorities: CleaningSchedule['priority'][] = ['high', 'medium', 'low']
  const statuses: CleaningSchedule['status'][] = ['pending', 'approved', 'in_progress']
  mockCleaningSchedules.push({
    roomId: `room${i + 1}`,
    employeeId: `emp${(i % 3) + 1}`,
    scheduledDate: now.format('YYYY-MM-DD'),
    startTime: now.hour(9 + i).minute(0).toISOString(),
    estimatedDuration: dirtyRooms[i].cleaningDuration,
    priority: priorities[Math.floor(Math.random() * priorities.length)],
    status: statuses[Math.floor(Math.random() * statuses.length)],
    startedAt: i < 2 ? now.hour(9 + i).minute(0).toISOString() : undefined,
    completedAt: i === 0 ? now.hour(10).minute(0).toISOString() : undefined
  })
}

export const mockBanquetServiceAssignments: Omit<BanquetServiceAssignment, 'id'>[] = [
  { banquetId: 'banquet1', employeeIds: ['emp3', 'emp4', 'emp13'], role: 'service', startTime: now.add(1, 'day').hour(9).minute(0).toISOString(), endTime: now.add(1, 'day').hour(17).minute(0).toISOString(), status: 'pending', approvalStatus: 'pending' },
  { banquetId: 'banquet3', employeeIds: ['emp3', 'emp4'], role: 'catering', startTime: now.hour(10).minute(0).toISOString(), endTime: now.hour(16).minute(0).toISOString(), status: 'in_progress', approvalStatus: 'approved', approvedBy: 'emp8', approvedAt: now.subtract(1, 'day').toISOString() },
  { banquetId: 'banquet2', employeeIds: ['emp13', 'emp4'], role: 'technical', startTime: now.add(3, 'day').hour(8).minute(0).toISOString(), endTime: now.add(3, 'day').hour(19).minute(0).toISOString(), status: 'pending', approvalStatus: 'pending' }
]

export const mockChefSchedules: Omit<ChefSchedule, 'id'>[] = [
  { employeeId: 'emp5', date: now.format('YYYY-MM-DD'), station: '热菜间-粤菜', startTime: '09:00', endTime: '18:00', assignedBanquetId: 'banquet3', status: 'in_progress', approvalStatus: 'approved' },
  { employeeId: 'emp6', date: now.format('YYYY-MM-DD'), station: '西饼房', startTime: '08:00', endTime: '17:00', status: 'approved', approvalStatus: 'approved' },
  { employeeId: 'emp14', date: now.format('YYYY-MM-DD'), station: '日料档', startTime: '11:00', endTime: '20:00', status: 'approved', approvalStatus: 'approved' },
  { employeeId: 'emp5', date: now.add(1, 'day').format('YYYY-MM-DD'), station: '热菜间-粤菜', startTime: '09:00', endTime: '18:00', assignedBanquetId: 'banquet1', status: 'pending', approvalStatus: 'pending' },
  { employeeId: 'emp6', date: now.add(1, 'day').format('YYYY-MM-DD'), station: '西饼房', startTime: '06:00', endTime: '15:00', assignedBanquetId: 'banquet1', status: 'pending', approvalStatus: 'pending' }
]

export const mockApprovalRequests: Omit<ApprovalRequest, 'id'>[] = [
  { type: 'cleaning', referenceId: 'cleaning1', requesterId: 'emp1', approverId: 'emp7', department: 'front_office', status: 'pending', createdAt: now.subtract(2, 'hour').toISOString() },
  { type: 'banquet_service', referenceId: 'assignment1', requesterId: 'emp3', approverId: 'emp8', department: 'food_beverage', status: 'pending', createdAt: now.subtract(1, 'hour').toISOString() },
  { type: 'chef', referenceId: 'chef4', requesterId: 'emp5', approverId: 'emp8', department: 'food_beverage', status: 'pending', createdAt: now.subtract(30, 'minute').toISOString() },
  { type: 'adjustment', referenceId: 'adjust1', requesterId: 'emp2', approverId: 'emp7', department: 'front_office', status: 'approved', comments: '同意调整', createdAt: now.subtract(1, 'day').toISOString(), reviewedAt: now.subtract(20, 'hour').toISOString() }
]

export const mockEquipment: Omit<Equipment, 'id'>[] = [
  { name: '中央空调主机-1号', type: 'HVAC', location: '机房-1层', purchaseDate: '2018-06-15', totalUsageHours: 35000, maintenanceInterval: 500, status: 'operational' },
  { name: '电梯-客梯1', type: 'Elevator', location: '主塔楼', purchaseDate: '2018-06-20', totalUsageHours: 42000, maintenanceInterval: 720, status: 'operational', lastMaintenanceDate: now.subtract(20, 'day').toISOString() },
  { name: '电梯-客梯2', type: 'Elevator', location: '主塔楼', purchaseDate: '2018-06-20', totalUsageHours: 41500, maintenanceInterval: 720, status: 'needs_maintenance' },
  { name: '发电机组-1号', type: 'Power', location: '机房-1层', purchaseDate: '2018-05-10', totalUsageHours: 1200, maintenanceInterval: 1000, status: 'operational' },
  { name: '消防喷淋系统', type: 'Safety', location: '全楼', purchaseDate: '2018-07-01', totalUsageHours: 0, maintenanceInterval: 2160, status: 'needs_maintenance', lastMaintenanceDate: now.subtract(100, 'day').toISOString() },
  { name: 'LED大屏-水晶宴会厅', type: 'AudioVisual', location: '3层水晶宴会厅', purchaseDate: '2019-01-15', totalUsageHours: 2500, maintenanceInterval: 500, status: 'operational' },
  { name: '专业音响系统-翡翠厅', type: 'AudioVisual', location: '3层翡翠会议厅', purchaseDate: '2019-02-20', totalUsageHours: 1800, maintenanceInterval: 500, status: 'operational' },
  { name: '厨房冷库-A区', type: 'Refrigeration', location: '1层厨房', purchaseDate: '2018-08-10', totalUsageHours: 45000, maintenanceInterval: 720, status: 'under_maintenance' },
  { name: '泳池循环过滤系统', type: 'Pool', location: '6层泳池', purchaseDate: '2018-09-01', totalUsageHours: 38000, maintenanceInterval: 360, status: 'operational' },
  { name: '锅炉-1号', type: 'Boiler', location: '机房-1层', purchaseDate: '2018-06-25', totalUsageHours: 28000, maintenanceInterval: 1000, status: 'operational' }
]

export const mockMaintenanceWorkOrders: Omit<MaintenanceWorkOrder, 'id'>[] = [
  { equipmentId: 'equip3', type: 'preventive', description: '电梯2号例行维保，检查钢丝绳和制动系统', priority: 'medium', assignedTeamId: 'team1', partsUsed: [], status: 'open', createdAt: now.subtract(1, 'hour').toISOString(), estimatedCost: 2000 },
  { equipmentId: 'equip8', type: 'corrective', description: '厨房冷库A区制冷效果下降，需检查压缩机和冷媒', priority: 'high', assignedTeamId: 'team2', partsUsed: [{ partId: 'part1', quantity: 1 }, { partId: 'part3', quantity: 2 }], status: 'in_progress', createdAt: now.subtract(5, 'hour').toISOString(), startedAt: now.subtract(3, 'hour').toISOString(), estimatedCost: 8000 },
  { equipmentId: 'equip5', type: 'preventive', description: '消防喷淋系统季度巡检和压力测试', priority: 'medium', assignedTeamId: 'team3', partsUsed: [], status: 'open', createdAt: now.subtract(2, 'day').toISOString(), estimatedCost: 1500 },
  { equipmentId: 'equip1', type: 'preventive', description: '中央空调主机年度维保，清洁冷凝器和检查电气', priority: 'low', assignedTeamId: 'team1', partsUsed: [{ partId: 'part2', quantity: 4 }], status: 'completed', createdAt: now.subtract(10, 'day').toISOString(), startedAt: now.subtract(8, 'day').toISOString(), completedAt: now.subtract(7, 'day').toISOString(), estimatedCost: 12000, actualCost: 11500 }
]

export const mockSpareParts: Omit<SparePart, 'id'>[] = [
  { name: '空调压缩机润滑油', sku: 'HVAC-001', category: 'HVAC', quantity: 50, reorderLevel: 20, unitPrice: 128, supplier: '空调设备有限公司' },
  { name: '空调过滤器', sku: 'HVAC-002', category: 'HVAC', quantity: 30, reorderLevel: 15, unitPrice: 85, supplier: '空调设备有限公司' },
  { name: '制冷剂R407C', sku: 'HVAC-003', category: 'HVAC', quantity: 15, reorderLevel: 10, unitPrice: 450, supplier: '制冷剂供应商' },
  { name: '电梯曳引机油', sku: 'ELV-001', category: 'Elevator', quantity: 20, reorderLevel: 8, unitPrice: 280, supplier: '电梯配件公司' },
  { name: 'LED显示屏电源模块', sku: 'AV-001', category: 'AudioVisual', quantity: 10, reorderLevel: 5, unitPrice: 680, supplier: '电子科技公司' },
  { name: '水泵机械密封件', sku: 'PLM-001', category: 'Plumbing', quantity: 25, reorderLevel: 10, unitPrice: 156, supplier: '水泵配件公司' },
  { name: '温度传感器', sku: 'CNT-001', category: 'Control', quantity: 40, reorderLevel: 15, unitPrice: 220, supplier: '自动化设备公司' },
  { name: '压力变送器', sku: 'CNT-002', category: 'Control', quantity: 12, reorderLevel: 5, unitPrice: 850, supplier: '自动化设备公司' }
]

export const mockEngineeringTeams: Omit<EngineeringTeam, 'id'>[] = [
  { name: '空调暖通组', memberIds: ['emp9', 'emp10'], specialty: 'HVAC/给排水' },
  { name: '电气控制组', memberIds: ['emp9', 'emp15'], specialty: '电气/弱电/控制' },
  { name: '综合维修组', memberIds: ['emp10', 'emp15'], specialty: '土木/装饰/综合' }
]

export const mockAlerts: Omit<Alert, 'id'>[] = [
  { type: 'timeout', severity: 'warning', title: '客房清洁超时', message: '105号房清洁已超过预计时间15分钟', relatedId: 'cleaning2', relatedType: 'cleaning_schedule', isRead: false, createdAt: now.subtract(15, 'minute').toISOString() },
  { type: 'maintenance', severity: 'error', title: '设备维保逾期', message: '客梯2号已超过维保周期3天，请尽快安排', relatedId: 'equip3', relatedType: 'equipment', isRead: false, createdAt: now.subtract(1, 'hour').toISOString() },
  { type: 'inventory', severity: 'warning', title: '库存预警', message: '制冷剂R407C库存已接近警戒线', relatedId: 'part3', relatedType: 'spare_part', isRead: false, createdAt: now.subtract(2, 'hour').toISOString() },
  { type: 'overcapacity', severity: 'info', title: '康体设施接近满员', message: '健身房当前人数已达容量的80%', relatedId: 'facility2', relatedType: 'facility', isRead: true, createdAt: now.subtract(3, 'hour').toISOString() },
  { type: 'timeout', severity: 'critical', title: '宴会撤场超时', message: '钻石宴会厅撤场超时，可能影响下一场宴会准备', relatedId: 'banquet3', relatedType: 'banquet', isRead: false, createdAt: now.subtract(5, 'minute').toISOString() }
]

export const mockDailyStatistics: Omit<DailyStatistics, 'id'>[] = []
for (let i = 29; i >= 0; i--) {
  const date = now.subtract(i, 'day').format('YYYY-MM-DD')
  const occRate = 65 + Math.random() * 25
  mockDailyStatistics.push({
    date,
    department: '整体',
    revenue: Math.floor(80000 + Math.random() * 120000),
    occupancyRate: Math.round(occRate * 10) / 10,
    avgBanquetSpending: Math.floor(2000 + Math.random() * 3000),
    equipmentUtilization: { 'HVAC': 75 + Math.random() * 15, 'Elevator': 80 + Math.random() * 10, 'AV': 40 + Math.random() * 30 },
    roomRevenue: Math.floor(30000 + Math.random() * 50000),
    restaurantRevenue: Math.floor(15000 + Math.random() * 25000),
    banquetRevenue: Math.floor(25000 + Math.random() * 60000),
    facilityRevenue: Math.floor(5000 + Math.random() * 15000),
    totalBookings: Math.floor(40 + Math.random() * 30),
    totalBanquets: Math.floor(1 + Math.random() * 4),
    totalRestaurantOrders: Math.floor(30 + Math.random() * 40)
  })
}

export const mockFloorZones: Omit<FloorZone, 'id'>[] = [
  { name: '大堂接待区', floor: 1, x: 50, y: 50, width: 300, height: 200, type: 'lobby' },
  { name: '中餐厅', floor: 1, x: 400, y: 50, width: 350, height: 250, type: 'restaurant' },
  { name: '西餐厅', floor: 1, x: 50, y: 300, width: 300, height: 200, type: 'restaurant' },
  { name: '厨房区域', floor: 1, x: 400, y: 350, width: 250, height: 150, type: 'kitchen' },
  { name: '会议楼层', floor: 2, x: 50, y: 50, width: 700, height: 400, type: 'banquet' },
  { name: '宴会厅A', floor: 3, x: 50, y: 50, width: 400, height: 300, type: 'banquet' },
  { name: '宴会厅B', floor: 3, x: 500, y: 50, width: 250, height: 300, type: 'banquet' },
  { name: '宴会厅C', floor: 4, x: 50, y: 50, width: 700, height: 350, type: 'banquet' },
  { name: '客房楼层-标准', floor: 5, x: 50, y: 50, width: 700, height: 350, type: 'rooms' },
  { name: '客房楼层-豪华', floor: 6, x: 50, y: 50, width: 400, height: 350, type: 'rooms' },
  { name: '健身中心', floor: 6, x: 500, y: 50, width: 250, height: 350, type: 'fitness' },
  { name: 'SPA水疗', floor: 7, x: 50, y: 50, width: 700, height: 350, type: 'fitness' },
  { name: '行政办公区', floor: 8, x: 50, y: 50, width: 700, height: 350, type: 'admin' },
  { name: '总统套房', floor: 9, x: 50, y: 50, width: 700, height: 350, type: 'rooms' }
]
