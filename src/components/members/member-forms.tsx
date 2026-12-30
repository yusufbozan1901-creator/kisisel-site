'use client';

import * as React from 'react';
import {
  deleteAccountAction,
  memberLoginAction,
  registerAction,
  setPasswordAction,
  type FormState,
} from '@/app/arkadas/actions';

const START: FormState = { error: '' };

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly hint?: string;
}

function Field({ label, hint, ...input }: FieldProps) {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="block min-h-12 w-full rounded-lg border border-input bg-background px-3.5 text-base"
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

interface MemberFormProps {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  readonly submit: string;
  readonly children: (values: Readonly<Record<string, string>>) => React.ReactNode;
}

function MemberForm({ action, submit, children }: MemberFormProps) {
  const [state, run, isPending] = React.useActionState(action, START);
  return (
    <form action={run} className="max-w-md space-y-5">
      {children(state.values ?? {})}
      <p role="alert" className="text-destructive empty:hidden">
        {state.error}
      </p>
      <button
        type="submit"
        disabled={isPending}
        className="min-h-12 w-full rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {isPending ? 'Bekle...' : submit}
      </button>
    </form>
  );
}

export function MemberLoginForm() {
  return (
    <MemberForm action={memberLoginAction} submit="Giriş yap">
      {(values) => (
        <>
          <Field label="Kullanıcı adın" name="username" defaultValue={values.username} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
          <Field label="Şifren" name="password" type="password" autoComplete="current-password" required />
        </>
      )}
    </MemberForm>
  );
}

export function RegisterForm() {
  return (
    <MemberForm action={registerAction} submit="İstek gönder">
      {(values) => (
        <>
          <Field label="Adın" name="name" defaultValue={values.name} autoComplete="name" maxLength={60} required />
          <Field
            label="Seni nereden tanıyorum?"
            name="message"
            defaultValue={values.message}
            maxLength={300}
            hint="Örneğin okuldan, mahalleden ya da internetten. Yalnızca ben görürüm."
            required
          />
          <Field
            label="Kullanıcı adı"
            name="username"
            defaultValue={values.username}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            hint="Girişte kullanacaksın. Harf, rakam, nokta ve alt çizgi olabilir."
            required
          />
          <Field label="Şifre" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={200} hint="En az 10 karakter. Başka yerde kullanmadığın bir şifre seç." required />
          <div className="hidden" aria-hidden="true">
            <input name="website" tabIndex={-1} autoComplete="off" />
          </div>
        </>
      )}
    </MemberForm>
  );
}

const readHash = () => window.location.hash.slice(1);

export function NewPasswordForm() {
  // After the # the address is not sent to any server, so the secret stays out of the logs
  const token = React.useSyncExternalStore(
    () => () => undefined,
    readHash,
    () => ''
  );
  return (
    <MemberForm action={setPasswordAction} submit="Şifremi kaydet">
      {() => (
        <>
          <input type="hidden" name="token" value={token} />
          <Field label="Yeni şifren" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={200} hint="En az 10 karakter." required />
        </>
      )}
    </MemberForm>
  );
}

export function DeleteAccountForm() {
  return (
    <form
      action={deleteAccountAction}
      onSubmit={(event) => {
        if (!window.confirm('Hesabın, bilgilerin, yorumların ve beğenilerin silinsin mi? Bu geri alınamaz.')) event.preventDefault();
      }}
    >
      <button type="submit" className="min-h-11 text-destructive underline-offset-4 hover:underline">
        Hesabımı sil
      </button>
    </form>
  );
}
