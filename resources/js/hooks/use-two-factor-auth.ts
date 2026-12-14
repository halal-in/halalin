import { useHttp } from '@inertiajs/react';
import { useCallback, useRef, useState } from 'react';
import { useAccountContext } from '@/components/account-context-boundary';
import { qrCode, recoveryCodes, secretKey } from '@/routes/two-factor';
import type { TwoFactorSecretKey, TwoFactorSetupData } from '@/types';

export type UseTwoFactorAuthReturn = {
    qrCodeSvg: string | null;
    manualSetupKey: string | null;
    recoveryCodesList: string[];
    hasSetupData: boolean;
    errors: string[];
    clearSetupData: () => void;
    clearTwoFactorAuthData: () => void;
    fetchSetupData: () => Promise<void>;
    fetchRecoveryCodes: () => Promise<void>;
};

export const OTP_MAX_LENGTH = 6;

export const useTwoFactorAuth = (): UseTwoFactorAuthReturn => {
    const {
        isCurrent,
        visitOptions: { headers, onHttpException },
    } = useAccountContext();
    const { submit: submitQrCode } = useHttp<object, TwoFactorSetupData>();
    const { submit: submitSecretKey } = useHttp<object, TwoFactorSecretKey>();
    const { submit: submitRecoveryCodes } = useHttp<object, string[]>();
    const setupRequest = useRef(0);
    const recoveryRequest = useRef(0);

    const [qrCodeSvg, setQrCodeSvg] = useState<string | null>(null);
    const [manualSetupKey, setManualSetupKey] = useState<string | null>(null);
    const [recoveryCodesList, setRecoveryCodesList] = useState<string[]>([]);
    const [errors, setErrors] = useState<string[]>([]);

    const hasSetupData = qrCodeSvg !== null && manualSetupKey !== null;

    const clearSetupData = useCallback((): void => {
        setupRequest.current += 1;
        setManualSetupKey(null);
        setQrCodeSvg(null);
        setErrors([]);
    }, []);

    const clearTwoFactorAuthData = useCallback((): void => {
        clearSetupData();
        recoveryRequest.current += 1;
        setRecoveryCodesList([]);
    }, [clearSetupData]);

    const fetchSetupData = useCallback(async (): Promise<void> => {
        if (!isCurrent()) {
            return;
        }

        const request = ++setupRequest.current;
        setErrors([]);
        const [qr, key] = await Promise.allSettled([
            submitQrCode(qrCode(), { headers, onHttpException }),
            submitSecretKey(secretKey(), { headers, onHttpException }),
        ]);

        if (!isCurrent() || request !== setupRequest.current) {
            return;
        }

        const svg = qr.status === 'fulfilled' ? qr.value?.svg : undefined;
        const secret =
            key.status === 'fulfilled' ? key.value?.secretKey : undefined;
        setQrCodeSvg(svg ?? null);
        setManualSetupKey(secret ?? null);
        setErrors([
            ...(!svg ? ['Kode QR gagal dimuat.'] : []),
            ...(!secret ? ['Kunci pengaturan gagal dimuat.'] : []),
        ]);
    }, [headers, isCurrent, onHttpException, submitQrCode, submitSecretKey]);

    const fetchRecoveryCodes = useCallback(async (): Promise<void> => {
        if (!isCurrent()) {
            return;
        }

        const request = ++recoveryRequest.current;
        setErrors([]);

        try {
            const codes = await submitRecoveryCodes(recoveryCodes(), {
                headers,
                onHttpException,
            });
            if (isCurrent() && request === recoveryRequest.current) {
                setRecoveryCodesList(codes ?? []);
            }
        } catch {
            if (isCurrent() && request === recoveryRequest.current) {
                setErrors(['Kode pemulihan gagal dimuat.']);
                setRecoveryCodesList([]);
            }
        }
    }, [headers, isCurrent, onHttpException, submitRecoveryCodes]);

    return {
        qrCodeSvg,
        manualSetupKey,
        recoveryCodesList,
        hasSetupData,
        errors,
        clearSetupData,
        clearTwoFactorAuthData,
        fetchSetupData,
        fetchRecoveryCodes,
    };
};
