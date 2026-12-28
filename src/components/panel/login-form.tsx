'use client';

import * as React from 'react';
import { loginAction } from '@/app/panel/actions';

export function LoginForm() {
  const [error, submit, isPending] = React.useActionState(loginAction, '');

  return (
    <div className="panel">
      <form action={submit} className="panel-main panel-narrow">
        <h1>Panele gir</h1>
        <label className="panel-label" htmlFor="password">
          Şifren
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="panel-input"
          aria-describedby="login-error"
        />
        <p id="login-error" role="alert" className="panel-error">
          {error}
        </p>
        <button type="submit" disabled={isPending} className="panel-primary">
          {isPending ? 'Giriliyor...' : 'Gir'}
        </button>
      </form>
    </div>
  );
}
