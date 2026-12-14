import { mockDishImages, mockPaymentQrUrl } from '@/constants/mock-images'
import { MockDishStatus, MockOrderStatus, MockRole, MockTableStatus } from '@/constants/type'
import type { MockAccountType, MockGuestType } from '@/schemas/account.schema'
import type { MockDishType } from '@/schemas/dish.schema'
import type { MockOrderType } from '@/schemas/order.schema'
import type { MockTableType } from '@/schemas/table.schema'
import type { MockDashboardIndicatorResType } from '@/schemas/dashboard.schema'
import type { MockCreateGuestQrPaymentResType } from '@/schemas/payment.schema'

// Fixed timestamp so the mock UI renders the same data on the server and client.
const now = new Date('2026-12-13T06:30:00+07:00')
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString()
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

export const mockCurrentAccount: MockAccountType = {
  id: 'acc-owner',
  name: 'Nguyễn Minh Anh',
  email: 'owner@seatly.vn',
  role: MockRole.Owner,
  avatar: null,
  ownerId: null,
  createdAt: daysAgo(180),
  updatedAt: daysAgo(1),
}

export const mockAccounts: MockAccountType[] = [
  mockCurrentAccount,
  {
    id: 'acc-employee-1',
    name: 'Trần Thu Hà',
    email: 'thuha@seatly.vn',
    role: MockRole.Employee,
    avatar: null,
    ownerId: 'acc-owner',
    createdAt: daysAgo(90),
    updatedAt: daysAgo(2),
  },
  {
    id: 'acc-employee-2',
    name: 'Lê Quốc Bảo',
    email: 'quocbao@seatly.vn',
    role: MockRole.Employee,
    avatar: null,
    ownerId: 'acc-owner',
    createdAt: daysAgo(45),
    updatedAt: daysAgo(3),
  },
]

export const mockGuests: MockGuestType[] = [
  { id: 'guest-1', name: 'Phạm Gia Hân', tableNumber: 3, createdAt: daysAgo(1), updatedAt: minutesAgo(10) },
  { id: 'guest-2', name: 'Đỗ Nhật Nam', tableNumber: 5, createdAt: daysAgo(1), updatedAt: minutesAgo(22) },
  { id: 'guest-3', name: 'Vũ Hoàng Yến', tableNumber: 2, createdAt: daysAgo(1), updatedAt: minutesAgo(40) },
  { id: 'guest-4', name: 'Bùi Anh Tuấn', tableNumber: 7, createdAt: daysAgo(1), updatedAt: minutesAgo(62) },
  { id: 'guest-5', name: 'Ngô Thanh Mai', tableNumber: 1, createdAt: daysAgo(1), updatedAt: minutesAgo(80) },
]

export const mockTables: MockTableType[] = [
  {
    number: 1,
    capacity: 4,
    status: MockTableStatus.Available,
    token: 'table-1-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(1),
    isOccupied: false,
  },
  {
    number: 2,
    capacity: 2,
    status: MockTableStatus.Reserved,
    token: 'table-2-token',
    createdAt: daysAgo(120),
    updatedAt: minutesAgo(40),
    isOccupied: true,
    occupiedAt: minutesAgo(40),
  },
  {
    number: 3,
    capacity: 4,
    status: MockTableStatus.Available,
    token: 'table-3-token',
    createdAt: daysAgo(120),
    updatedAt: minutesAgo(10),
    isOccupied: true,
    occupiedAt: minutesAgo(10),
  },
  {
    number: 4,
    capacity: 6,
    status: MockTableStatus.Hidden,
    token: 'table-4-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(2),
    isOccupied: false,
  },
  {
    number: 5,
    capacity: 4,
    status: MockTableStatus.Reserved,
    token: 'table-5-token',
    createdAt: daysAgo(120),
    updatedAt: minutesAgo(22),
    isOccupied: true,
    occupiedAt: minutesAgo(22),
  },
  {
    number: 6,
    capacity: 2,
    status: MockTableStatus.Available,
    token: 'table-6-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(1),
    isOccupied: false,
  },
  {
    number: 7,
    capacity: 8,
    status: MockTableStatus.Available,
    token: 'table-7-token',
    createdAt: daysAgo(120),
    updatedAt: minutesAgo(62),
    isOccupied: true,
    occupiedAt: minutesAgo(62),
  },
  {
    number: 8,
    capacity: 4,
    status: MockTableStatus.Available,
    token: 'table-8-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(1),
    isOccupied: false,
  },
  {
    number: 9,
    capacity: 2,
    status: MockTableStatus.Hidden,
    token: 'table-9-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(5),
    isOccupied: false,
  },
  {
    number: 10,
    capacity: 6,
    status: MockTableStatus.Available,
    token: 'table-10-token',
    createdAt: daysAgo(120),
    updatedAt: daysAgo(1),
    isOccupied: false,
  },
]

const dishSeed = [
  {
    name: 'Cánh gà chiên',
    price: 89000,
    description: 'Cánh gà chiên giòn, phủ sốt phô mai và tiêu đen.',
    image: mockDishImages.friedChicken,
  },
  {
    name: 'Bánh cua',
    price: 129000,
    description: 'Bánh cua hấp, ăn kèm sốt mayonnaise chanh.',
    image: mockDishImages.crabCake,
  },
  {
    name: 'Tôm cocktail',
    price: 149000,
    description: 'Tôm cocktail tươi, sốt muối tiêu và rau thơm.',
    image: mockDishImages.shrimpCocktail,
  },
  {
    name: 'Cá măng sốt tỏi',
    price: 189000,
    description: 'Cá măng áp chảo, sốt tỏi dầu và thì là.',
    image: mockDishImages.fishWithGarlic,
  },
  {
    name: 'Tôm đỏ áp chảo',
    price: 219000,
    description: 'Tôm đỏ áp chảo bơ tỏi, dùng với cơm trắng.',
    image: mockDishImages.searedShrimp,
  },
  {
    name: 'Bò lúc lắc',
    price: 249000,
    description: 'Bò wagyu lúc lắc, tiêu đen, hành tây và ớt chuông.',
    image: mockDishImages.shakingBeef,
  },
  {
    name: 'Mì xào hải sản',
    price: 159000,
    description: 'Mì trứng xào tôm, mực và rau cải.',
    image: mockDishImages.seafoodNoodles,
  },
  {
    name: 'Cơm chiên dương châu',
    price: 99000,
    description: 'Cơm chiên trứng, xúc xích và rau củ.',
    image: mockDishImages.friedRice,
  },
  {
    name: 'Gỏi cuốn tôm thịt',
    price: 69000,
    description: 'Gỏi cuốn tươi, sốt tương đậu phộng.',
    image: mockDishImages.springRolls,
  },
  {
    name: 'Chè ba màu',
    price: 39000,
    description: 'Chè ba màu đậu đỏ, đậu xanh và thạch.',
    image: mockDishImages.threeColorDessert,
  },
  {
    name: 'Trà đào cam sả',
    price: 45000,
    description: 'Trà đào, cam vàng và sả tươi.',
    image: mockDishImages.peachTea,
  },
  {
    name: 'Nước ép dưa hấu',
    price: 39000,
    description: 'Dưa hấu tươi ép, thêm chanh và bạc hà.',
    image: mockDishImages.watermelonJuice,
  },
]

export const mockDishes: MockDishType[] = dishSeed.map((dish, index) => ({
  id: `dish-${index + 1}`,
  ...dish,
  status: index === 8 ? MockDishStatus.Unavailable : index === 10 ? MockDishStatus.Hidden : MockDishStatus.Available,
  createdAt: daysAgo(60 - index),
  updatedAt: daysAgo(1),
}))

const byDish = (index: number) => mockDishes[index]
const byGuest = (index: number) => mockGuests[index]
const handler = (index: number) => mockAccounts[index % mockAccounts.length]

const buildOrder = (
  index: number,
  dishIndex: number,
  guestIndex: number,
  status: (typeof MockOrderStatus)[keyof typeof MockOrderStatus],
  minutes: number,
): MockOrderType => {
  const dish = byDish(dishIndex)
  const guest = byGuest(guestIndex)

  return {
    id: `order-${index}`,
    guestId: guest.id,
    guest,
    tableNumber: guest.tableNumber,
    dishSnapshotId: `snapshot-${dish.id}`,
    dishSnapshot: {
      id: `snapshot-${dish.id}`,
      name: dish.name,
      price: dish.price,
      image: dish.image,
      description: dish.description,
      status: dish.status,
      dishId: dish.id,
      createdAt: dish.createdAt,
      updatedAt: dish.updatedAt,
    },
    quantity: (index % 3) + 1,
    orderHandlerId: handler(index).id,
    paymentId: status === MockOrderStatus.Paid ? `payment-${index}` : null,
    orderHandler: handler(index),
    status,
    createdAt: minutesAgo(minutes),
    updatedAt: minutesAgo(Math.max(1, minutes - 4)),
  }
}

export const mockOrders: MockOrderType[] = [
  buildOrder(1, 0, 0, MockOrderStatus.Pending, 8),
  buildOrder(2, 1, 1, MockOrderStatus.Processing, 20),
  buildOrder(3, 2, 0, MockOrderStatus.Delivered, 40),
  buildOrder(4, 3, 0, MockOrderStatus.Paid, 60),
  buildOrder(5, 4, 4, MockOrderStatus.Rejected, 80),
  buildOrder(6, 5, 0, MockOrderStatus.Pending, 5),
  buildOrder(7, 6, 1, MockOrderStatus.Processing, 15),
  buildOrder(8, 7, 2, MockOrderStatus.Delivered, 35),
]

export const mockDashboardStats = {
  revenue: 12_500_000,
  guests: 45,
  orders: 32,
  activeTables: 8,
}

export const mockRevenueData = [
  { date: '01/12', revenue: 15_000_000 },
  { date: '02/12', revenue: 12_000_000 },
  { date: '03/12', revenue: 8_000_000 },
  { date: '04/12', revenue: 8_000_000 },
  { date: '05/12', revenue: 10_000_000 },
  { date: '06/12', revenue: 14_000_000 },
  { date: '07/12', revenue: 18_000_000 },
]

export const mockDishRanking = mockDishes.slice(0, 5).map((dish, index) => ({
  id: dish.id,
  name: dish.name,
  orders: 120 - index * 15,
  image: dish.image,
  description: dish.description,
}))

export const mockDashboardData: MockDashboardIndicatorResType = {
  data: {
    revenue: mockDashboardStats.revenue,
    guestCount: mockDashboardStats.guests,
    orderCount: mockDashboardStats.orders,
    servingTableCount: mockDashboardStats.activeTables,
    dishIndicator: mockDishRanking.map((dish) => ({
      id: dish.id,
      name: dish.name,
      price: mockDishes.find((item) => item.id === dish.id)?.price ?? 0,
      description: dish.description,
      image: dish.image,
      status: MockDishStatus.Available,
      successOrders: dish.orders,
    })),
    revenueByDate: mockRevenueData,
  },
  message: 'Lấy chỉ số tổng quan thành công',
}

export interface MockNotification {
  id: string
  title: string
  message: string
  timestamp: string
  read: boolean
  type: 'order' | 'reservation' | 'system'
}

export const mockNotifications: MockNotification[] = [
  {
    id: 'notif-1',
    title: 'Đơn hàng mới',
    message: 'Bàn 12 vừa thêm 2 bánh cua',
    timestamp: '2 phút trước',
    read: false,
    type: 'order',
  },
  {
    id: 'notif-2',
    title: 'Đặt bàn mới',
    message: 'Khách hàng Nguyễn Văn Hùng đặt bàn cho 4 người lúc 19:00 ngày mai',
    timestamp: '15 phút trước',
    read: false,
    type: 'reservation',
  },
  {
    id: 'notif-3',
    title: 'Đơn đã thanh toán',
    message: 'Bàn 8 đã thanh toán 2.450.000đ',
    timestamp: '1 giờ trước',
    read: true,
    type: 'order',
  },
  {
    id: 'notif-4',
    title: 'Cập nhật hệ thống',
    message: 'Phiên bản 1.2.0 đã sẵn sàng với báo cáo doanh thu cải tiến',
    timestamp: '3 giờ trước',
    read: true,
    type: 'system',
  },
  {
    id: 'notif-5',
    title: 'Hủy đặt bàn',
    message: 'Bàn 6 lúc 18:30 đã được khách hàng hủy',
    timestamp: '5 giờ trước',
    read: true,
    type: 'reservation',
  },
]

export const mockPayment: MockCreateGuestQrPaymentResType = {
  message: 'Tạo mã QR thanh toán thành công',
  data: {
    paymentId: 'payment-demo',
    code: 'SEATLY-DEMO',
    amount: 245000,
    qrUrl: mockPaymentQrUrl,
    expiresAt: new Date(now.getTime() + 15 * 60_000).toISOString(),
    bankAccount: '0123456789',
    bankCode: 'VCB',
    unpaidOrderCount: 3,
    hasProcessingOrders: true,
  },
}

export const mockGuestsForDialog = mockGuests
export const mockTablesForDialog = mockTables
export const mockDishesForDialog = mockDishes
