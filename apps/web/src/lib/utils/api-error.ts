import { HttpError } from '@/lib/http'

const API_ERROR_MESSAGES: Record<string, string> = {
  'Error.InvalidQrToken': 'Mã QR không hợp lệ hoặc bàn đã ngừng hoạt động.',
  'Error.TableInactive': 'Bàn này đang tạm ngưng hoạt động.',
  'Error.RestaurantSuspended': 'Quán đang tạm ngưng hoạt động.',
  'Error.InactiveMembership': 'Tài khoản đã bị vô hiệu hoá hoặc không còn quyền truy cập.',
  'Error.SessionNotFound': 'Phiên phục vụ không tồn tại.',
  'Error.SessionClosed': 'Phiên phục vụ đã đóng.',
  'Error.BillTabNotFound': 'Nhóm thanh toán không tồn tại. Vui lòng quét lại mã QR trên bàn.',
  'Error.BillTabClosed': 'Nhóm thanh toán đã đóng. Vui lòng quét lại mã QR trên bàn nếu muốn mở nhóm mới.',
  'Error.SessionAlreadyOpen': 'Bàn này đã có phiên đang mở.',
  'Error.SessionAlreadyAtTable': 'Phiên đang ở bàn này rồi.',
  'Error.TableOccupied': 'Bàn đích đang có phiên mở. Vui lòng chọn bàn khác.',
  'Error.MissingGuestSessionToken': 'Vui lòng quét mã QR tại bàn để chọn hoặc tạo nhóm.',
  'Error.InvalidGuestSessionToken': 'Nhóm thanh toán không hợp lệ hoặc đã hết hạn. Vui lòng quét lại mã QR trên bàn.',
  'Error.SameBillTab': 'Món đã thuộc nhóm này rồi.',
  'Error.OrderItemNotMovable': 'Không thể chuyển món đã huỷ hoặc bị từ chối sang nhóm khác.',
  'Error.TableNotFound': 'Không tìm thấy bàn.',
  'Error.TableNameExists': 'Tên bàn đã được sử dụng cho một bàn đang hoạt động.',
  'Error.TableStatusForbidden': 'Chỉ chủ quán mới có thể ngưng hoặc kích hoạt bàn.',
  'Error.TableHasOpenSession': 'Không thể ngưng bàn đang có phiên mở.',
  'Error.AccountNotFound': 'Không tìm thấy tài khoản nhân viên.',
  'Error.EmailAlreadyExists': 'Email này đã được sử dụng bởi một tài khoản khác.',
  'Error.CannotModifyOwnAccess': 'Không thể tự thay đổi vai trò hoặc trạng thái của tài khoản đang đăng nhập.',
  'Error.LastOwnerRequired': 'Quán phải còn ít nhất một chủ quán đang hoạt động.',
  'Error.OwnerAlreadyExists': 'Quán đã có chủ quán đang hoạt động.',
  'Error.StaffLimitExceeded': 'Đã đạt hạn mức nhân viên đang hoạt động.',
  'Error.MenuCategoryNotFound': 'Không tìm thấy danh mục.',
  'Error.MenuCategoryNotEmpty': 'Không thể xoá danh mục đang có món.',
  'Error.MenuItemNotFound': 'Không tìm thấy món.',
  'Error.MenuOptionNotFound': 'Không tìm thấy tuỳ chọn.',
  'Error.MenuOptionInUse': 'Không thể xoá tuỳ chọn đã được sử dụng trong đơn.',
  'Error.MenuItemVisibilityForbidden': 'Chỉ chủ quán mới có thể ẩn hoặc hiện món.',
  'Error.MenuItemStatusConflict': 'Món vừa được người khác cập nhật trạng thái. Vui lòng tải lại và thử lại.',
  'Error.MenuItemUnavailable': 'Món này vừa hết hoặc không còn phục vụ. Vui lòng chọn món khác.',
  'Error.MenuOptionUnavailable': 'Tuỳ chọn của món không còn hợp lệ. Vui lòng chọn lại.',
  'Error.OrderItemNotFound': 'Không tìm thấy món trong đơn.',
  'Error.OrderItemStatusConflict': 'Món vừa được người khác cập nhật trạng thái. Vui lòng tải lại và thử lại.',
  'Error.OrderItemReasonRequired': 'Vui lòng nhập lý do từ chối hoặc huỷ món.',
  'Error.UploadFileRequired': 'Vui lòng chọn ảnh để tải lên.',
  'Error.UploadFileTypeInvalid': 'Chỉ cho phép ảnh JPG, PNG hoặc WEBP.',
  'Error.UploadFileTooLarge': 'Ảnh vượt quá giới hạn dung lượng. Tối đa 4MB cho mỗi ảnh.',
  'Error.UploadStorageNotConfigured': 'Dịch vụ lưu trữ ảnh chưa được cấu hình.',
  'Error.UploadStorageFailed': 'Không thể tải ảnh lên. Vui lòng thử lại.',
  'File too large': 'Ảnh vượt quá giới hạn dung lượng. Tối đa 4MB cho mỗi ảnh.',
  'Error.ServiceRequestNotFound': 'Không tìm thấy yêu cầu.',
  'Error.ServiceRequestStatusConflict': 'Yêu cầu vừa được cập nhật. Vui lòng tải lại và thử lại.',
  'Error.ReconciliationNoteRequired': 'Vui lòng nhập lý do khi số tiền thực nhận thiếu hoặc thừa so với hóa đơn.',
  'Error.ReconciliationNoteNotAllowed': 'Không nhập lý do điều chỉnh khi thanh toán đủ.',
  'Error.PaymentAlreadyExists': 'Nhóm này đã có thanh toán.',
  'Error.PaymentAccountUnavailable': 'Quán chưa bật hoặc chưa cấu hình tài khoản nhận tiền VietQR.',
  'Error.PaymentQrRequired': 'Vui lòng tạo mã QR VietQR trước khi xác nhận thanh toán.',
  'Error.PaymentQrInvalid': 'Mã QR thanh toán không còn hiệu lực. Vui lòng tạo lại mã QR.',
  'Error.PaymentQrNotFound': 'Không tìm thấy mã QR thanh toán.',
  'Error.PaymentQrAmountInvalid': 'Không thể tạo mã QR cho hóa đơn không có món nào.',
  'Error.PaymentQrTransferPending':
    'Còn giao dịch VietQR khách đã báo chuyển khoản đang chờ đối chiếu. Vui lòng xử lý trước khi thay đổi tài khoản nhận tiền hoặc tạo mã QR mới.',
  'Error.BillChanged': 'Hóa đơn đã thay đổi. Vui lòng kiểm tra lại trước khi xác nhận thanh toán.',
  'Error.PaymentUnderReview':
    'Nhóm đang có giao dịch chuyển khoản chờ xử lý. Vui lòng chờ chủ quán đối soát trước khi thu tiền hoặc đóng nhóm.',
  'Error.OrderingPaused': 'Đã nhận đủ tiền thanh toán cho nhóm. Tạm khóa gọi thêm món cho tới khi giao xong.',
  'Error.PaymentReviewNotFound': 'Không tìm thấy giao dịch cần đối soát.',
  'Error.PaymentReviewConflict': 'Giao dịch này đã được xử lý. Vui lòng tải lại danh sách.',
  'Error.PaymentReviewNotApplicable':
    'Không thể ghi nhận giao dịch này cho nhóm hiện tại. Kiểm tra lại bàn, tài khoản nhận tiền hoặc trạng thái nhóm.',
  'Error.InvalidSepaySignature': 'Chữ ký thông báo thanh toán không hợp lệ.',
  'Error.InvalidSepayPayload': 'Dữ liệu giao dịch thanh toán không hợp lệ.',
  'Error.SepayNotConfigured': 'Tích hợp thanh toán SePay chưa được cấu hình.',
  'Error.PaymentAmountLimitExceeded': 'Tổng tiền vượt giới hạn hệ thống có thể ghi nhận.',
  'Error.OrderAmountLimitExceeded': 'Tổng tiền nhóm vượt giới hạn hệ thống có thể ghi nhận.',
  'Error.CashierShiftAlreadyOpen': 'Đang có ca thu ngân mở. Vui lòng chốt ca hiện tại trước khi mở ca mới.',
  'Error.CashierShiftNotFound': 'Không tìm thấy ca thu ngân.',
  'Error.CashierShiftAlreadyClosed': 'Ca thu ngân này đã được chốt.',
  'Error.CashierShiftCloseForbidden': 'Chỉ người mở ca hoặc chủ quán được chốt ca này.',
  'Error.CashierShiftDifferenceReasonRequired':
    'Vui lòng nhập lý do khi tiền mặt kiểm đếm lệch so với tiền mặt dự kiến.',
  'Error.CashierShiftDifferenceReasonNotAllowed': 'Không nhập lý do điều chỉnh khi tiền mặt kiểm đếm khớp.',
  'Error.CashierShiftAmountLimitExceeded': 'Tổng tiền trong ca vượt giới hạn hệ thống có thể ghi nhận.',
  'Error.Forbidden': 'Bạn không có quyền thực hiện thao tác này.',
  'Error.InvalidAccessToken': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.MissingAccessToken': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.Unauthorized': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.InvalidCredentials': 'Email hoặc mật khẩu không đúng.',
  'Error.InvalidRefreshToken': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.RefreshTokenConflict': 'Phiên đăng nhập đang được làm mới. Vui lòng thử lại.',
  'Error.TooManyLoginAttempts': 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ít phút.',
  'Error.NotFound': 'Không tìm thấy dữ liệu.',
  'Error.VersionConflict': 'Dữ liệu vừa được cập nhật ở nơi khác. Vui lòng tải lại và thử lại.',
  'Error.InvalidPassword': 'Mật khẩu hiện tại không đúng.',
  'Session expired.': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Session refresh conflict.': 'Phiên đăng nhập đang được làm mới. Vui lòng thử lại.',
  'Session restore timeout.': 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
  'Guest session not found.': 'Vui lòng quét mã QR tại bàn để chọn hoặc tạo nhóm.',
  'Guest tab not found.': 'Vui lòng quét mã QR tại bàn để chọn hoặc tạo nhóm.',
  'Invalid request body.': 'Dữ liệu gửi lên không hợp lệ.',
  'Unable to reach the backend service. Please try again.': 'Không thể kết nối máy chủ. Vui lòng thử lại.',
  'Unable to reach the authentication service. Please try again.': 'Không thể kết nối máy chủ. Vui lòng thử lại.',
  'Unable to open table session.': 'Không thể mở phiên cho bàn. Vui lòng thử lại.',
  'Unable to open payment tab.': 'Không thể mở nhóm thanh toán. Vui lòng thử lại.',
  'Unable to load guest session.': 'Không thể tải thông tin nhóm thanh toán. Vui lòng thử lại.',
  'Unable to load guest tab.': 'Không thể tải thông tin nhóm thanh toán. Vui lòng thử lại.',
  'Unable to load table information.': 'Không thể tải thông tin bàn. Vui lòng thử lại.',
}

const VIETNAMESE_PATTERN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i

const getPayloadMessage = (payload: unknown): string | null => {
  if (typeof payload === 'string') {
    if (API_ERROR_MESSAGES[payload]) {
      return API_ERROR_MESSAGES[payload]
    }

    if (payload.startsWith('Error.')) {
      return null
    }

    return VIETNAMESE_PATTERN.test(payload) ? payload : null
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const message = getPayloadMessage(item)
      if (message) return message
    }
    return null
  }

  if (payload && typeof payload === 'object') {
    if ('message' in payload) {
      const message = getPayloadMessage((payload as { message?: unknown }).message)
      if (message) return message
    }

    if ('errors' in payload) {
      return getPayloadMessage((payload as { errors?: unknown }).errors)
    }
  }

  return null
}

export const getApiErrorMessage = (error: unknown) => {
  if (error instanceof HttpError) {
    const mapped = getPayloadMessage(error.payload)

    if (mapped) {
      return mapped
    }

    if (error.status === 0 || error.status >= 500) {
      return 'Không thể kết nối máy chủ. Vui lòng thử lại.'
    }

    if (error.status === 401) {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
    }

    if (error.status === 403) {
      return 'Bạn không có quyền thực hiện thao tác này.'
    }

    if (error.status === 404) {
      return 'Không tìm thấy dữ liệu.'
    }

    if (error.status === 413) {
      return 'Ảnh vượt quá giới hạn dung lượng. Tối đa 4MB cho mỗi ảnh.'
    }

    if (error.status === 422) {
      return 'Dữ liệu nhập vào không hợp lệ.'
    }

    if (error.status === 429) {
      return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.'
    }

    return 'Đã xảy ra lỗi. Vui lòng thử lại.'
  }

  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
