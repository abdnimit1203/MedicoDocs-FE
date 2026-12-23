import React from 'react'
import { FaFacebook, FaGithub, FaInstagram, FaLinkedin } from 'react-icons/fa6'

const LINKS = [
  { href: 'https://www.facebook.com/abd.nimit', label: 'Facebook', Icon: FaFacebook },
  { href: 'https://www.instagram.com/abd_nimit', label: 'Instagram', Icon: FaInstagram },
  { href: 'https://github.com/abdnimit1203', label: 'GitHub', Icon: FaGithub },
  { href: 'https://www.linkedin.com/in/abdullah-ibne-ali', label: 'LinkedIn', Icon: FaLinkedin },
]

export function Footer() {
  return (
    <footer className="border-t border-line bg-white px-4 py-6 text-sm text-muted">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-center sm:text-left">
          MedicoDocs keeps records. It does not give medical advice. Made by{' '}
          <a href="https://abdullah-ibne-ali.netlify.app/" target="_blank" rel="noopener noreferrer" className="font-semibold text-rx hover:underline underline-offset-4">
            Abdullah Ibne Ali
          </a>
          , © {new Date().getFullYear()}
        </p>
        <div className="flex">
          {LINKS.map(({ href, label, Icon }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="icon-btn">
              <Icon className="w-[18px] h-[18px]" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
