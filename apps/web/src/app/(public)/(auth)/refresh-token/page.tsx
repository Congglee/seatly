import RefreshTokenHandler from '@/app/(public)/(auth)/refresh-token/_components/refresh-token-handler'

interface RefreshTokenProps {
  searchParams: Promise<{ redirect?: string }>
}

export default async function RefreshToken({ searchParams }: RefreshTokenProps) {
  const { redirect } = await searchParams

  return <RefreshTokenHandler redirectTo={redirect} />
}
