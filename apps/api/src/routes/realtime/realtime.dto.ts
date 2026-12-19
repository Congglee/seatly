import { createZodDto } from 'nestjs-zod'
import { realtimeTokenResSchema } from './realtime.model'

export class RealtimeTokenResDTO extends createZodDto(realtimeTokenResSchema) {}
