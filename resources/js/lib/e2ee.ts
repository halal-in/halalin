export interface EncryptedEnvelope {
    isEncrypted?: boolean;
    iv?: string | null;
    keyVersion?: number;
    ciphertextSha256?: string | null;
    content: string;
}

interface StoredUserKeyRecord {
    userId: number;
    privateKey: CryptoKey;
    publicKeyJwk: JsonWebKey;
    fingerprint: string;
}

interface RoomKeyRow {
    id: number;
    room_id: number;
    user_id: number;
    key_version: number;
    encrypted_room_key: string;
    authorized_from?: string | null;
}

interface RoomKeysResponse {
    myKeys: RoomKeyRow[];
    memberIds: number[];
    memberPublicKeys: Record<string, JsonWebKey>;
    latestKeyVersion: number;
}

interface UserKeysResponse {
    myKey: {
        user_id: number;
        public_key_jwk: JsonWebKey;
        key_fingerprint: string;
        rotated_at?: string | null;
    } | null;
}

const DB_NAME = 'zawjan-e2ee-keys';
const DB_VERSION = 1;
const STORE_NAME = 'keys';
const UNDECRYPTABLE_FALLBACK =
    '[Pesan terenkripsi end-to-end — kunci perangkat belum tersedia]';

const roomKeyCache = new Map<string, CryptoKey>();
const latestRoomVersionCache = new Map<string, number>();
const userKeyInitInFlight = new Map<
    number,
    Promise<{ ready: boolean; fingerprint?: string }>
>();
const roomKeysFetchInFlight = new Map<string, Promise<RoomKeysResponse | null>>();

function isCryptoAvailable(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.crypto !== 'undefined' &&
        typeof window.crypto.subtle !== 'undefined' &&
        typeof indexedDB !== 'undefined'
    );
}

function getXsrfToken(): string | null {
    if (typeof document === 'undefined') {
        return null;
    }

    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='));

    if (!match) {
        return null;
    }

    return decodeURIComponent(match.split('=').slice(1).join('='));
}

function buildHeaders(includeJsonBody = false): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
    };

    if (includeJsonBody) {
        headers['Content-Type'] = 'application/json';
    }

    const xsrf = getXsrfToken();
    if (xsrf) {
        headers['X-XSRF-TOKEN'] = xsrf;
    }

    return headers;
}

function bufferToHex(buffer: ArrayBuffer): string {
    return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
    const binary = atob(base64);
    const buffer = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

async function sha256Hex(data: BufferSource): Promise<string> {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return bufferToHex(hashBuffer);
}

async function computeJwkFingerprint(jwk: JsonWebKey): Promise<string> {
    const canonical = JSON.stringify({
        e: jwk.e ?? '',
        kty: jwk.kty ?? '',
        n: jwk.n ?? '',
    });
    return sha256Hex(new TextEncoder().encode(canonical));
}

function openKeyDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'userId' });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function readUserKeyRecord(
    userId: number,
): Promise<StoredUserKeyRecord | null> {
    const db = await openKeyDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(userId);

        req.onsuccess = () =>
            resolve((req.result as StoredUserKeyRecord | undefined) ?? null);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
    });
}

async function writeUserKeyRecord(record: StoredUserKeyRecord): Promise<void> {
    const db = await openKeyDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(record);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
    });
}

async function uploadPublicKey(
    publicKeyJwk: JsonWebKey,
    fingerprint: string,
): Promise<boolean> {
    const response = await fetch('/e2ee/keys', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildHeaders(true),
        body: JSON.stringify({
            public_key_jwk: publicKeyJwk,
            key_fingerprint: fingerprint,
        }),
    });

    return response.ok;
}

async function fetchRoomKeys(
    roomId: number,
    userId: number,
): Promise<RoomKeysResponse | null> {
    const cacheKey = `${userId}:${roomId}`;
    const existing = roomKeysFetchInFlight.get(cacheKey);
    if (existing) {
        return existing;
    }

    const promise = (async (): Promise<RoomKeysResponse | null> => {
        try {
            const response = await fetch(`/chat/${roomId}/keys`, {
                method: 'GET',
                credentials: 'same-origin',
                headers: buildHeaders(false),
            });

            if (!response.ok) {
                return null;
            }

            return (await response.json()) as RoomKeysResponse;
        } catch {
            return null;
        } finally {
            roomKeysFetchInFlight.delete(cacheKey);
        }
    })();

    roomKeysFetchInFlight.set(cacheKey, promise);
    return promise;
}

async function unwrapAndCacheRoomKey(
    roomId: number,
    userId: number,
    row: RoomKeyRow,
    privateKey: CryptoKey,
): Promise<CryptoKey | null> {
    const keyCacheId = `${userId}:${roomId}:${row.key_version}`;
    const cached = roomKeyCache.get(keyCacheId);
    if (cached) {
        return cached;
    }

    try {
        const wrappedBytes = base64ToUint8Array(row.encrypted_room_key);
        const rawAesBytes = await window.crypto.subtle.decrypt(
            { name: 'RSA-OAEP' },
            privateKey,
            wrappedBytes,
        );

        const aesKey = await window.crypto.subtle.importKey(
            'raw',
            rawAesBytes,
            { name: 'AES-GCM' },
            false,
            ['encrypt', 'decrypt'],
        );

        roomKeyCache.set(keyCacheId, aesKey);
        return aesKey;
    } catch {
        return null;
    }
}

export async function ensureUserKeyPair(
    userId: number,
): Promise<{ ready: boolean; fingerprint?: string }> {
    if (!isCryptoAvailable() || !userId) {
        return { ready: false };
    }

    const inFlight = userKeyInitInFlight.get(userId);
    if (inFlight) {
        return inFlight;
    }

    const promise = (async (): Promise<{
        ready: boolean;
        fingerprint?: string;
    }> => {
        try {
            const existing = await readUserKeyRecord(userId);
            if (existing) {
                try {
                    const res = await fetch('/e2ee/keys', {
                        method: 'GET',
                        credentials: 'same-origin',
                        headers: buildHeaders(false),
                    });

                    if (res.ok) {
                        const data = (await res.json()) as UserKeysResponse;
                        if (
                            !data.myKey ||
                            data.myKey.key_fingerprint !== existing.fingerprint
                        ) {
                            const uploaded = await uploadPublicKey(
                                existing.publicKeyJwk,
                                existing.fingerprint,
                            );
                            if (!uploaded) {
                                return { ready: false };
                            }
                        }
                    }
                } catch {
                    // Best-effort sync; local key still available
                }

                return { ready: true, fingerprint: existing.fingerprint };
            }

            const keyPair = await window.crypto.subtle.generateKey(
                {
                    name: 'RSA-OAEP',
                    modulusLength: 2048,
                    publicExponent: new Uint8Array([1, 0, 1]),
                    hash: 'SHA-256',
                },
                false,
                ['encrypt', 'decrypt'],
            );

            const publicKeyJwk = await window.crypto.subtle.exportKey(
                'jwk',
                keyPair.publicKey,
            );
            const fingerprint = await computeJwkFingerprint(publicKeyJwk);

            await writeUserKeyRecord({
                userId,
                privateKey: keyPair.privateKey,
                publicKeyJwk,
                fingerprint,
            });

            const uploaded = await uploadPublicKey(publicKeyJwk, fingerprint);
            if (!uploaded) {
                return { ready: false };
            }

            return { ready: true, fingerprint };
        } catch {
            return { ready: false };
        } finally {
            userKeyInitInFlight.delete(userId);
        }
    })();

    userKeyInitInFlight.set(userId, promise);
    return promise;
}

export async function ensureRoomKey(
    roomId: number,
    userId: number,
): Promise<{ ready: boolean; keyVersion: number; missingMembers: number[] }> {
    if (!isCryptoAvailable() || !roomId || !userId) {
        return { ready: false, keyVersion: 0, missingMembers: [] };
    }

    const pairResult = await ensureUserKeyPair(userId);
    if (!pairResult.ready) {
        return { ready: false, keyVersion: 0, missingMembers: [] };
    }

    const userRecord = await readUserKeyRecord(userId);
    if (!userRecord) {
        return { ready: false, keyVersion: 0, missingMembers: [] };
    }

    const roomData = await fetchRoomKeys(roomId, userId);
    if (!roomData) {
        return { ready: false, keyVersion: 0, missingMembers: [] };
    }

    const memberIds = roomData.memberIds ?? [];
    const memberPublicKeys = roomData.memberPublicKeys ?? {};
    const missingMembers = memberIds.filter((id) => !memberPublicKeys[String(id)]);

    if (roomData.myKeys.length > 0) {
        let bestVersion = 0;
        for (const row of roomData.myKeys) {
            const unwrapped = await unwrapAndCacheRoomKey(
                roomId,
                userId,
                row,
                userRecord.privateKey,
            );
            if (unwrapped && row.key_version > bestVersion) {
                bestVersion = row.key_version;
            }
        }

        if (bestVersion > 0) {
            latestRoomVersionCache.set(`${userId}:${roomId}`, bestVersion);
            return { ready: true, keyVersion: bestVersion, missingMembers };
        }
    }

    try {
        const aesKey = await window.crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt'],
        );
        const rawAesBytes = await window.crypto.subtle.exportKey('raw', aesKey);
        const nextVersion =
            roomData.latestKeyVersion > 0 ? roomData.latestKeyVersion + 1 : 1;

        const wrappedEntries: Array<{
            user_id: number;
            encrypted_room_key: string;
        }> = [];

        for (const memberId of memberIds) {
            const jwk =
                memberPublicKeys[String(memberId)] ??
                (memberId === userId ? userRecord.publicKeyJwk : undefined);

            if (!jwk) {
                continue;
            }

            try {
                const normalizedJwk: JsonWebKey = {
                    ...jwk,
                    key_ops: ['encrypt'],
                };
                const peerPubKey = await window.crypto.subtle.importKey(
                    'jwk',
                    normalizedJwk,
                    { name: 'RSA-OAEP', hash: 'SHA-256' },
                    false,
                    ['encrypt'],
                );
                const encryptedBytes = await window.crypto.subtle.encrypt(
                    { name: 'RSA-OAEP' },
                    peerPubKey,
                    rawAesBytes,
                );
                wrappedEntries.push({
                    user_id: memberId,
                    encrypted_room_key: bufferToBase64(encryptedBytes),
                });
            } catch {
                // Skip invalid member JWK without failing the whole room
            }
        }

        if (wrappedEntries.length === 0) {
            return { ready: false, keyVersion: 0, missingMembers };
        }

        const postRes = await fetch(`/chat/${roomId}/keys`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: buildHeaders(true),
            body: JSON.stringify({
                key_version: nextVersion,
                keys: wrappedEntries,
            }),
        });

        if (!postRes.ok) {
            return { ready: false, keyVersion: 0, missingMembers };
        }

        const nonExtractableAesKey = await window.crypto.subtle.importKey(
            'raw',
            rawAesBytes,
            { name: 'AES-GCM' },
            false,
            ['encrypt', 'decrypt'],
        );

        roomKeyCache.set(
            `${userId}:${roomId}:${nextVersion}`,
            nonExtractableAesKey,
        );
        latestRoomVersionCache.set(`${userId}:${roomId}`, nextVersion);

        return { ready: true, keyVersion: nextVersion, missingMembers };
    } catch {
        return { ready: false, keyVersion: 0, missingMembers };
    }
}

export async function encryptMessage(
    roomId: number,
    userId: number,
    plaintext: string,
): Promise<{
    ciphertext: string;
    iv: string;
    keyVersion: number;
    ciphertextSha256: string;
}> {
    if (!isCryptoAvailable()) {
        throw new Error('Web Crypto API tidak tersedia di browser ini.');
    }

    let keyVersion = latestRoomVersionCache.get(`${userId}:${roomId}`) ?? 0;
    let aesKey = keyVersion
        ? roomKeyCache.get(`${userId}:${roomId}:${keyVersion}`)
        : undefined;

    if (!aesKey || !keyVersion) {
        const ensured = await ensureRoomKey(roomId, userId);
        if (!ensured.ready || !ensured.keyVersion) {
            throw new Error('Kunci enkripsi ruang obrolan belum tersedia.');
        }
        keyVersion = ensured.keyVersion;
        aesKey = roomKeyCache.get(`${userId}:${roomId}:${keyVersion}`);
    }

    if (!aesKey) {
        throw new Error('Kunci enkripsi ruang obrolan tidak ditemukan.');
    }

    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        aesKey,
        encoded,
    );

    const ciphertext = bufferToBase64(encryptedBuffer);
    const ivBase64 = bufferToBase64(iv);
    const ciphertextSha256 = await sha256Hex(
        new TextEncoder().encode(ciphertext),
    );

    return {
        ciphertext,
        iv: ivBase64,
        keyVersion,
        ciphertextSha256,
    };
}

export async function decryptMessage(
    roomId: number,
    userId: number,
    envelope: EncryptedEnvelope,
): Promise<{ plaintext: string; ok: boolean }> {
    if (!envelope.isEncrypted) {
        return { plaintext: envelope.content, ok: true };
    }

    if (!isCryptoAvailable() || !envelope.iv) {
        return { plaintext: UNDECRYPTABLE_FALLBACK, ok: false };
    }

    const keyVersion = envelope.keyVersion ?? 1;
    const cacheKey = `${userId}:${roomId}:${keyVersion}`;
    let aesKey = roomKeyCache.get(cacheKey);

    if (!aesKey) {
        const userRecord = await readUserKeyRecord(userId).catch(() => null);
        if (userRecord) {
            const roomData = await fetchRoomKeys(roomId, userId);
            if (roomData) {
                for (const row of roomData.myKeys) {
                    await unwrapAndCacheRoomKey(
                        roomId,
                        userId,
                        row,
                        userRecord.privateKey,
                    );
                }
                aesKey = roomKeyCache.get(cacheKey);
            }
        }
    }

    if (!aesKey) {
        return { plaintext: UNDECRYPTABLE_FALLBACK, ok: false };
    }

    try {
        if (envelope.ciphertextSha256) {
            const computedHash = await sha256Hex(
                new TextEncoder().encode(envelope.content),
            );
            if (computedHash !== envelope.ciphertextSha256) {
                return { plaintext: UNDECRYPTABLE_FALLBACK, ok: false };
            }
        }

        const ciphertextBytes = base64ToUint8Array(envelope.content);
        const ivBytes = base64ToUint8Array(envelope.iv);
        const decryptedBuffer = await window.crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: ivBytes },
            aesKey,
            ciphertextBytes,
        );

        return {
            plaintext: new TextDecoder().decode(decryptedBuffer),
            ok: true,
        };
    } catch {
        return { plaintext: UNDECRYPTABLE_FALLBACK, ok: false };
    }
}
