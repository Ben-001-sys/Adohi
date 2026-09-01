import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {safeReturnTo} from '@/platform/identity';
import {getAuthToken} from '@/platform/vendure/auth-token';
import {hasSsoAttempted} from '../keycloak/cookies';

export async function SessionBootstrap() {
    const token = await getAuthToken();
    if (token) return null;
    if (await hasSsoAttempted()) return null;

    const headerList = await headers();
    const path = headerList.get('x-adohi-return-path') ?? '/';
    const returnTo = safeReturnTo(path);
    redirect(`/auth/keycloak?silent=1&returnTo=${encodeURIComponent(returnTo)}`);
}
