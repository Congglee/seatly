import type { UploadImageResType } from '@seatly/shared'
import { http } from '@/lib/http'

const uploadsApi = {
  uploadImage: (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return http.post<UploadImageResType>('/api/uploads/images', formData)
  },
}

export default uploadsApi
