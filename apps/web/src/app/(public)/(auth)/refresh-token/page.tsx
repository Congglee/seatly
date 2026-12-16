import RefreshTokenHandler from '@/app/(public)/(auth)/refresh-token/_components/refresh-token-handler'

interface RefreshTokenPageProps {
  searchParams: Promise<{ redirect?: string }>
}

export default async function RefreshToken({ searchParams }: RefreshTokenPageProps) {
  const { redirect } = await searchParams

  return <RefreshTokenHandler redirectTo={redirect} />
}
