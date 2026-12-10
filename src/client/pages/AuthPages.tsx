import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bolt, Eye, EyeOff, ShieldCheck, Zap } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from '../../shared/validation';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../services/api';

const registrationFormSchema = registerSchema.extend({ confirmPassword: z.string().min(1, 'Confirm your password.') }).refine((values) => values.password === values.confirmPassword, {
  message: 'Passwords do not match.', path: ['confirmPassword'],
});
type RegistrationForm = z.infer<typeof registrationFormSchema>;

function AuthAside({ register = false }: { register?: boolean }) {
  return <aside className="auth-aside">
    <Link to="/login" aria-label="Watt-Wise login"><span className="brand"><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><span className="brand-wordmark">Watt<span>-</span>Wise</span></span></Link>
    <div className="auth-copy">
      <span className="auth-overline"><Bolt size={14} fill="currentColor" /> A clearer view of home energy</span>
      <h1>{register ? 'Make every estimate more useful.' : 'Understand the energy behind your home.'}</h1>
      <p>Organize appliance assumptions, estimate electricity use and costs, and keep your household comparisons consistent.</p>
    </div>
    <div className="auth-aside-bottom"><ShieldCheck size={15} /> Your appliance details stay private to your account.</div>
  </aside>;
}

function PasswordField({ label, id, error, ...props }: { label: string; id: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return <div className="field"><label htmlFor={id}>{label}</label><div className="password-wrap"><input id={id} type={visible ? 'text' : 'password'} autoComplete={id === 'password' ? 'current-password' : 'new-password'} aria-invalid={Boolean(error)} {...props} /><button type="button" className="password-toggle" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{error && <span className="field-error">{error}</span>}</div>;
}

export function LoginPage() {
  const { signIn } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { username: '', password: '' } });

  async function submit(values: LoginInput) {
    setServerError('');
    try {
      await signIn(values);
      showToast('You are signed in.');
      navigate('/', { replace: true });
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to connect to the server.';
      setServerError(message);
    }
  }

  return <div className="auth-page"><AuthAside /><main className="auth-form-side"><div className="auth-form-wrap">
    <span className="auth-overline"><Bolt size={14} /> HOUSEHOLD ENERGY ESTIMATES</span>
    <h2>Welcome back</h2><p>Sign in to review your household estimates.</p>
    <form className="auth-form" onSubmit={form.handleSubmit(submit)} noValidate>
      {serverError && <div className="form-error" role="alert">{serverError}</div>}
      <div className="field"><label htmlFor="username">Username</label><input id="username" autoComplete="username" placeholder="Your username" aria-invalid={Boolean(form.formState.errors.username)} {...form.register('username')} />{form.formState.errors.username && <span className="field-error">{form.formState.errors.username.message}</span>}</div>
      <PasswordField id="password" label="Password" placeholder="Enter your password" error={form.formState.errors.password?.message} {...form.register('password')} />
      <button className="button button-primary auth-submit" type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? <><span className="spinner" /> Signing in…</> : 'Log in'}</button>
    </form>
    <div className="auth-switch">New to Watt-Wise? <Link to="/register">Create an account</Link></div>
    <div className="auth-footer-note"><ShieldCheck size={14} /> Estimates are based on the appliance details and assumptions you provide.</div>
  </div></main></div>;
}

export function RegisterPage() {
  const { signUp } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const form = useForm<RegistrationForm>({ resolver: zodResolver(registrationFormSchema), defaultValues: { fullName: '', username: '', phoneNumber: '', password: '', confirmPassword: '' } });

  async function submit(values: RegistrationForm) {
    setServerError('');
    const input: RegisterInput = { fullName: values.fullName, username: values.username, phoneNumber: values.phoneNumber, password: values.password };
    try {
      await signUp(input);
      showToast('Your account was created.');
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Unable to connect to the server.');
    }
  }

  return <div className="auth-page"><AuthAside register /><main className="auth-form-side"><div className="auth-form-wrap">
    <span className="auth-overline"><Bolt size={14} /> START YOUR HOUSEHOLD ESTIMATE</span>
    <h2>Create your account</h2><p>Keep appliance assumptions and reports private to your household.</p>
    <form className="auth-form" onSubmit={form.handleSubmit(submit)} noValidate>
      {serverError && <div className="form-error" role="alert">{serverError}</div>}
      <div className="field"><label htmlFor="fullName">Full name</label><input id="fullName" autoComplete="name" placeholder="e.g. Ayesha Khan" aria-invalid={Boolean(form.formState.errors.fullName)} {...form.register('fullName')} />{form.formState.errors.fullName && <span className="field-error">{form.formState.errors.fullName.message}</span>}</div>
      <div className="field"><label htmlFor="registerUsername">Username</label><input id="registerUsername" autoComplete="username" placeholder="Choose a username" aria-invalid={Boolean(form.formState.errors.username)} {...form.register('username')} />{form.formState.errors.username && <span className="field-error">{form.formState.errors.username.message}</span>}</div>
      <div className="field"><label htmlFor="phoneNumber">Phone number</label><input id="phoneNumber" autoComplete="tel" inputMode="tel" placeholder="03XXXXXXXXX" aria-invalid={Boolean(form.formState.errors.phoneNumber)} {...form.register('phoneNumber')} /><span className="field-hint">Pakistani mobile number, for example 03XXXXXXXXX.</span>{form.formState.errors.phoneNumber && <span className="field-error">{form.formState.errors.phoneNumber.message}</span>}</div>
      <PasswordField id="registerPassword" label="Password" autoComplete="new-password" placeholder="At least 10 characters" error={form.formState.errors.password?.message} {...form.register('password')} />
      <PasswordField id="confirmPassword" label="Confirm password" autoComplete="new-password" placeholder="Enter your password again" error={form.formState.errors.confirmPassword?.message} {...form.register('confirmPassword')} />
      <button className="button button-primary auth-submit" type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? <><span className="spinner" /> Creating account…</> : 'Create account'}</button>
    </form>
    <div className="auth-switch">Already have an account? <Link to="/login">Log in</Link></div>
    <div className="auth-footer-note"><ShieldCheck size={14} /> No CNIC or meter number required. Your password is stored as a secure hash.</div>
  </div></main></div>;
}
