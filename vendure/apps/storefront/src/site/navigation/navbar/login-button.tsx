'use client'

import {ComponentProps, useTransition} from "react";
import {logoutAction, logoutEverywhereAction} from '@/features/authentication/logout';
import {useRouter} from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';

interface LoginButtonProps extends ComponentProps<'button'> {
    isLoggedIn: boolean;
    everywhere?: boolean;
}

export function LoginButton({isLoggedIn, everywhere, ...props}: LoginButtonProps) {
    const t = useTranslations('Navigation');
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    return (
        <button {...props} aria-disabled={isPending}
                onClick={() => {
                    if (isLoggedIn) {
                        startTransition(async () => {
                            if (everywhere) {
                                await logoutEverywhereAction();
                            } else {
                                await logoutAction();
                            }
                        })
                    } else {
                        router.push('/sign-in')
                    }
                }}>
            {isLoggedIn ? (everywhere ? t('signOutEverywhere') : t('signOut')) : t('signIn')}
        </button>
    )
}
