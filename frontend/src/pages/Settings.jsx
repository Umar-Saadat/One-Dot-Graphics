import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/services/api';
import { errorMessage } from '@/utils/format';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Use at least 8 characters'),
});

export default function Settings() {
  const toast = useToast();
  const { can } = useAuth();
  const [settings, setSettings] = useState(null);
  const passwordForm = useForm({ resolver: zodResolver(passwordSchema) });

  useEffect(() => {
    if (can('settings.view')) api.settings().then((response) => setSettings(response.data.data)).catch(() => setSettings({}));
  }, [can]);

  async function saveCompany(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    try {
      const response = await api.saveSettings(data);
      setSettings(response.data.data);
      toast('Settings saved.');
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  async function changePassword(values) {
    try {
      await api.changePassword(values);
      toast('Password updated.');
      passwordForm.reset();
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <article className="card p-5">
        <h1 className="text-2xl font-extrabold">Business settings</h1>
        <p className="mb-4 text-sm text-[var(--muted)]">These details print on invoices.</p>
        {settings && can('settings.update') ? (
          <form className="grid gap-3" onSubmit={saveCompany}>
            {['company_name', 'tagline', 'phone', 'email', 'address', 'tax_rate', 'currency', 'invoice_footer'].map((key) => (
              <label key={key} className="text-sm font-semibold capitalize">{key.replaceAll('_', ' ')}
                <input className="field mt-1" name={key} defaultValue={settings[key] || ''} />
              </label>
            ))}
            <button className="btn btn-primary">Save settings</button>
          </form>
        ) : <p className="text-sm text-[var(--muted)]">You can change your own password below.</p>}
      </article>
      <article className="card p-5">
        <h2 className="text-2xl font-extrabold">Change password</h2>
        <form className="mt-4 grid gap-3" onSubmit={passwordForm.handleSubmit(changePassword)}>
          <label className="text-sm font-semibold">Current password<input className="field mt-1" type="password" {...passwordForm.register('currentPassword')} /></label>
          <label className="text-sm font-semibold">New password<input className="field mt-1" type="password" {...passwordForm.register('newPassword')} />{passwordForm.formState.errors.newPassword && <span className="text-xs text-rose-500">{passwordForm.formState.errors.newPassword.message}</span>}</label>
          <button className="btn btn-primary">Update password</button>
        </form>
      </article>
    </div>
  );
}
