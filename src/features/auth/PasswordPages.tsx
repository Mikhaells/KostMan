import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Mail, Send } from 'lucide-react'
import { api, errorMessage } from '../../lib/api'
import { useAuthStore } from '../../store/auth'
import { Button, Field, Input, PasswordInput } from '../../components/ui'
import AuthLayout from './AuthLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const status = useQuery({
    queryKey: ['app-status'],
    queryFn: () => api.get<{ mail_configured: boolean }>('/app/status'),
  })
  const mailWarning = process.env.NODE_ENV !== 'production' && status.data?.mail_configured === false
  const mutation = useMutation({
    mutationFn: () => api.post('/auth/forgot-password', { email }),
  })
  return (
    <AuthLayout
      title="Lupa password"
      subtitle="Masukkan email akun Anda, kami akan mengirim tautan reset."
      footer={<Link to="/login" className="font-semibold text-brand-600 hover:underline">Kembali ke login</Link>}
    >
      {mailWarning && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Mode development: <code>RESEND_API_KEY</code> belum diisi, jadi email tidak akan benar-benar dikirim.
        </div>
      )}
      {mutation.isSuccess ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
          <CheckCircle2 className="mb-2 h-6 w-6" />
          {mailWarning
            ? 'Permintaan dicatat, tetapi email tidak dikirim karena email belum dikonfigurasi.'
            : 'Jika email terdaftar, tautan reset password sudah dikirim. Silakan cek inbox Anda.'}
        </div>
      ) : (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); mutation.mutate() }}>
          {mutation.isError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{errorMessage(mutation.error)}</span>
            </div>
          )}
          <Field label="Email" required><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required /></Field>
          <Button type="submit" className="w-full" loading={mutation.isPending}><Send className="h-4 w-4" /> Kirim tautan reset</Button>
        </form>
      )}
    </AuthLayout>
  )
}

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const setUser = useAuthStore((state) => state.setUser)
  const logout = useAuthStore((state) => state.logout)
  const user = useAuthStore((state) => state.user)
  const [oldPassword, setOldPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')

  const mutation = useMutation({
    mutationFn: () => api.post('/auth/change-password', {
      old_password: oldPassword, new_password: password,
    }),
    onSuccess: () => {
      if (user) setUser({ ...user, password_rotation_required: false })
      navigate(user?.role === 'tenant' ? '/portal' : '/dashboard', { replace: true })
    },
  })

  return (
    <AuthLayout
      title="Ganti password sementara"
      subtitle="Password sementara harus diganti sebelum melanjutkan."
      footer={<button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => { logout(); navigate('/login', { replace: true }) }}>Keluar</button>}
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (password !== confirm) {
            setLocalError('Konfirmasi password tidak sama')
            return
          }
          setLocalError('')
          mutation.mutate()
        }}
      >
        {(localError || mutation.isError) && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{localError || errorMessage(mutation.error)}</span>
          </div>
        )}
        <Field label="Password sementara" required>
          <PasswordInput value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        <Field label="Password baru" required hint="Minimal 8 karakter, huruf + angka">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Field label="Konfirmasi password baru" required>
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Button type="submit" className="w-full" loading={mutation.isPending}>Simpan password baru</Button>
      </form>
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [localError, setLocalError] = useState('')
  const token = params.get('token') ?? ''

  const mutation = useMutation({
    mutationFn: () => api.post('/auth/reset-password', { token, password }),
    onSuccess: () => navigate('/login', { replace: true }),
  })

  return (
    <AuthLayout
      title="Atur ulang password"
      subtitle="Buat password baru yang kuat untuk akun Anda."
      footer={<Link to="/login" className="font-semibold text-brand-600 hover:underline">Kembali ke login</Link>}
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (password !== confirm) {
            setLocalError('Konfirmasi password tidak sama')
            return
          }
          setLocalError('')
          mutation.mutate()
        }}
      >
        {(localError || mutation.isError) && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{localError || errorMessage(mutation.error)}</span>
          </div>
        )}
        {!token && <p className="text-sm text-amber-700">Tautan reset tidak ditemukan. Gunakan tautan dari email reset Anda.</p>}
        <Field label="Password baru" required hint="Minimal 8 karakter, huruf + angka">
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </Field>
        <Field label="Konfirmasi password" required>
          <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} required />
        </Field>
        <Button type="submit" className="w-full" loading={mutation.isPending}><Mail className="h-4 w-4" /> Simpan password</Button>
      </form>
    </AuthLayout>
  )
}
