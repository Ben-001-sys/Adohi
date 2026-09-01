import {safeReturnTo} from '@/platform/identity';

export function ContinueWithKeycloak({
    returnTo,
    label = 'Continue with Keycloak',
}: {
    returnTo?: string;
    label?: string;
}) {
    const href = `/auth/keycloak?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`;
    return (
        <a
            href={href}
            data-testid="keycloak-sign-in-button"
            className="inline-flex h-10 w-full items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
        >
            {label}
        </a>
    );
}
