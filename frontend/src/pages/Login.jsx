import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Logo } from '@/components/common/Logo';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';
import { errorMessage } from '@/utils/format';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
});

export default function Login() {
  const { login } = useAuth();
  const reduceMotion = useReducedMotion();
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [notice, setNotice] = useState('');
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { remember: true },
  });

  async function onSubmit(values) {
    setFormError('');
    setNotice('');
    try {
      await login(values.email, values.password, values.remember);
    } catch (error) {
      setFormError(errorMessage(error, 'Could not log in.'));
    }
  }

  async function requestReset() {
    setFormError('');
    setNotice('');
    const email = getValues('email');
    if (!email) {
      setFormError('Enter your email first.');
      return;
    }
    try {
      const response = await api.forgotPassword(email);
      setNotice(response.data.message);
      setForgot(false);
    } catch (error) {
      setFormError(errorMessage(error, 'Could not send the request.'));
    }
  }

  return (
    <div className="odg-login">
      <section className="odg-login-brand" aria-hidden="false">
        <div className="relative flex items-center gap-3">
          <Logo size={42} />
          <div>
            <p className="text-[15px] font-semibold tracking-tight">One Dot Graphics</p>
            <p className="text-[12px] text-white/60">Printing and graphics</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <div className="odg-login-sheet" aria-hidden="true">
            <span style={{ width: 210, height: 132, left: 18, top: 28, transform: 'rotate(-8deg)' }} />
            <span style={{ width: 210, height: 132, left: 78, top: 16, transform: 'rotate(4deg)', background: 'rgba(255,255,255,0.1)' }} />
            <span style={{ width: 196, height: 118, left: 96, top: 28, background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.28)' }}>
              <i className="absolute left-4 top-4 h-3 w-3 rounded-full border border-white/50" />
              <i className="absolute bottom-5 left-4 right-4 h-px bg-white/25" />
              <i className="absolute bottom-9 left-4 right-10 h-px bg-white/15" />
              <i className="absolute right-4 top-4 h-8 w-8 rounded-md bg-[#4f7cff]/70" />
            </span>
          </div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#b9c9ff]">Design · Print · Deliver</p>
          <h1 className="mt-3">The shop, from quote to finished job.</h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-white/70">
            One Dot Graphics keeps customers, print jobs, stock, and invoices in one workspace for the team in Wah Cantt.
          </p>
        </div>

        <p className="relative text-[13px] text-white/55">Wah Cantt, Pakistan</p>
      </section>

      <section className="grid place-items-center px-4 py-8 sm:px-6">
        <motion.form
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          onSubmit={handleSubmit(onSubmit)}
          className="w-full max-w-[400px] rounded-2xl border border-[#e6ebf2] bg-white px-6 py-7 shadow-[0_18px_50px_rgba(16,25,43,0.08)]"
        >
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Logo size={36} />
            <div>
              <p className="text-[14px] font-semibold text-[#142033]">One Dot Graphics</p>
              <p className="text-[12px] text-[#5e6b80]">Wah Cantt, Pakistan</p>
            </div>
          </div>

          <h2 className="text-[22px] font-semibold tracking-tight text-[#142033]">Welcome Back</h2>
          <p className="mt-1 text-[13px] text-[#5e6b80]">Access your One Dot Graphics workspace.</p>

          <label className="mt-6 block text-[13px] font-medium text-[#142033]">
            Email
            <input className="odg-login-input mt-1.5" type="email" autoComplete="username" {...register('email')} />
            {errors.email && <span className="mt-1 block text-[12px] text-[#d64545]">{errors.email.message}</span>}
          </label>

          <label className="mt-4 block text-[13px] font-medium text-[#142033]">
            Password
            <span className="relative mt-1.5 block">
              <input className="odg-login-input pr-11" type={showPassword ? 'text' : 'password'} autoComplete="current-password" {...register('password')} />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5e6b80]" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
            {errors.password && <span className="mt-1 block text-[12px] text-[#d64545]">{errors.password.message}</span>}
          </label>

          <div className="mt-4 flex items-center justify-between text-[13px]">
            <label className="flex items-center gap-2 text-[#142033]">
              <input type="checkbox" className="h-3.5 w-3.5 accent-[#2f5fe0]" {...register('remember')} />
              Remember me
            </label>
            <button type="button" className="font-medium text-[#2f5fe0] hover:text-[#244fcc]" onClick={() => setForgot((value) => !value)}>Forgot password</button>
          </div>

          {forgot && (
            <div className="mt-4 rounded-xl bg-[#f4f6f9] px-3 py-3 text-[13px] text-[#142033]">
              <p>Ask an administrator to reset this account. No password is sent by email.</p>
              <button type="button" className="mt-3 h-8 rounded-lg border border-[#e3e8ef] bg-white px-3 text-[12px] font-semibold" onClick={requestReset}>Request reset</button>
            </div>
          )}
          {notice && <p className="mt-3 text-[13px] font-medium text-[#0f9f6e]" role="status">{notice}</p>}
          {formError && <p className="mt-3 text-[13px] font-medium text-[#d64545]" role="alert">{formError}</p>}

          <button className="odg-login-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : null}
            {isSubmitting ? 'Logging in' : 'Login'}
          </button>
        </motion.form>
      </section>
    </div>
  );
}
