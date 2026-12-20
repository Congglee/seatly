import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'react-email'

interface OtpEmailProps {
  otpCode: string
  title?: string
}

export default function OtpEmail({ otpCode, title = 'Mã xác thực OTP' }: OtpEmailProps) {
  return (
    <Html lang="vi">
      <Head>
        <title>{title}</title>
      </Head>
      <Preview>Mã xác thực Seatly của bạn: {otpCode}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Seatly</Text>
          <Heading style={heading}>{title}</Heading>
          <Text style={paragraph}>Hãy nhập mã xác thực sau vào Seatly:</Text>
          <Section style={codeContainer}>
            <Text style={code}>{otpCode}</Text>
          </Section>
          <Text style={paragraph}>Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email.</Text>
        </Container>
      </Body>
    </Html>
  )
}

const main = {
  backgroundColor: '#f6f7f9',
  fontFamily: 'Helvetica Neue, Helvetica, Arial, sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: '12px',
  margin: '24px auto',
  maxWidth: '480px',
  padding: '32px 24px',
}

const brand = {
  color: '#111827',
  fontSize: '18px',
  fontWeight: 700,
  letterSpacing: '0.02em',
  margin: '0 0 24px',
  textAlign: 'center' as const,
}

const heading = {
  color: '#111827',
  fontSize: '22px',
  fontWeight: 600,
  lineHeight: '28px',
  margin: '0 0 12px',
  textAlign: 'center' as const,
}

const paragraph = {
  color: '#4b5563',
  fontSize: '14px',
  lineHeight: '22px',
  margin: '0 0 8px',
  textAlign: 'center' as const,
}

const codeContainer = {
  backgroundColor: '#f3f4f6',
  borderRadius: '8px',
  margin: '20px auto',
  padding: '4px 16px',
  width: 'fit-content' as const,
}

const code = {
  color: '#111827',
  fontSize: '32px',
  fontWeight: 700,
  letterSpacing: '8px',
  lineHeight: '44px',
  margin: '0',
  textAlign: 'center' as const,
}
