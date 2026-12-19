import { Controller, Get } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { RestaurantLimitsResDTO } from './limits.dto'
import { LimitsService } from './limits.service'

@Controller('settings/limits')
export class LimitsController {
  constructor(private readonly limitsService: LimitsService) {}

  @Get()
  @Roles(StaffRole.OWNER)
  @ZodSerializerDto(RestaurantLimitsResDTO)
  getLimits(@ActiveUser('restaurantId') restaurantId: string) {
    return this.limitsService.getLimits(restaurantId)
  }
}
