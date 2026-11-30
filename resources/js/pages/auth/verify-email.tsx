import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';

export default function VerifyEmail({ status }: { status?: string }) {
    return (
        <>
            <Head title="Confirm your email" />

            {status === 'verification-link-sent' && (
                <p role="status">A new confirmation link was sent.</p>
            )}
            {status === 'verification-link-failed' && (
                <p role="alert">
                    The email could not be sent. Try again later.
                </p>
            )}

            <Form {...send.form()}>
                {({ processing }) => (
                    <Button disabled={processing}>
                        Send confirmation link
                    </Button>
                )}
            </Form>

            <div className="flex items-center gap-4">
                <TextLink href={edit()}>Change email address</TextLink>
                <Form {...logout.form()}>
                    <Button variant="link" className="p-0">
                        Log out
                    </Button>
                </Form>
            </div>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Confirm your email',
    description:
        'Open a confirmation link to continue. Request a new link if needed.',
};
