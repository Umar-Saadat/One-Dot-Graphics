import { useState } from 'react';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { errorMessage } from '@/utils/format';

export default function Profile() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });

  async function submit(event) {
    event.preventDefault();
    try {
      await api.changePassword(form);
      toast('Password updated.');
      setForm({ currentPassword: '', newPassword: '' });
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#356AE6]">Account</p>
        <h1 className="text-3xl font-extrabold">My profile</h1>
      </div>
      <article className="card space-y-1 p-5 text-sm">
        <p className="text-lg font-extrabold">{user?.name}</p>
        <p className="text-[var(--muted)]">{user?.email}</p>
        <p className="text-[var(--muted)]">{user?.roleLabel}</p>
      </article>
      <form className="card space-y-3 p-5" onSubmit={submit}>
        <h2 className="font-extrabold">Change password</h2>
        <label className="text-sm">Current password
          <input className="field mt-1" type="password" value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} required />
        </label>
        <label className="text-sm">New password
          <input className="field mt-1" type="password" minLength={8} value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} required />
        </label>
        <button className="btn btn-primary" type="submit">Update password</button>
      </form>
    </div>
  );
}
