import { createZodDto } from 'nestjs-zod'
import { restaurantLimitsResSchema } from './limits.model'

export class RestaurantLimitsResDTO extends createZodDto(restaurantLimitsResSchema) {}
