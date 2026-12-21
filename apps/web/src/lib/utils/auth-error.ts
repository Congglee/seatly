import { HttpError } from '@/lib/http'

// Server responses stay in English; user-facing messages are mapped to Vietnamese on the client.
const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'Error.InvalidCredentials': 'Email hoặc mật khẩu không đúng.',
  'Error.InactiveMembership': 'Tài khoản đã bị ngưng hoạt động.',
  'Error.RestaurantSuspended': 'Quán đang tạm ngưng hoạt động.',
  'Error.TooManyLoginAttempts': 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ít phút.',
  'Error.InvalidRefreshToken': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Error.RefreshTokenConflict': 'Phiên đăng nhập đang được làm mới. Vui lòng thử lại.',
  'Error.Unauthorized': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Invalid login request body.': 'Dữ liệu đăng nhập không hợp lệ.',
  'Unable to reach the authentication service. Please try again.': 'Không thể kết nối máy chủ. Vui lòng thử lại.',
  'Login failed.': 'Đăng nhập thất bại. Vui lòng thử lại.',
  'Unable to load account profile.': 'Không thể tải thông tin tài khoản. Vui lòng thử lại.',
  'Missing refresh token.': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Session expired.': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'Session refresh conflict.': 'Phiên đăng nhập đang được làm mới. Vui lòng thử lại.',
  'Unable to refresh session.': 'Không thể làm mới phiên đăng nhập. Vui lòng đăng nhập lại.',
  'Session restore timeout.': 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
}

const getPayloadMessage = (error: HttpError): string | null => {
  const { message, errors } = error.payload

  if (typeof message === 'string' && AUTH_ERROR_MESSAGES[message]) {
    return AUTH_ERROR_MESSAGES[message]
  }

  if (errors?.length) {
    const mappedError = errors.find((item) => item.message && AUTH_ERROR_MESSAGES[item.message])
    if (mappedError?.message) {
      return AUTH_ERROR_MESSAGES[mappedError.message]
    }
  }

  return null
}

export const getAuthErrorMessage = (error: unknown): string => {
  if (error instanceof HttpError) {
    if (error.status === 429) {
      return AUTH_ERROR_MESSAGES['Error.TooManyLoginAttempts']
    }

    if (error.status === 401) {
      return getPayloadMessage(error) ?? AUTH_ERROR_MESSAGES['Error.InvalidCredentials']
    }

    if (error.status === 403) {
      return getPayloadMessage(error) ?? 'Bạn không có quyền thực hiện thao tác này.'
    }

    if (error.status === 422) {
      return getPayloadMessage(error) ?? 'Dữ liệu nhập vào không hợp lệ.'
    }

    if (error.status === 0 || error.status >= 500) {
      return 'Không thể kết nối máy chủ. Vui lòng thử lại.'
    }

    return getPayloadMessage(error) ?? 'Đã xảy ra lỗi. Vui lòng thử lại.'
  }

  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
