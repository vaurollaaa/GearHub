import { useState } from 'react'

function EyeIcon({ off }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  )
}

export default function AuthField({ label, id, type, ...props }) {
  const isPassword = type === 'password'
  const [visible, setVisible] = useState(false)

  return (
    <div>
      <label htmlFor={id} className="block text-lg font-semibold text-black">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && visible ? 'text' : type}
          className={`mt-1 w-full border-0 border-b border-neutral-500 bg-transparent py-2 text-base text-black placeholder:text-neutral-400 focus:border-b-2 focus:border-brand-blue focus:outline-none ${
            isPassword ? 'pr-10' : ''
          }`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
            className="absolute right-0 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100"
          >
            <EyeIcon off={visible} />
          </button>
        )}
      </div>
    </div>
  )
}
