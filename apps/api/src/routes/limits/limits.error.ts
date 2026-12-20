import { ConflictException } from '@nestjs/common'

export const createTableLimitExceededException = (maxTables: number) =>
  new ConflictException({
    code: 'Error.TableLimitExceeded',
    message: `Đã đạt hạn mức ${maxTables} bàn đang hoạt động. Hãy ngưng bớt bàn trước khi tạo hoặc kích hoạt thêm.`,
  })

export const createMenuItemLimitExceededException = (maxMenuItems: number) =>
  new ConflictException({
    code: 'Error.MenuItemLimitExceeded',
    message: `Đã đạt hạn mức ${maxMenuItems} món đang hoạt động. Hãy ẩn bớt món trước khi tạo hoặc kích hoạt thêm.`,
  })

export const createStaffLimitExceededException = (maxStaff: number) =>
  new ConflictException({
    code: 'Error.StaffLimitExceeded',
    message: `Đã đạt hạn mức ${maxStaff} nhân viên đang hoạt động. Hãy ngưng bớt tài khoản trước khi tạo hoặc kích hoạt thêm.`,
  })
