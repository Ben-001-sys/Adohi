import createMiddleware from 'next-intl/middleware';
import {NextRequest, NextResponse} from 'next/server';
import {routing} from './platform/i18n/routing';

const middleware = createMiddleware(routing);

export function proxy(request: NextRequest) {
    if (request.nextUrl.pathname.startsWith('/auth')) {
        return NextResponse.next();
    }
    request.headers.set('x-adohi-return-path', `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return middleware(request);
}

export const config = {matcher: ['/((?!api|auth|_next|_vercel|.*\\..*).*)']};
