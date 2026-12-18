import { Test, TestingModule } from '@nestjs/testing'
import { AppController } from './app.controller'

describe('AppController', () => {
  let controller: AppController

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile()

    controller = module.get<AppController>(AppController)
  })

  it('returns a healthy response', () => {
    const health = controller.getHealth()

    expect(health.status).toBe('ok')
    expect(health.service).toBe('seatly-api')
    expect(Number.isNaN(Date.parse(health.timestamp))).toBe(false)
  })
})
