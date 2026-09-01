import {userFacingAuthMessage, type AuthErrorCode} from '@/platform/identity';

const CODES: AuthErrorCode[] = [
    'keycloak_unavailable',
    'invalid_callback',
    'invalid_state',
    'missing_code',
    'expired_code',
    'invalid_client',
    'invalid_redirect_uri',
    'invalid_id_token',
    'missing_email',
    'unknown_administrator',
    'unknown_customer',
    'vendure_authentication_failed',
    'network_failure',
    'session_expired',
    'logout_failure',
    'login_required',
];

function asCode(value: string | undefined): AuthErrorCode {
    return CODES.includes(value as AuthErrorCode) ? value as AuthErrorCode : 'vendure_authentication_failed';
}

export default async function AuthErrorPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const code = asCode(typeof params.code === 'string' ? params.code : undefined);

    return (
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-16">
            <div className="w-full max-w-md space-y-4 text-center">
                <h1 className="text-2xl font-semibold">Sign-in could not be completed</h1>
                <p className="text-muted-foreground">{userFacingAuthMessage(code)}</p>
                <a href="/sign-in" className="text-primary underline">
                    Return to sign in
                </a>
            </div>
        </div>
    );
}
