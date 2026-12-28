import { useState, type FormEvent } from 'react';
import { api } from './data/api.ts';
import { SketchBox } from './ui/SketchBox.tsx';

export function SignIn({ onSignedIn }: { onSignedIn(): Promise<void> }) {
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setProblem(null);
    try {
      await api.signIn(String(form.get('email')), String(form.get('password')));
      await onSignedIn();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <main className="sign-in">
      <form onSubmit={(event) => void signIn(event)}>
        <SketchBox shape="tile" seed="sign-in" />
        <h1>Year planner</h1>
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <button type="submit" className="button primary-button" disabled={isBusy}>
          Sign in
        </button>
      </form>
    </main>
  );
}
