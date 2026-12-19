import { Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { Roles } from '../../shared/decorators/roles.decorator'
import { UploadImageResDTO } from './uploads.dto'
import { MAX_MENU_IMAGE_SIZE } from './uploads.model'
import { UploadsService } from './uploads.service'

@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('images')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(UploadImageResDTO)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_MENU_IMAGE_SIZE, files: 1 },
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File | undefined) {
    return this.uploadsService.uploadMenuImage(file)
  }
}
