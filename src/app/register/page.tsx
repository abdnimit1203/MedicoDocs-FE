import type { Metadata } from 'next'
import { AuthForm } from '@/components/AuthForm'

export const metadata: Metadata = {
  title: 'Create a free account',
  description: 'Start keeping your family’s prescriptions and lab reports in one place. MedicoDocs is free to use.',
  alternates: { canonical: '/register' },
}

export default function RegisterPage() {
  return <AuthForm mode="register" />
}
