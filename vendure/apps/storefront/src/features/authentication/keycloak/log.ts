type AuthLogEvent = {
    outcome: 'started' | 'succeeded' | 'failed' | 'skipped';
    reason?: string;
    clientId?: string;
    correlationId: string;
};

export function logAuthEvent(event: AuthLogEvent): void {
    const line = {
        timestamp: new Date().toISOString(),
        provider: 'keycloak',
        clientId: event.clientId,
        outcome: event.outcome,
        reason: event.reason,
        correlationId: event.correlationId,
    };
    if (event.outcome === 'failed') {
        console.warn('[adohi-auth]', JSON.stringify(line));
        return;
    }
    console.info('[adohi-auth]', JSON.stringify(line));
}
