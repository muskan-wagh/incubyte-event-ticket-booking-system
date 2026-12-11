import { authRequest } from '../../db/supabase';
import { mapAuthError } from '../../lib/errors';
import type { LoginInput, RegisterInput } from './auth.schema';

interface AuthResponse {
  user: { id: string; email: string; role: 'user' | 'admin' };
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

interface GoTrueSession {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
  message?: string;
  msg?: string;
}

async function tokensFromGoTrue(
  result: { status: number; body: GoTrueSession },
  intent: 'register' | 'login',
): Promise<AuthResponse> {
  if (result.status >= 400 || !result.body.access_token || !result.body.user?.id) {
    throw mapAuthError(result.status, result.body, intent);
  }
  return {
    user: {
      id: result.body.user.id,
      email: result.body.user.email ?? '',
      // Registration never assigns admin; login role comes from the DB via middleware.
      role: 'user',
    },
    access_token: result.body.access_token,
    refresh_token: result.body.refresh_token ?? '',
    expires_in: result.body.expires_in ?? 3600,
  };
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const signup = await authRequest<GoTrueSession>('signup', {
    email: input.email,
    password: input.password,
    data: { full_name: input.full_name },
  });

  // Projects with email confirmation enabled return the user but no session.
  // In that case the caller must confirm before logging in.
  if (signup.status < 400 && !signup.body.access_token && signup.body.user?.id) {
    return {
      user: { id: signup.body.user.id, email: signup.body.user.email ?? input.email, role: 'user' },
      access_token: '',
      refresh_token: '',
      expires_in: 0,
    };
  }
  return tokensFromGoTrue(signup, 'register');
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const result = await authRequest<GoTrueSession>('token?grant_type=password', {
    email: input.email,
    password: input.password,
  });
  return tokensFromGoTrue(result, 'login');
}
