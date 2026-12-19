import { Injectable } from '@nestjs/common'
import type { ReactNode } from 'react'
import { Resend } from 'resend'
import envConfig from '../config'
import { MailNotConfiguredException, MailSendFailedException } from '../error'

export type SendEmailInput = {
  to: string | string[]
  subject: string
  replyTo?: string
} & ({ react: ReactNode } | { html: string } | { text: string })

@Injectable()
export class EmailService {
  private resend: Resend | null = null

  private getResend() {
    if (!envConfig.RESEND_API_KEY) {
      throw MailNotConfiguredException
    }

    if (!this.resend) {
      this.resend = new Resend(envConfig.RESEND_API_KEY)
    }

    return this.resend
  }

  async sendEmail(input: SendEmailInput) {
    const from = envConfig.MAIL_FROM

    if (!from) {
      throw MailNotConfiguredException
    }

    const resend = this.getResend()
    const base = {
      from,
      to: input.to,
      subject: input.subject,
      ...(input.replyTo !== undefined ? { replyTo: input.replyTo } : {}),
    }
    let result

    try {
      if ('react' in input) {
        result = await resend.emails.send({ ...base, react: input.react })
      } else if ('html' in input) {
        result = await resend.emails.send({ ...base, html: input.html })
      } else {
        result = await resend.emails.send({ ...base, text: input.text })
      }
    } catch {
      throw MailSendFailedException
    }

    if (!result || result.error || !result.data) {
      throw MailSendFailedException
    }

    return result.data
  }
}
