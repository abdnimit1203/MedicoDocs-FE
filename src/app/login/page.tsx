import type { Metadata } from 'next'
import { AuthForm } from '@/components/AuthForm'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to MedicoDocs to open your family’s prescriptions and lab reports.',
  alternates: { canonical: '/login' },
}

export default function LoginPage() {
  return <AuthForm mode="login" />
}
