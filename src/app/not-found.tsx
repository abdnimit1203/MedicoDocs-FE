import Link from 'next/link'
import { Brand } from '@/components/Brand'

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
      <Brand />
      <h1 className="mt-8 text-2xl font-bold">This page does not exist</h1>
      <p className="mt-1 text-muted">The address may be old or mistyped.</p>
      <Link href="/" className="btn-primary mt-5">Go to the home page</Link>
    </main>
  )
}
